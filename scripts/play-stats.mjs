#!/usr/bin/env node
// Who played lately and on what: finished rounds of logged-in players. Reads only.
// Usage: node scripts/play-stats.mjs [days = 14] [--local]
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
const local = args.includes('--local');
const days = Number(args.find((a) => !a.startsWith('--')) ?? 14);
if (!Number.isInteger(days) || days < 1) {
  console.error('Usage: node scripts/play-stats.mjs [days] [--local]');
  process.exit(1);
}
// KF_PERSIST_TO: optional local state dir (use the same --persist-to as `wrangler dev`).
const persist = local && process.env.KF_PERSIST_TO ? ['--persist-to', process.env.KF_PERSIST_TO] : [];
const since = Date.now() - days * 86_400_000;
const sql = `SELECT u.name, COALESCE(r.device, '?') AS device, COALESCE(r.screen, '?') AS screen, r.slug, r.at FROM results r JOIN users u ON u.id = r.user_id WHERE r.at > ${since}`;
const out = execFileSync(
  'wrangler',
  ['d1', 'execute', 'keeper-fun-games', local ? '--local' : '--remote', ...persist, '--json', '--command', sql],
  {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  },
);
/** @type {{ name: string, device: string, screen: string, slug: string, at: number }[]} */
const rounds = JSON.parse(out)[0].results;

/** Rounds per value of `by`, the most first, each with how many different values of `of` it had. */
const table = (/** @type {'name' | 'device' | 'screen' | 'slug'} */ by, /** @type {'name' | 'device'} */ of) => {
  const rows = Map.groupBy(rounds, (r) => r[by]);
  return [...rows]
    .sort((a, b) => b[1].length - a[1].length)
    .map(([key, list]) => ({
      [by]: key,
      rounds: list.length,
      [`${of}s`]: [...new Set(list.map((r) => r[of]))].join(', '),
      last: new Date(Math.max(...list.map((r) => r.at))).toLocaleString('sv').slice(0, 16),
    }));
};
console.log(`Last ${days} days: ${rounds.length} rounds («?» = device not known)`);
console.table(table('device', 'name'));
console.table(table('screen', 'device'));
console.table(table('name', 'device'));
console.table(table('slug', 'name'));
