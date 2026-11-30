/// <reference types="node" />

import {spawn, spawnSync, type ChildProcess} from 'node:child_process';
import fs from 'node:fs';
import http, {type IncomingMessage, type ServerResponse} from 'node:http';
import path from 'node:path';
import process from 'node:process';
import {fileURLToPath} from 'node:url';
import zlib from 'node:zlib';
import express, {type NextFunction, type Request, type Response} from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ROOT_DIR = __dirname;
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const DIST_ASSETS_DIR = path.join(DIST_DIR, 'assets');
const INDEX_HTML_PATH = path.join(DIST_DIR, 'index.html');
const BACKEND_DIR = path.join(ROOT_DIR, 'careerlaunch', 'backend');
const VENV_UVICORN_BIN = path.join(BACKEND_DIR, '.venv', 'bin', 'uvicorn');

const BACKEND_HOST = '127.0.0.1';
const GRACEFUL_SHUTDOWN_TIMEOUT_SECONDS = 30;
const BACKEND_READY_TIMEOUT_MS = 25_000;
const PROXY_TIMEOUT_MS = 30_000;
const PROXY_LOOP_HEADER = 'x-careerlaunch-proxy';

const COMPRESSIBLE_CONTENT_TYPE =
  /^(text\/|application\/javascript|text\/javascript|application\/json|application\/xml|image\/svg\+xml)/i;

const HOP_BY_HOP_HEADERS = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
]);

function resolvePort(raw: string | undefined, fallback: number, name: string): number {
  if (!raw || !raw.trim()) {
    return fallback;
  }
  const parsed = Number(raw.trim());
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535) {
    throw new Error(`Invalid ${name} environment variable value.`);
  }
  return parsed;
}

const BACKEND_PORT = resolvePort(
  process.env.INTERNAL_BACKEND_PORT,
  8001,
  'INTERNAL_BACKEND_PORT',
);

function resolveListenPort(): number {
  return resolvePort(process.env.PORT, 3000, 'PORT');
}

function normalizeRemoteIp(remoteAddress: string | undefined): string {
  if (!remoteAddress) {
    return '';
  }
  if (remoteAddress.startsWith('::ffff:')) {
    return remoteAddress.slice('::ffff:'.length);
  }
  return remoteAddress;
}

function resolveUvicornCommand(): {command: string; prefixArgs: string[]} {
  if (fs.existsSync(VENV_UVICORN_BIN)) {
    return {command: VENV_UVICORN_BIN, prefixArgs: []};
  }

  const probe = spawnSync(
    'python3',
    [
      '-c',
      'import uvicorn, fastapi, sqlalchemy, psycopg2, alembic, bcrypt',
    ],
    {
      cwd: BACKEND_DIR,
      stdio: 'ignore',
    },
  );

  if (probe.status === 0) {
    return {command: 'python3', prefixArgs: ['-m', 'uvicorn']};
  }

  throw new Error(
    'FastAPI runtime unavailable: careerlaunch/backend/.venv/bin/uvicorn not found and system python3 lacks required backend dependencies.',
  );
}

function isLoopbackOrigin(origin: string): boolean {
  try {
    const host = new URL(origin).hostname.toLowerCase();
    return host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]' || host === '0.0.0.0';
  } catch {
    return true;
  }
}

