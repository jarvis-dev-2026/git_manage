const { spawn } = require('child_process');

delete process.env.ELECTRON_RUN_AS_NODE;

const electronExecutable = require('electron');
const args = process.argv.slice(2);

const child = spawn(electronExecutable, args, {
  stdio: 'inherit',
  windowsHide: false,
  env: process.env,
});

child.on('error', (error) => {
  console.error(error?.message || String(error));
  process.exit(1);
});

child.on('exit', (code) => {
  process.exit(typeof code === 'number' ? code : 0);
});
