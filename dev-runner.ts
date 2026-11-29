/// <reference types="node" />

import {spawn, type ChildProcess} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const ROOT_DIR = process.cwd();
const BACKEND_DIR = path.join(ROOT_DIR, 'careerlaunch', 'backend');
const UVICORN_BIN = path.join(BACKEND_DIR, '.venv', 'bin', 'uvicorn');
const VITE_BIN = path.join(ROOT_DIR, 'node_modules', '.bin', 'vite');

const flagsmithToken = (process.env.FLAGSMITH_API_TOKEN || '').trim();

// Prepare backend environment: inherits environment and ensures FLAGSMITH_API_TOKEN is passed
const backendEnv: NodeJS.ProcessEnv = {
  ...process.env,
  API_HOST: '0.0.0.0',
  API_PORT: '8001',
  PYTHONUNBUFFERED: '1',
};
if (flagsmithToken) {
  backendEnv.FLAGSMITH_API_TOKEN = flagsmithToken;
}

// Prepare frontend environment: explicitly strip sensitive backend tokens and DB credentials
const viteEnv: NodeJS.ProcessEnv = {
  ...process.env,
};
delete viteEnv.FLAGSMITH_API_TOKEN;
delete viteEnv.VITE_FLAGSMITH_API_TOKEN;
delete viteEnv.SQL_PASSWORD;
delete viteEnv.SQL_ADMIN_PASSWORD;
delete viteEnv.SQL_ADMIN_USER;

let isShuttingDown = false;
let fastApiProcess: ChildProcess | null = null;
let viteProcess: ChildProcess | null = null;

function shutdown(exitCode = 0): void {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;
  console.log('\n[dev-runner] Shutting down development servers...');

  if (fastApiProcess && !fastApiProcess.killed) {
    try {
      fastApiProcess.kill('SIGTERM');
    } catch {
      // Process already terminated
    }
  }

  if (viteProcess && !viteProcess.killed) {
    try {
      viteProcess.kill('SIGTERM');
    } catch {
      // Process already terminated
    }
  }

  const forceKillTimer = setTimeout(() => {
    try {
      if (fastApiProcess && !fastApiProcess.killed) fastApiProcess.kill('SIGKILL');
      if (viteProcess && !viteProcess.killed) viteProcess.kill('SIGKILL');
    } catch {
      // Ignore
    }
    process.exit(exitCode);
  }, 1500);

  forceKillTimer.unref();
  setTimeout(() => process.exit(exitCode), 600).unref();
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
process.on('SIGHUP', () => shutdown(0));
process.on('exit', () => shutdown(0));

function startFastApi(): void {
  const binary = fs.existsSync(UVICORN_BIN) ? UVICORN_BIN : 'uvicorn';
  console.log('[dev-runner] Starting CareerLaunch FastAPI backend on port 8001...');

  fastApiProcess = spawn(
    binary,
    ['app.main:app', '--host', '0.0.0.0', '--port', '8001'],
    {
      cwd: BACKEND_DIR,
      env: backendEnv,
      stdio: 'inherit',
    },
  );

  fastApiProcess.on('error', (err) => {
    console.error('[dev-runner] Failed to start FastAPI process:', err.message);
    shutdown(1);
  });

  fastApiProcess.on('exit', (code, signal) => {
    if (!isShuttingDown) {
      console.warn(
        `[dev-runner] FastAPI process exited (code: ${code}, signal: ${signal}).`,
      );
      if (code !== 0 && code !== null) {
        shutdown(code);
      }
    }
  });
}

function startVite(): void {
  console.log('[dev-runner] Starting Vite dev server on port 3000...');

  // Pass through command line args or default to port 3000 and host 0.0.0.0
  const rawArgs = process.argv.slice(2);
  const viteArgs = rawArgs.length > 0 ? rawArgs : ['--port=3000', '--host=0.0.0.0'];

  viteProcess = spawn(VITE_BIN, viteArgs, {
    cwd: ROOT_DIR,
    env: viteEnv,
    stdio: 'inherit',
  });

  viteProcess.on('error', (err) => {
    console.error('[dev-runner] Failed to start Vite process:', err.message);
    shutdown(1);
  });

  viteProcess.on('exit', (code, signal) => {
    if (!isShuttingDown) {
      console.log(`[dev-runner] Vite process exited (code: ${code}, signal: ${signal}).`);
      shutdown(code ?? 0);
    }
  });
}

// Start backend first, then frontend
startFastApi();
startVite();