function buildBackendEnvironment(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    API_HOST: BACKEND_HOST,
    API_PORT: String(BACKEND_PORT),
    PYTHONUNBUFFERED: '1',
    RUN_MIGRATIONS_ON_STARTUP: 'false',
    SEED_INTERNSHIPS_ON_STARTUP: 'false',
  };

  const appUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  const existingCors = (process.env.CORS_ORIGINS || '').trim();
  const nonLoopbackOrigins: string[] = [];

  if (appUrl && !isLoopbackOrigin(appUrl)) {
    nonLoopbackOrigins.push(appUrl);
  }
  if (existingCors) {
    for (const part of existingCors.replace(/^\[|\]$/g, '').split(',')) {
      const cleaned = part.trim().replace(/^["']|["']$/g, '').replace(/\/+$/, '');
      if (cleaned && !isLoopbackOrigin(cleaned) && !nonLoopbackOrigins.includes(cleaned)) {
        nonLoopbackOrigins.push(cleaned);
      }
    }
  }

  if (nonLoopbackOrigins.length > 0) {
    if (!env.APP_ENV) {
      env.APP_ENV = 'production';
    }
    if (env.APP_ENV === 'production') {
      env.CORS_ORIGINS = JSON.stringify(nonLoopbackOrigins);
      if (!env.ADMIN_SESSION_COOKIE_SECURE) {
        env.ADMIN_SESSION_COOKIE_SECURE = 'true';
      }
    }
  }

  return env;
}

function applySecurityHeaders(res: Response): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: https:; connect-src 'self' https://edge.api.flagsmith.com https://api.flagsmith.com; frame-ancestors 'none'; base-uri 'self'; form-action 'self';",
  );
}

function applyNoCacheHeaders(res: ServerResponse): void {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
}

function appendVaryHeader(res: ServerResponse, token: string): void {
  const existing = res.getHeader('Vary');
  if (!existing) {
    res.setHeader('Vary', token);
    return;
  }
  const current = Array.isArray(existing) ? existing.join(', ') : String(existing);
  const parts = current
    .split(',')
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean);
  if (!parts.includes(token.toLowerCase())) {
    res.setHeader('Vary', `${current}, ${token}`);
  }
}

function gzipCompressionMiddleware(req: Request, res: Response, next: NextFunction): void {
  if (req.path === '/api' || req.path.startsWith('/api/')) {
    next();
    return;
  }
  if (req.method !== 'GET' || req.headers.range) {
    next();
    return;
  }
  const acceptEncoding = String(req.headers['accept-encoding'] ?? '');
  if (!/\bgzip\b/i.test(acceptEncoding)) {
    next();
    return;
  }

  const origWrite = res.write.bind(res);
  const origEnd = res.end.bind(res);
  let decided = false;
  let gzipStream: zlib.Gzip | null = null;

  const decideCompression = (): void => {
    if (decided) {
      return;
    }
    decided = true;

    if (res.statusCode !== 200 || res.headersSent) {
      return;
    }
    if (res.getHeader('Content-Encoding')) {
      return;
    }
    const contentType = String(res.getHeader('Content-Type') ?? '');
    if (!COMPRESSIBLE_CONTENT_TYPE.test(contentType)) {
      return;
    }
    const rawLen = res.getHeader('Content-Length');
    if (rawLen !== undefined) {
      const numericLen = Number(rawLen);
      if (Number.isFinite(numericLen) && numericLen < 1024) {
        return;
      }
    }

    res.removeHeader('Content-Length');
    res.setHeader('Content-Encoding', 'gzip');
    appendVaryHeader(res, 'Accept-Encoding');

    gzipStream = zlib.createGzip({level: 5});
    gzipStream.on('data', (chunk: Buffer) => {
      const ok = origWrite(chunk);
      if (!ok && gzipStream) {
        gzipStream.pause();
        const sock = res.socket;
        if (sock) {
          sock.once('drain', () => {
            gzipStream?.resume();
          });
        } else {
          gzipStream.resume();
        }
      }
    });
    gzipStream.on('drain', () => {
      res.emit('drain');
    });
    gzipStream.on('end', () => {
      origEnd();
    });
    gzipStream.on('error', () => {
      if (!res.writableEnded) {
        origEnd();
      }
    });
  };

  res.write = ((
    chunk: unknown,
    encodingOrCallback?: BufferEncoding | ((error: Error | null | undefined) => void),
    callback?: (error: Error | null | undefined) => void,
  ): boolean => {
    decideCompression();
    if (!gzipStream) {
      return origWrite(
        chunk as Parameters<typeof origWrite>[0],
        encodingOrCallback as Parameters<typeof origWrite>[1],
        callback as Parameters<typeof origWrite>[2],
      );
    }
    const encoding = typeof encodingOrCallback === 'string' ? encodingOrCallback : undefined;
    const cb =
      typeof encodingOrCallback === 'function' ? encodingOrCallback : callback;
    if (encoding) {
      return gzipStream.write(chunk as string | Uint8Array, encoding, cb);
    }
    return gzipStream.write(chunk as string | Uint8Array, cb);
  }) as typeof res.write;

  res.end = ((
    chunkOrCallback?: unknown,
    encodingOrCallback?: BufferEncoding | (() => void),
    callback?: () => void,
  ): Response => {
    decideCompression();
    if (!gzipStream) {
      return origEnd(
        chunkOrCallback as Parameters<typeof origEnd>[0],
        encodingOrCallback as Parameters<typeof origEnd>[1],
        callback as Parameters<typeof origEnd>[2],
      ) as Response;
    }

    const cb =
      typeof chunkOrCallback === 'function'
        ? (chunkOrCallback as () => void)
        : typeof encodingOrCallback === 'function'
          ? encodingOrCallback
          : callback;
    const encoding = typeof encodingOrCallback === 'string' ? encodingOrCallback : undefined;

    if (cb) {
      gzipStream.once('end', cb);
    }
    if (chunkOrCallback !== undefined && typeof chunkOrCallback !== 'function') {
      if (encoding) {
        gzipStream.end(chunkOrCallback as string | Uint8Array, encoding);
      } else {
        gzipStream.end(chunkOrCallback as string | Uint8Array);
      }
    } else {
      gzipStream.end();
    }
    return res;
  }) as typeof res.end;

  next();
}

