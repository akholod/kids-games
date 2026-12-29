// One heavy e2e run at a time on this machine: several agents start Playwright in the same repo, and together they choke the laptop.
// Used by playwright.config.mjs, so a bare `playwright test` waits its turn too.
import net from 'node:net';
import os from 'node:os';

// The lock is a listening port: taking it is atomic, and the system frees it when the run dies, however that happens.
const LOCK_PORT = 8794;
const LIGHT_WORKERS = 2;

/** Workers asked for on the command line; NaN without the option (or for `50%`). */
export const askedWorkers = (argv) => {
  const at = argv.findIndex((arg) => /^(--workers|-j)(=|$)/.test(arg));
  if (at < 0) return Number.NaN;
  return Number(argv[at].includes('=') ? argv[at].split('=')[1] : argv[at + 1]);
};

const tryLock = (port) =>
  new Promise((resolve, reject) => {
    const server = net.createServer((socket) => socket.destroy());
    server.once('error', (error) => (error.code === 'EADDRINUSE' ? resolve(false) : reject(error)));
    server.listen(port, '127.0.0.1', () => {
      server.unref(); // held until the process ends, but never keeps it alive
      resolve(true);
    });
  });

/** Lowers the priority of this run and waits until no other heavy run is on. At most 2 workers = a light run, it does not wait. */
export const waitForTurn = async (argv = process.argv, { port = LOCK_PORT, pause = 1000 } = {}) => {
  os.setPriority(Math.max(10, os.getPriority())); // workers and browsers inherit it
  if (askedWorkers(argv) <= LIGHT_WORKERS) return;
  for (let told = false; !(await tryLock(port)); told = true) {
    if (!told) console.error('Another e2e run is on, waiting for it to end (--workers=2 or fewer does not wait)…');
    await new Promise((resolve) => setTimeout(resolve, pause));
  }
};
