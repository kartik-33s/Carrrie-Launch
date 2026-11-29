import hashlib
import secrets

import bcrypt


def hash_password(plain_password: str) -> str:
    """Hash a plaintext password using bcrypt with salt rounds."""
    if not plain_password:
        raise ValueError("Password cannot be empty.")
    # bcrypt limits password length to 72 bytes
    password_bytes = plain_password.encode("utf-8")
    salt = bcrypt.gensalt(rounds=12)
    return bcrypt.hashpw(password_bytes, salt).decode("utf-8")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plaintext password against a bcrypt hash in constant time."""
    if not plain_password or not hashed_password:
        return False
    try:
        return bcrypt.checkpw(
            plain_password.encode("utf-8"),
            hashed_password.encode("utf-8"),
        )
    except (ValueError, TypeError):
        return False


def generate_session_token() -> str:
    """Generate a high-entropy cryptographically secure random session token."""
    return secrets.token_urlsafe(48)


def hash_session_token(token: str) -> str:
    """Compute SHA-256 hash of a session token for secure database storage.

    Storing token hashes rather than plaintext session tokens prevents token reuse
    even if database read access or snapshots are compromised.
    """
    return hashlib.sha256(token.strip().encode("utf-8")).hexdigest()


def validate_password_complexity(password: str) -> tuple[bool, str | None]:
    """Validate that a password meets production security complexity standards:
    - Minimum 12 characters
    - At least one uppercase letter
    - At least one lowercase letter
    - At least one digit or symbol
    """
    if not password or len(password) < 12:
        return False, "Password must be at least 12 characters long."
    if not any(c.isupper() for c in password):
        return False, "Password must contain at least one uppercase letter."
    if not any(c.islower() for c in password):
        return False, "Password must contain at least one lowercase letter."
    if not any(c.isdigit() or not c.isalnum() for c in password):
        return False, "Password must contain at least one number or special character."
    return True, None