function proxyApiRequest(req: Request, res: Response): void {
  if (req.headers[PROXY_LOOP_HEADER]) {
    res.status(508).json({detail: 'Proxy loop detected.'});
    return;
  }

  const upstreamHeaders: http.OutgoingHttpHeaders = {};
  for (const [rawKey, rawValue] of Object.entries(req.headers)) {
    const key = rawKey.toLowerCase();
    if (HOP_BY_HOP_HEADERS.has(key) || rawValue === undefined) {
      continue;
    }
    upstreamHeaders[key] = rawValue;
  }

  const remoteIp = normalizeRemoteIp(req.socket.remoteAddress);
  const existingXff = req.headers['x-forwarded-for'];
  const xffHeader =
    typeof existingXff === 'string' && existingXff.trim()
      ? remoteIp
        ? `${existingXff.trim()}, ${remoteIp}`
        : existingXff.trim()
      : remoteIp;

  const incomingProto = String(req.headers['x-forwarded-proto'] ?? '').split(',')[0].trim().toLowerCase();
  const forwardedProto =
    incomingProto === 'https' || incomingProto === 'http'
      ? incomingProto
      : req.protocol || 'http';

  const hostHeader = req.headers.host;
  if (hostHeader) {
    upstreamHeaders.host = hostHeader;
  }
  upstreamHeaders['x-forwarded-host'] = String(
    req.headers['x-forwarded-host'] || hostHeader || '',
  );
  upstreamHeaders['x-forwarded-proto'] = forwardedProto;
  if (xffHeader) {
    upstreamHeaders['x-forwarded-for'] = xffHeader;
  }
  if (!upstreamHeaders['x-real-ip'] && remoteIp) {
    upstreamHeaders['x-real-ip'] = remoteIp;
  }
  upstreamHeaders[PROXY_LOOP_HEADER] = '1';

  const upstreamReq = http.request(
    {
      hostname: BACKEND_HOST,
      port: BACKEND_PORT,
      path: req.originalUrl,
      method: req.method,
      headers: upstreamHeaders,
      timeout: PROXY_TIMEOUT_MS,
    },
    (upstreamRes: IncomingMessage) => {
      const responseHeaders: http.OutgoingHttpHeaders = {};
      for (const [key, value] of Object.entries(upstreamRes.headers)) {
        if (HOP_BY_HOP_HEADERS.has(key.toLowerCase()) || value === undefined) {
          continue;
        }
        responseHeaders[key] = value;
      }

      res.writeHead(upstreamRes.statusCode || 502, responseHeaders);
      upstreamRes.pipe(res);
    },
  );

  upstreamReq.on('timeout', () => {
    upstreamReq.destroy(new Error('Upstream timeout'));
  });

  upstreamReq.on('error', (err) => {
    if (!res.headersSent) {
      const isTimeout = err.message === 'Upstream timeout';
      res.status(isTimeout ? 504 : 503).json({
        detail: isTimeout
          ? 'Backend API request timed out.'
          : 'Backend API service is currently unavailable.',
      });
    } else if (!res.writableEnded) {
      res.end();
    }
  });

  req.on('aborted', () => {
    if (!upstreamReq.destroyed) {
      upstreamReq.destroy();
    }
  });

  req.pipe(upstreamReq);
}

