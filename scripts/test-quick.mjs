// The everyday check: lint, types, all unit tests and only the e2e specs of what has changed. Everything = `pnpm test` (deploy.sh).
// Usage: pnpm test:quick                     what differs from the last commit (new files too)
//        pnpm test:quick home games/island   these files or folders (another session works in the same folder)
//        pnpm test:quick --list [path…]      only says which specs it would run
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const E2E = 'tests/e2e/';

/** A change that every page feels: one spec of every kind instead of all of them. */
const CORE = ['catalog', 'coach-simon', 'exam-practice', 'kf-game', 'math-exam', 'penalty-multiply', 'profile', 'rewards', 'round-purse'];
/** Specs that go over many games: only their tests that name the changed game. */
const ACROSS = ['keyboard', 'no-scroll', 'screenshots', 'sounds'];

/** The first match decides. A name = the specs that start with it. @type {[RegExp, string[]][]} */
const RULES = [
  [/^home\//, ['school']],
  [/^profile\//, ['profile', 'school-look-pages']],
  [
    /^(catalog\.js|index\.html)$/,
    ['catalog', 'creatures', 'starwars', 'card-fx', 'trade', 'news', 'app', 'review-reminder', 'school.', 'school-look-pages'],
  ],
  [
    /^shared\/exam\//,
    ['exam', 'mixer', 'mistakes', 'sociales-planeta', 'naturales-entorno', 'english-animals', 'back-button', 'school-look'],
  ],
  [/^shared\/mixer\//, ['mixer', 'island-game']],
  [/^shared\/mistakes/, ['mistakes', 'exam-review', 'math-review', 'review-reminder', 'back-button']],
  [/^shared\/card-fx/, ['card-fx', 'catalog', 'creatures', 'starwars']],
  [/^shared\/cards\.js/, ['catalog', 'card-fx']],
  [/^shared\/creatures/, ['creatures']],
  [/^shared\/starwars/, ['starwars']],
  [/^shared\/news/, ['news']],
  [/^shared\/kit/, ['profile', 'school.']],
  [/^shared\/pad/, ['school-pad', 'school-room']],
  [/^shared\/sfx/, ['sounds', 'school-pad']],
  [/^(shared\/audio\.js|audio\/)/, ['word-match', 'dictado', 'chytanka', 'coach-simon', 'english-animals']],
  [/^shared\/vendor\//, ['island', 'workshop']],
  [/^shared\/kf-ui/, [...CORE, 'sounds', 'trade', 'back-button', 'school-look']],
  [/^shared\/kf\.css/, [...CORE, 'school-look', 'back-button']],
  [/^(shared\/|tests\/e2e\/(helpers|drivers)|tests\/(serve|e2e-queue)|playwright\.config)/, CORE],
  [/^tests\/e2e\/school-/, ['school']],
  [/^tests\/e2e\/eb-speech/, ['english-bedroom', 'keyboard', 'sounds']],
  [/^tests\/e2e\/column-math/, ['column-math']],
  [/^tests\/e2e\/screenshots/, ['screenshots']],
  // no page changes with these: lint, types and unit tests are enough
  [/^(tests\/unit|types|worker|migrations|scripts|backlog|\.pi|\.reviews|info)\/|\.(md|sh|jsonc?|ya?ml)$|^\.[a-z]+ignore$/, []],
];

/** Lines of the tests of a spec that name `slug`. */
const testsAbout = (source, slug) => {
  const lines = source.split('\n');
  const starts = lines.flatMap((line, i) => (/^\s*test\(/.test(line) ? [i] : []));
  return starts.filter((from, n) => lines.slice(from, starts[n + 1]).some((line) => line.includes(slug))).map((i) => i + 1);
};

/**
 * What to give to `playwright test` for these files.
 * @param {string[]} files paths from the root of the repo
 * @param {Record<string, string>} specs name without `.spec.mjs` → source
 */
export const specsFor = (files, specs) => {
  const names = Object.keys(specs);
  const picked = new Set();
  const add = (start) => {
    for (const name of names) if (`${name}.`.startsWith(start)) picked.add(name);
  };
  const tests = new Set();
  for (const file of files) {
    const own = file.match(/^tests\/e2e\/([^/]+)\.spec\.mjs/)?.[1];
    const slug = file.match(/^games\/([^/]+)\//)?.[1];
    if (own) {
      if (own in specs) picked.add(own);
    } else if (slug) {
      add(slug);
      if (slug === 'math-exam') picked.add('math-review');
      if (slug === 'mixer') add('island-game');
      if (/\/(index\.html|game\.js)$/.test(file) && slug !== 'island') add('back-button'); // the header is in every page
      for (const name of ACROSS) if (name in specs) for (const line of testsAbout(specs[name], slug)) tests.add(`${name}.spec.mjs:${line}`);
    } else for (const start of RULES.find(([path]) => path.test(file))?.[1] ?? CORE) add(start);
  }
  const lines = [...tests].filter((test) => !picked.has(test.split('.spec')[0]));
  return [...[...picked].map((name) => `${name}.spec.mjs`), ...lines].sort().map((name) => E2E + name);
};

const git = (...args) =>
  execFileSync('git', ['-C', root, ...args], { encoding: 'utf8' })
    .split('\0')
    .filter(Boolean);

const main = () => {
  const args = process.argv.slice(2);
  const paths = args.filter((arg) => arg !== '--list');
  const files = paths.length
    ? git('ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', ...paths)
    : [...git('diff', '-z', '--name-only', '--no-renames', 'HEAD'), ...git('ls-files', '-z', '--others', '--exclude-standard')];
  if (paths.length && !files.length) throw new Error(`No files in ${paths.join(', ')}`);
  const specs = Object.fromEntries(
    fs
      .readdirSync(root + E2E)
      .filter((name) => name.endsWith('.spec.mjs'))
      .map((name) => [name.slice(0, -'.spec.mjs'.length), fs.readFileSync(root + E2E + name, 'utf8')]),
  );
  const e2e = specsFor(files, specs);
  console.log(`${files.length} files → e2e: ${e2e.length ? `\n  ${e2e.join('\n  ')}` : 'none'}`);
  if (args.includes('--list')) return;
  const run = (...command) => {
    const { status } = spawnSync('pnpm', command, { cwd: root, stdio: 'inherit' });
    if (status !== 0) process.exit(status ?? 1);
  };
  run('run', 'lint');
  run('run', 'typecheck');
  run('run', 'test:unit');
  if (e2e.length) run('exec', 'playwright', 'test', ...e2e);
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();
