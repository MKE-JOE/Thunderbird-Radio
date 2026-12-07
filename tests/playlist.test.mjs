import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { normalizePlaylist, safeAudioSource, trackName, shuffled } from '../dist/playlist.js';
import { createPreviewServer } from '../scripts/serve.mjs';

test('published audio links reject executable, local, credential-bearing and mixed-content URLs', () => {
  for (const value of ['javascript:alert(1)', 'file:///etc/passwd', 'data:audio/wav,AA', 'blob:https://test/x', 'https://user:pass@test/a.mp3', 'http://test/a.mp3', '']) assert.equal(safeAudioSource(value, 'https://test/app/'), null);
  assert.equal(safeAudioSource('audio/first%20light.mp3', 'https://test/repo/'), 'audio/first%20light.mp3');
  assert.equal(safeAudioSource('https://cdn.test/music.mp3', 'https://test/'), 'https://cdn.test/music.mp3');
});
test('invalid playlists fail clearly while missing metadata receives usable defaults', () => {
  assert.throws(() => normalizePlaylist({ tracks: [{ src: 'javascript:alert(1)' }] }), /invalid audio link/);
  assert.throws(() => normalizePlaylist({}), /tracks list/);
  const p = normalizePlaylist({ tracks: [{ src: 'audio/song.mp3', duration: Infinity }] });
  assert.equal(p.tracks[0].title, 'Track 1'); assert.equal(p.tracks[0].duration, 0);
});
test('new audio filenames provide the artist and track name', () => {
  assert.deepEqual(trackName('01 Artist - Song_title.mp3'), { artist: 'Artist', title: 'Song title' });
  assert.deepEqual(trackName('A café.wav'), { artist: 'Independent audio', title: 'A café' });
});
test('shuffle never changes the source list or loses or duplicates a track', () => {
  const source = [0, 1, 2, 3, 4]; const result = shuffled(source, () => .2);
  assert.deepEqual(source, [0, 1, 2, 3, 4]); assert.deepEqual([...result].sort(), source); assert.notDeepEqual(result, source);
});
test('the shipped listener page contains no upload or playlist management interface', async () => {
  const html = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8');
  assert.doesNotMatch(html, /type=["']file|id=["'](?:editor|manage|export|file-input)|contenteditable/i);
  assert.match(html, /id="play"/); assert.match(html, /id="share"/);
});
test('anonymous write requests cannot change the playlist and byte ranges still work', async (t) => {
  const server = createPreviewServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => { server.closeAllConnections(); server.close(resolve); }));
  const url = `http://127.0.0.1:${server.address().port}`;
  const before = await (await fetch(`${url}/playlist.json`)).text();
  for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
    const result = await fetch(`${url}/playlist.json`, { method, body: '{"tracks":[]}' });
    assert.equal(result.status, 405); assert.equal(result.headers.get('allow'), 'GET, HEAD');
  }
  assert.equal(await (await fetch(`${url}/playlist.json`)).text(), before);
  const range = await fetch(`${url}/assets/icon.svg`, { headers: { Range: 'bytes=0-43' } });
  assert.equal(range.status, 206); assert.equal((await range.arrayBuffer()).byteLength, 44);
});