function probeBackendEndpoint(pathName: string): Promise<{status: number; body: string}> {
  return new Promise((resolve, reject) => {
    const req = http.get(
      {
        hostname: BACKEND_HOST,
        port: BACKEND_PORT,
        path: pathName,
        timeout: 2000,
      },
      (res) => {
        let body = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => {
          resolve({status: res.statusCode ?? 0, body});
        });
      },
    );
    req.on('timeout', () => {
      req.destroy(new Error('Probe timeout'));
    });
    req.on('error', reject);
  });
}

async function waitForBackendLiveness(child: ChildProcess): Promise<void> {
  const deadline = Date.now() + BACKEND_READY_TIMEOUT_MS;

  while (Date.now() < deadline) {
    if (child.exitCode !== null || child.signalCode !== null) {
      throw new Error(
        `FastAPI backend terminated prematurely during startup (code=${child.exitCode}, signal=${child.signalCode}).`,
      );
    }
    try {
      const probe = await probeBackendEndpoint('/api/health/liveness');
      if (probe.status === 200) {
        return;
      }
    } catch {
      // Backend still starting up
    }
    await new Promise((resolve) => setTimeout(resolve, 150));
  }

  throw new Error(
    `FastAPI backend did not become live within ${BACKEND_READY_TIMEOUT_MS / 1000}s.`,
  );
}

function createExpressApp(): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', true);

  app.use(gzipCompressionMiddleware);

  // Reverse proxy API requests before static/SPA handlers
  app.use('/api', proxyApiRequest);

  // Apply baseline security headers to frontend static and HTML responses
  app.use((_req, res, next) => {
    applySecurityHeaders(res);
    next();
  });

  // Long-term immutable caching for Vite content-hashed assets
  app.use(
    '/assets',
    express.static(DIST_ASSETS_DIR, {
      fallthrough: true,
      immutable: true,
      maxAge: '1y',
      index: false,
    }),
  );

  // Missing hashed assets should return 404 rather than index.html
  app.use('/assets', (_req, res) => {
    res.status(404).type('text/plain').send('Asset not found');
  });

  // Serve remaining static files in /dist (images, favicons, etc.)
  app.use(
    express.static(DIST_DIR, {
      index: false,
      maxAge: '1h',
      setHeaders: (res, filePath) => {
        if (path.resolve(filePath) === path.resolve(INDEX_HTML_PATH)) {
          applyNoCacheHeaders(res);
        }
      },
    }),
  );

  // SPA fallback for React hash/client routes (never intercepts /api/*)
  app.use((req, res, next) => {
    if (req.path === '/api' || req.path.startsWith('/api/')) {
      next();
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.status(405).type('text/plain').send('Method Not Allowed');
      return;
    }
    applyNoCacheHeaders(res);
    res.sendFile(INDEX_HTML_PATH);
  });

  return app;
}

