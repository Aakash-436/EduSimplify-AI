import { spawn } from 'node:child_process';
import process from 'node:process';

const children = [];
let shuttingDown = false;

function startProcess(label, command, args) {
  const child = spawn(command, args, {
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: process.env,
  });

  child.on('exit', (code, signal) => {
    if (shuttingDown) return;
    console.log(`[dev:all] ${label} exited (code=${code ?? 'null'}, signal=${signal ?? 'null'})`);
    if (code && code !== 0) {
      shutdown(code);
    }
  });

  children.push(child);
  return child;
}

function shutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    if (!child.killed) {
      child.kill('SIGTERM');
    }
  }
  setTimeout(() => process.exit(exitCode), 300);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

console.log('[dev:all] Starting RS256 token server (port 8787) and Vite dev server (port 5173)...');
startProcess('token-server', 'node', ['server/wxoTokenServer.mjs']);
startProcess('vite', 'npx', ['vite']);
