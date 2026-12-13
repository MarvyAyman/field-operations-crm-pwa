// Writes dist/releases.json by itself on every build, so nobody edits version numbers by hand.
//   admin / servant : a fingerprint of every source file outside src/desk (the main app)
//   caller          : a fingerprint of the call-desk app: src/desk plus every file it imports (shared code included)
// A role's number changes only when a file that role actually uses changed, so only that role sees «يوجد تحديثات».
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';

const SRC = resolve('src');
const EXT = ['.js', '.jsx', '.css', '.json'];

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (EXT.some((e) => p.endsWith(e))) out.push(p);
  }
  return out;
}

function resolveImport(from, spec) {
  if (!spec.startsWith('.')) return null;
  const base = resolve(dirname(from), spec);
  for (const c of [base, ...EXT.map((e) => base + e), ...EXT.map((e) => join(base, 'index' + e))]) {
    if (existsSync(c) && statSync(c).isFile()) return c;
  }
  return null;
}

// every file reachable from the entry through relative imports
function crawl(entry) {
  const seen = new Set();
  const todo = [entry];
  while (todo.length) {
    const f = todo.pop();
    if (seen.has(f)) continue;
    seen.add(f);
    if (!/\.(jsx?|)$/.test(f)) continue;
    const text = readFileSync(f, 'utf8');
    for (const m of text.matchAll(/(?:from\s+|import\s*\(\s*|import\s+)['"]([^'"]+)['"]/g)) {
      const r = resolveImport(f, m[1]);
      if (r) todo.push(r);
    }
  }
  return seen;
}

function fingerprint(files) {
  const h = createHash('sha1');
  for (const f of [...files].sort()) h.update(f.slice(SRC.length)).update(readFileSync(f));
  return h.digest('hex').slice(0, 8);
}

export function releasesPlugin() {
  const build = () => {
    const all = walk(SRC);
    const deskDir = join(SRC, 'desk');
    const main = all.filter((f) => !f.startsWith(deskDir));
    const caller = crawl(join(deskDir, 'DeskApp.jsx'));
    const entry = (files) => ({ version: fingerprint(files) });
    return { admin: entry(main), servant: entry(main), caller: entry(caller) };
  };
  return {
    name: 'releases-json',
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'releases.json', source: JSON.stringify(build(), null, 2) });
    },
  };
}
