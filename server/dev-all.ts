import { spawn } from 'node:child_process';

const isWin = process.platform === 'win32';
const apiProc = spawn(isWin ? 'npx.cmd' : 'npx', ['tsx', 'watch', 'server/dev.ts'], {
  stdio: 'inherit',
  shell: isWin,
});
const webProc = spawn(isWin ? 'npm.cmd' : 'npm', ['--prefix', 'frontend', 'run', 'dev'], {
  stdio: 'inherit',
  shell: isWin,
});

const shutdown = () => {
  apiProc.kill();
  webProc.kill();
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
