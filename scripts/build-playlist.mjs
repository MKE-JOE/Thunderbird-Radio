import { readdir, readFile, writeFile, stat, mkdir } from 'node:fs/promises';
import { resolve, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AUDIO_EXTENSIONS, normalizePlaylist, trackName } from '../dist/playlist.js';

const root = fileURLToPath(new URL('../dist/', import.meta.url));
const playlistFile = resolve(root, 'playlist.json');
const data = JSON.parse(await readFile(playlistFile, 'utf8'));
const files = [];
async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = resolve(dir, entry.name);
    if (entry.isDirectory()) await walk(path);
    else if (entry.isFile() && AUDIO_EXTENSIONS.test(entry.name)) files.push(path);
  }
}
await mkdir(resolve(root, 'audio'), { recursive: true });
await walk(resolve(root, 'audio'));
files.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
const byURL = new Map(files.map(path => [relative(root, path).split(sep).map(encodeURIComponent).join('/'), path]));
const tracks = [], included = new Set();
for (const track of data.tracks || []) {
  // Retain intentionally configured remote tracks and the manual playlist order.
  if (/^https?:\/\//i.test(track.src)) { tracks.push(track); continue; }
  let src;
  try { src = track.src.split('/').map(part => encodeURIComponent(decodeURIComponent(part))).join('/').replace(/^\.\//, ''); } catch { throw new Error(`Invalid path: ${track.src}`); }
  if (byURL.has(src) && !included.has(src)) { tracks.push({ ...track, src }); included.add(src); }
}
for (const [src, path] of byURL) {
  const info = await stat(path);
  if (info.size >= 100 * 1024 * 1024) throw new Error(`${relative(root, path)} exceeds GitHub's 100 MiB file limit.`);
  if (included.has(src)) continue;
  tracks.push({ ...trackName(path.split(sep).pop()), src }); included.add(src);
}
const result = { ...data, tracks };
normalizePlaylist(result, 'https://example.test/');
await writeFile(playlistFile, JSON.stringify(result, null, 2) + '\n');
console.log(`Playlist ready: ${tracks.length} tracks. Deploy the dist folder.`);
