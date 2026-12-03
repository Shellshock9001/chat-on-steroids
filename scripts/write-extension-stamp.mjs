/** Generate one extension release payload without modifying the source checkout. */
import { createHash } from 'node:crypto';
import { lstatSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const STAMP_FILE = 'build-stamp.txt';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const extensionReleaseDir = path.join(root, 'build', 'extension');
const worker = 'background.js';
const slot = /^const workerStampValue = '([0-9a-f]{12})?';(?=\r?$)/m;
const emptySlot = "const workerStampValue = '';";

function included(name) {
  return name !== STAMP_FILE && !name.endsWith('/') && !name.endsWith('.d.ts') && !name.endsWith('.map');
}

export function extensionFiles(dir) {
  const found = [];
  function visit(current, relative = '') {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const name = relative ? relative + '/' + entry.name : entry.name;
      if (entry.isDirectory()) visit(path.join(current, entry.name), name);
      else if (included(name)) {
        if (!entry.isFile()) throw new Error('Unexpected extension entry: ' + name);
        found.push(name);
      }
    }
  }
  visit(dir);
  return found.sort((a, b) => a.localeCompare(b, 'en'));
}

function entriesIn(dir) {
  return Object.fromEntries(extensionFiles(dir).map(name => [name, readFileSync(path.join(dir, ...name.split('/')))]));
}
function sourceOf(entries) {
  const source = entries[worker] && Buffer.from(entries[worker]).toString('utf8');
  if (!source || !slot.test(source)) throw new Error('Extension worker has no release identity slot');
  return source;
}
function digest(entries, normalize = false) {
  const hash = createHash('sha256');
  for (const name of Object.keys(entries).filter(included).sort((a, b) => a.localeCompare(b, 'en'))) {
    hash.update(name + '\0');
    hash.update(normalize && name === worker
      ? Buffer.from(sourceOf(entries).replace(slot, emptySlot), 'utf8') : entries[name]);
  }
  return hash.digest('hex').slice(0, 12);
}

// These two digests come from one payload. A running worker names its embedded code
// identity. The package stamp includes the actual worker bytes and names the files on
// disk. An older worker reading that file cannot claim the new executing identity.
export function verifyExtensionEntries(entries) {
  const build = slot.exec(sourceOf(entries))?.[1];
  const stamp = entries[STAMP_FILE] && Buffer.from(entries[STAMP_FILE]).toString('utf8').trim();
  if (!build || build !== digest(entries, true)) throw new Error('Extension worker identity does not match release payload');
  if (stamp !== digest(entries)) throw new Error('Extension package digest does not match release payload');
  return { build, stamp };
}
export function verifyExtensionDirectory(dir) {
  const entries = entriesIn(dir);
  entries[STAMP_FILE] = readFileSync(path.join(dir, STAMP_FILE));
  return verifyExtensionEntries(entries);
}
export function stageExtension(target = extensionReleaseDir, manifest) {
  target = path.resolve(target);
  const relative = path.relative(root, target);
  if (!relative || path.isAbsolute(relative) ||
      !(relative.startsWith('build' + path.sep) || relative.startsWith('release' + path.sep)))
    throw new Error('Extension release output must stay inside build or release');
  let current = root;
  for (const part of relative.split(path.sep)) {
    current = path.join(current, part);
    try { if (lstatSync(current).isSymbolicLink()) throw new Error('Extension output cannot traverse a symbolic link'); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  const entries = entriesIn(path.join(root, 'extension'));
  entries.LICENSE = readFileSync(path.join(root, 'LICENSE'));
  if (manifest) entries['manifest.json'] = Buffer.from(JSON.stringify(manifest, null, 2) + '\n');
  const build = digest(entries, true);
  entries[worker] = Buffer.from(sourceOf(entries).replace(slot, "const workerStampValue = '" + build + "';"), 'utf8');
  entries[STAMP_FILE] = Buffer.from(digest(entries) + '\n');
  const identity = verifyExtensionEntries(entries);
  rmSync(target, { recursive: true, force: true });
  for (const [name, bytes] of Object.entries(entries)) {
    const file = path.join(target, ...name.split('/'));
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, bytes);
  }
  return { target, ...identity };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  const result = stageExtension();
  console.log('Extension release ' + result.build + ' (package ' + result.stamp + ') at ' + result.target);
}