async function main(): Promise<void> {
  if (!fs.existsSync(INDEX_HTML_PATH)) {
    console.error(
      '[server] Production frontend build not found at dist/index.html. Run "npm run build" first.',
    );
    process.exit(1);
  }

  const listenPort = resolveListenPort();
  const {command, prefixArgs} = resolveUvicornCommand();
  const uvicornArgs = [
    ...prefixArgs,
    'app.main:app',
    '--host',
    BACKEND_HOST,
    '--port',
    String(BACKEND_PORT),
    '--proxy-headers',
    '--forwarded-allow-ips',
    '127.0.0.1,::1',
    '--timeout-graceful-shutdown',
    String(GRACEFUL_SHUTDOWN_TIMEOUT_SECONDS),
  ];

  console.log('[server] Starting supervised FastAPI backend on 127.0.0.1:8001...');
  const fastApiProcess = spawn(command, uvicornArgs, {
    cwd: BACKEND_DIR,
    env: buildBackendEnvironment(),
    stdio: 'inherit',
  });

  let httpServer: http.Server | null = null;
  let isShuttingDown = false;

  const terminateChild = (signal: NodeJS.Signals): Promise<void> => {
    return new Promise((resolve) => {
      if (fastApiProcess.exitCode !== null || fastApiProcess.signalCode !== null) {
        resolve();
        return;
      }

      const forceTimer = setTimeout(() => {
        if (fastApiProcess.exitCode === null && fastApiProcess.signalCode === null) {
          console.warn('[server] FastAPI did not exit within graceful timeout; sending SIGKILL.');
          try {
            fastApiProcess.kill('SIGKILL');
          } catch {
            // Ignore
          }
        }
        resolve();
      }, GRACEFUL_SHUTDOWN_TIMEOUT_SECONDS * 1000);
      forceTimer.unref();

      fastApiProcess.once('exit', () => {
        clearTimeout(forceTimer);
        resolve();
      });

      try {
        fastApiProcess.kill(signal);
      } catch {
        clearTimeout(forceTimer);
        resolve();
      }
    });
  };

  const shutdown = async (signal: NodeJS.Signals, exitCode: number): Promise<void> => {
    if (isShuttingDown) {
      return;
    }
    isShuttingDown = true;
    console.log(`[server] Received ${signal}; shutting down gracefully...`);

    if (httpServer) {
      await new Promise<void>((resolve) => {
        httpServer!.close(() => resolve());
      });
    }

    await terminateChild('SIGTERM');
    process.exit(exitCode);
  };

  process.on('SIGINT', () => {
    void shutdown('SIGINT', 0);
  });
  process.on('SIGTERM', () => {
    void shutdown('SIGTERM', 0);
  });
  process.on('exit', () => {
    if (fastApiProcess.exitCode === null && fastApiProcess.signalCode === null) {
      try {
        fastApiProcess.kill('SIGTERM');
      } catch {
        // Ignore
      }
    }
  });

  fastApiProcess.on('error', (err) => {
    console.error(`[server] Failed to launch FastAPI process: ${err.message}`);
    if (!isShuttingDown) {
      void shutdown('SIGTERM', 1);
    }
  });

  fastApiProcess.on('exit', (code, signal) => {
    if (!isShuttingDown) {
      console.error(
        `[server] FastAPI backend exited unexpectedly (code=${code}, signal=${signal}).`,
      );
      void shutdown('SIGTERM', code && code !== 0 ? code : 1);
    }
  });

  try {
    await waitForBackendLiveness(fastApiProcess);
    console.log('[server] FastAPI liveness verified.');
  } catch (err) {
    console.error(
      `[server] Backend startup verification failed: ${err instanceof Error ? err.message : String(err)}`,
    );
    await terminateChild('SIGTERM');
    process.exit(1);
  }

  try {
    const readiness = await probeBackendEndpoint('/api/health/readiness');
    console.log(`[server] FastAPI readiness probe returned HTTP ${readiness.status}.`);
  } catch {
    console.warn('[server] FastAPI readiness probe unreachable at startup.');
  }

  const app = createExpressApp();
  httpServer = app.listen(listenPort, '0.0.0.0', () => {
    console.log(`[server] CareerLaunch production server listening on 0.0.0.0:${listenPort}`);
  });

  httpServer.on('error', (err) => {
    console.error(`[server] Express server error: ${err.message}`);
    void shutdown('SIGTERM', 1);
  });
}

void main();
