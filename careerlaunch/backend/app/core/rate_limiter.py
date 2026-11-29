from collections import defaultdict
from datetime import datetime, timezone
import ipaddress
import logging
import socket
import threading
from typing import Protocol
from urllib.parse import urlparse

from fastapi import HTTPException, Request, status

logger = logging.getLogger(__name__)


class RateLimiterBackend(Protocol):
    def check_rate_limit(self, client_key: str) -> tuple[bool, int]: ...


class SlidingWindowRateLimiter:
    """Thread-safe in-memory sliding window rate limiter for single-instance deployments."""

    def __init__(self, max_requests: int = 30, window_seconds: int = 60) -> None:
        self.max_requests = max(1, max_requests)
        self.window_seconds = max(1, window_seconds)
        self.storage: dict[str, list[float]] = defaultdict(list)
        self.lock = threading.Lock()

    def check_rate_limit(self, client_key: str) -> tuple[bool, int]:
        """Check if request is allowed. Returns (is_allowed, retry_after_seconds)."""
        now = datetime.now(timezone.utc).timestamp()
        window_start = now - self.window_seconds

        with self.lock:
            timestamps = self.storage[client_key]
            valid_timestamps = [ts for ts in timestamps if ts > window_start]

            if len(valid_timestamps) >= self.max_requests:
                self.storage[client_key] = valid_timestamps
                oldest = valid_timestamps[0]
                retry_after = int(max(1, (oldest + self.window_seconds) - now))
                return False, retry_after

            valid_timestamps.append(now)
            self.storage[client_key] = valid_timestamps
            return True, 0


class RedisFixedWindowRateLimiter:
    """Lightweight Redis-backed fixed-window counter for horizontal multi-instance limits.

    Uses standard RESP over TCP so shared limits work across instances without
    requiring heavy external client dependencies when RATE_LIMIT_STORAGE_URL=redis://... is set.
    """

    def __init__(
        self,
        storage_url: str,
        *,
        max_requests: int = 30,
        window_seconds: int = 60,
        fallback: SlidingWindowRateLimiter,
    ) -> None:
        self.storage_url = storage_url
        self.max_requests = max(1, max_requests)
        self.window_seconds = max(1, window_seconds)
        self.fallback = fallback

    @staticmethod
    def _encode_cmd(*parts: str | int) -> bytes:
        chunks = [f"*{len(parts)}\r\n".encode("ascii")]
        for part in parts:
            raw = str(part).encode("utf-8")
            chunks.append(f"${len(raw)}\r\n".encode("ascii") + raw + b"\r\n")
        return b"".join(chunks)

    def check_rate_limit(self, client_key: str) -> tuple[bool, int]:
        parsed = urlparse(self.storage_url)
        host = parsed.hostname or "127.0.0.1"
        port = parsed.port or 6379
        bucket = int(datetime.now(timezone.utc).timestamp() // self.window_seconds)
        redis_key = f"rl:{client_key}:{bucket}"

        try:
            with socket.create_connection((host, port), timeout=1.0) as sock:
                if parsed.password:
                    auth_cmd = (
                        self._encode_cmd("AUTH", parsed.username, parsed.password)
                        if parsed.username
                        else self._encode_cmd("AUTH", parsed.password)
                    )
                    sock.sendall(auth_cmd)
                    sock.recv(1024)

                sock.sendall(self._encode_cmd("INCR", redis_key))
                incr_resp = sock.recv(1024).decode("utf-8", errors="replace").strip()
                if not incr_resp.startswith(":"):
                    raise RuntimeError("Unexpected Redis INCR response")
                count = int(incr_resp[1:])

                if count == 1:
                    sock.sendall(self._encode_cmd("EXPIRE", redis_key, self.window_seconds + 1))
                    sock.recv(1024)

                if count > self.max_requests:
                    now = datetime.now(timezone.utc).timestamp()
                    window_end = (bucket + 1) * self.window_seconds
                    retry_after = int(max(1, window_end - now))
                    return False, retry_after
                return True, 0
        except Exception as exc:
            logger.warning("Redis rate limiter unavailable (%s); falling back to local limiter.", exc)
            return self.fallback.check_rate_limit(client_key)


_registry_lock = threading.Lock()
_limiter_registry: dict[tuple[str, int, int, str], RateLimiterBackend] = {}


def get_rate_limiter(
    *,
    scope: str,
    max_requests: int,
    window_seconds: int = 60,
    storage_url: str = "",
) -> RateLimiterBackend:
    normalized_url = storage_url.strip()
    cache_key = (scope, max_requests, window_seconds, normalized_url)
    with _registry_lock:
        existing = _limiter_registry.get(cache_key)
        if existing is not None:
            return existing

        memory_limiter = SlidingWindowRateLimiter(
            max_requests=max_requests,
            window_seconds=window_seconds,
        )
        if normalized_url.startswith(("redis://", "rediss://")):
            limiter: RateLimiterBackend = RedisFixedWindowRateLimiter(
                normalized_url,
                max_requests=max_requests,
                window_seconds=window_seconds,
                fallback=memory_limiter,
            )
        else:
            limiter = memory_limiter

        _limiter_registry[cache_key] = limiter
        return limiter


def reset_rate_limiters() -> None:
    """Clear all in-memory rate limit buckets (intended for unit tests)."""
    with _registry_lock:
        _limiter_registry.clear()


def _is_trusted_proxy(ip_str: str, trusted_proxies: list[str]) -> bool:
    if not ip_str or not trusted_proxies:
        return False
    try:
        addr = ipaddress.ip_address(ip_str.strip())
    except ValueError:
        return False

    for entry in trusted_proxies:
        try:
            network = ipaddress.ip_network(entry.strip(), strict=False)
            if addr in network:
                return True
        except ValueError:
            continue
    return False


def get_client_ip(
    request: Request,
    trusted_proxies: list[str] | None = None,
) -> str:
    """Extract client IP safely without trusting spoofable proxy headers.

    Proxy headers (X-Forwarded-For / X-Real-IP) are ONLY consulted when the direct
    TCP peer (request.client.host) belongs to `trusted_proxies`. When walking
    X-Forwarded-For, we evaluate right-to-left and pick the first valid IP that is
    not itself a trusted proxy so client-injected left-most headers cannot bypass limits.
    """
    peer_ip = request.client.host.strip() if request.client and request.client.host else ""
    trusted = trusted_proxies or []

    if peer_ip and _is_trusted_proxy(peer_ip, trusted):
        forwarded_for = request.headers.get("x-forwarded-for")
        if forwarded_for:
            candidates = [part.strip() for part in forwarded_for.split(",") if part.strip()]
            valid_ips: list[str] = []
            for candidate in candidates:
                try:
                    ipaddress.ip_address(candidate)
                    valid_ips.append(candidate)
                except ValueError:
                    continue
            for candidate in reversed(valid_ips):
                if not _is_trusted_proxy(candidate, trusted):
                    return candidate
            if valid_ips:
                return valid_ips[0]

        real_ip = request.headers.get("x-real-ip")
        if real_ip:
            cleaned_real = real_ip.strip()
            try:
                ipaddress.ip_address(cleaned_real)
                return cleaned_real
            except ValueError:
                pass

    return peer_ip or "unknown"


def enforce_rate_limit(
    request: Request,
    *,
    scope: str,
    max_requests: int,
    window_seconds: int = 60,
    trusted_proxies: list[str] | None = None,
    storage_url: str = "",
) -> None:
    limiter = get_rate_limiter(
        scope=scope,
        max_requests=max_requests,
        window_seconds=window_seconds,
        storage_url=storage_url,
    )
    client_ip = get_client_ip(request, trusted_proxies=trusted_proxies)
    route_key = f"{scope}:{client_ip}"
    allowed, retry_after = limiter.check_rate_limit(route_key)
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Rate limit exceeded. Please try again in {retry_after} second(s).",
            headers={
                "Retry-After": str(retry_after),
                "X-RateLimit-Limit": str(max_requests),
                "X-RateLimit-Remaining": "0",
            },
        )
