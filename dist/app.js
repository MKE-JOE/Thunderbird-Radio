import { normalizePlaylist, formatTime, shuffled, nextTrackIndex } from './playlist.js?v=repeat-modes';

const $ = (id) => document.getElementById(id);
const audio = $('audio');
const idleTitle = $('now-title').textContent;
const idleArtist = $('now-artist').textContent;
const state = { playlist: { title: 'Thunderbird Radio', curator: 'MKE-JOE', description: '', tracks: [] }, current: -1, order: [], shuffle: false, repeat: 'off' };
let toastTimeout, playRequest = 0;
const shareURL = new URL('./', location.href).href;

function icon(button, name) { button.querySelector('use')?.setAttribute('href', `#i-${name}`); }
function toast(message) { clearTimeout(toastTimeout); $('toast').textContent = message; $('toast').hidden = false; toastTimeout = setTimeout(() => { $('toast').hidden = true; }, 6000); }
function paintRange(input) { const percent = (Number(input.value) - Number(input.min)) / (Number(input.max) - Number(input.min)) * 100; input.style.setProperty('--range-fill', `${percent}%`); }
function track() { return state.playlist.tracks[state.current]; }
function buildOrder() { const indexes = state.playlist.tracks.map((_, i) => i); state.order = state.shuffle ? shuffled(indexes.filter(i => i !== state.current)) : indexes; if (state.shuffle && state.current >= 0) state.order.unshift(state.current); }
function metadata() {
  const current = track();
  if (!current || !('mediaSession' in navigator)) return;
  try { navigator.mediaSession.metadata = new MediaMetadata({ title: current.title, artist: current.artist, album: state.playlist.title, artwork: [{ src: new URL('assets/icon.svg', location.href).href, sizes: '64x64', type: 'image/svg+xml' }] }); } catch { /* Older browsers may not accept SVG artwork. */ }
}
function updatePosition() {
  const duration = Number.isFinite(audio.duration) ? audio.duration : track()?.duration || 0;
  const elapsed = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
  $('elapsed').textContent = formatTime(elapsed);
  $('duration').textContent = formatTime(duration);
  $('seek').disabled = !duration || !Number.isFinite(audio.duration);
  $('seek').value = duration ? String(Math.min(1000, elapsed / duration * 1000)) : '0';
  $('seek').setAttribute('aria-valuetext', `${formatTime(elapsed)} of ${formatTime(duration)}`);
  paintRange($('seek'));
  if ('mediaSession' in navigator && 'setPositionState' in navigator.mediaSession && Number.isFinite(audio.duration) && audio.duration > 0) {
    try { navigator.mediaSession.setPositionState({ duration: audio.duration, playbackRate: audio.playbackRate, position: Math.min(elapsed, audio.duration) }); } catch { /* Optional OS integration. */ }
  }
}
function updatePlayback() {
  const isPlaying = !audio.paused && !audio.ended;
  icon($('play'), isPlaying ? 'pause' : 'play'); $('play').setAttribute('aria-label', isPlaying ? 'Pause' : 'Play');
  icon($('play-all'), isPlaying ? 'pause' : 'play'); $('play-all').querySelector('span').textContent = isPlaying ? 'Pause' : 'Play all';
  $('playing-bars').classList.toggle('active', isPlaying);
  $('now-title').textContent = track()?.title || idleTitle;
  $('now-artist').textContent = track()?.artist || idleArtist;
  $('track-list').querySelectorAll('.track-button').forEach((button, i) => {
    const active = i === state.current;
    button.classList.toggle('active', active);
    if (active) button.setAttribute('aria-current', 'true'); else button.removeAttribute('aria-current');
    button.setAttribute('aria-label', `${active && isPlaying ? 'Pause' : 'Play'} ${state.playlist.tracks[i].title} by ${state.playlist.tracks[i].artist}`);
    const number = button.querySelector('.track-number');
    number.replaceChildren();
    if (active) number.innerHTML = `<svg aria-hidden="true"><use href="#i-${isPlaying ? 'pause' : 'play'}"/></svg>`; else number.textContent = String(i + 1).padStart(2, '0');
  });
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = isPlaying ? 'playing' : state.current < 0 ? 'none' : 'paused';
}
function render() {
  const playlist = state.playlist;
  $('playlist-title').textContent = playlist.title;
  document.title = playlist.title;
  $('playlist-description').textContent = playlist.description;
  $('curator').textContent = `Curated by ${playlist.curator}`;
  $('hero-count').textContent = `${playlist.tracks.length} ${playlist.tracks.length === 1 ? 'track' : 'tracks'}`;
  $('track-count').textContent = String(playlist.tracks.length);
  const allKnown = playlist.tracks.length && playlist.tracks.every(t => t.duration > 0);
  const total = playlist.tracks.reduce((sum, item) => sum + item.duration, 0);
  $('total-time').textContent = allKnown ? `${Math.ceil(total / 60)} min of good sounds` : '';
  $('empty-state').hidden = playlist.tracks.length > 0;
  $('track-list').replaceChildren();
  playlist.tracks.forEach((item, i) => {
    const li = document.createElement('li');
    const button = document.createElement('button');
    button.className = 'track-button';
    button.innerHTML = `<span class="track-number" aria-hidden="true"></span><span class="track-name"><span class="track-thumb color-${i % 3}" aria-hidden="true"></span><span class="track-name-text"><strong></strong><span class="track-subtitle"></span></span></span><span class="track-artist"></span><span class="track-duration"></span>`;
    button.querySelector('strong').textContent = item.title;
    const subtitle = button.querySelector('.track-subtitle');
    const mobile = document.createElement('span'); mobile.className = 'mobile-artist'; mobile.textContent = item.artist;
    const note = document.createElement('span'); note.className = 'desktop-note'; note.textContent = item.note || 'From the collection';
    subtitle.append(mobile, note);
    button.querySelector('.track-artist').textContent = item.artist;
    button.querySelector('.track-duration').textContent = item.duration ? formatTime(item.duration) : '—';
    button.addEventListener('click', () => state.current === i ? togglePlay() : selectTrack(i, true));
    li.append(button); $('track-list').append(li);
  });
  ['play', 'play-all', 'shuffle-all', 'next', 'previous', 'shuffle', 'repeat'].forEach(id => { $(id).disabled = playlist.tracks.length === 0; });
  updatePlayback(); updatePosition();
}
async function startPlayback() {
  const request = ++playRequest;
  try { await audio.play(); } catch (error) {
    if (request !== playRequest || error.name === 'AbortError') return;
    toast(error.name === 'NotAllowedError' ? 'Tap Play to begin listening.' : 'This track couldn’t play. Try another track, or an MP3 version of this file.');
    updatePlayback();
  }
}
function selectTrack(index, play = false) {
  if (!state.playlist.tracks[index]) return;
  ++playRequest; audio.pause(); state.current = index;
  audio.src = track().src; audio.load(); metadata(); updatePlayback(); updatePosition();
  if (play) void startPlayback();
}
function togglePlay() {
  if (!state.playlist.tracks.length) return;
  if (state.current < 0) selectTrack(state.order[0] ?? 0, true);
  else if (audio.paused) { if (audio.ended) audio.currentTime = 0; void startPlayback(); }
  else { ++playRequest; audio.pause(); }
}
function next(fromEnd = false) {
  const index = nextTrackIndex(state.order, state.current, state.repeat, fromEnd);
  if (index === null) { updatePlayback(); return; }
  selectTrack(index, fromEnd || !audio.paused);
}
function previous() {
  if (state.current < 0) { selectTrack(state.order[0] ?? 0); return; }
  if (audio.currentTime > 3) { audio.currentTime = 0; updatePosition(); return; }
  const position = state.order.indexOf(state.current);
  selectTrack(state.order[(position - 1 + state.order.length) % state.order.length], !audio.paused);
}
function setShuffle(on) {
  state.shuffle = on; buildOrder(); $('shuffle').setAttribute('aria-pressed', String(on)); $('shuffle').setAttribute('aria-label', `Shuffle ${on ? 'on' : 'off'}`);
}
function setRepeat(mode) {
  state.repeat = mode;
  // Native looping repeats a track reliably, including in background playback.
  audio.loop = mode === 'one';
  const label = { off: 'Repeat off', all: 'Repeat playlist', one: 'Repeat track' }[mode];
  const action = { off: 'Click to repeat the playlist', all: 'Click to repeat this track', one: 'Click to turn repeat off' }[mode];
  $('repeat').setAttribute('aria-pressed', String(mode !== 'off'));
  $('repeat').setAttribute('aria-label', label);
  $('repeat').title = `${label}. ${action}.`;
  $('repeat').querySelector('.repeat-one').hidden = mode !== 'one';
}
function seekTo(time) { if (Number.isFinite(audio.duration)) { audio.currentTime = Math.max(0, Math.min(time, audio.duration)); updatePosition(); } }

$('play').addEventListener('click', togglePlay); $('play-all').addEventListener('click', togglePlay);
$('next').addEventListener('click', () => next()); $('previous').addEventListener('click', previous);
$('shuffle').addEventListener('click', () => setShuffle(!state.shuffle));
$('shuffle-all').addEventListener('click', () => { setShuffle(true); const index = state.order[Math.floor(Math.random() * state.order.length)]; selectTrack(index, true); buildOrder(); });
$('repeat').addEventListener('click', () => {
  setRepeat({ off: 'all', all: 'one', one: 'off' }[state.repeat]);
  toast({ off: 'Repeat off', all: 'Repeating the full playlist', one: 'Repeating the current track' }[state.repeat]);
});
setRepeat('off');
$('seek').addEventListener('input', () => seekTo(Number($('seek').value) / 1000 * audio.duration));
['play', 'pause', 'ended'].forEach(event => audio.addEventListener(event, updatePlayback));
audio.addEventListener('ended', () => next(true));
audio.addEventListener('timeupdate', updatePosition);
audio.addEventListener('loadedmetadata', () => { if (track() && Number.isFinite(audio.duration)) { track().duration = audio.duration; render(); } });
audio.addEventListener('error', () => { if (state.current >= 0) toast('This audio file is unavailable or unsupported. Try another track or an MP3 version.'); });
audio.addEventListener('waiting', () => { if (!audio.paused) $('now-artist').textContent = 'Buffering…'; });
audio.addEventListener('playing', updatePlayback);

function updateVolume() {
  icon($('mute'), audio.muted || audio.volume === 0 ? 'muted' : 'volume');
  $('mute').setAttribute('aria-label', audio.muted ? 'Unmute' : 'Mute'); $('mute').setAttribute('aria-pressed', String(audio.muted));
  $('volume').value = String(audio.muted ? 0 : audio.volume); $('volume').setAttribute('aria-valuetext', `${Math.round(Number($('volume').value) * 100)} percent`); paintRange($('volume'));
}
try { const saved = Number(localStorage.getItem('homebrew-volume')); audio.volume = localStorage.getItem('homebrew-volume') !== null && Number.isFinite(saved) ? Math.max(0, Math.min(1, saved)) : .8; } catch { audio.volume = .8; }
$('volume').addEventListener('input', () => { audio.volume = Number($('volume').value); audio.muted = audio.volume === 0; try { localStorage.setItem('homebrew-volume', String(audio.volume)); } catch { /* Private browsing can disable storage. */ } updateVolume(); });
$('mute').addEventListener('click', () => { if (audio.volume === 0) { audio.volume = .8; audio.muted = false; } else audio.muted = !audio.muted; updateVolume(); });
audio.addEventListener('volumechange', updateVolume); updateVolume();
// iOS routes volume through hardware controls; keep mute available and explain the limitation.
if (/iPad|iPhone|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) { $('volume').hidden = true; $('volume-hint').hidden = false; $('mute').title = 'Mute audio. Adjust loudness using your device volume buttons.'; }

if ('mediaSession' in navigator) {
  const handlers = { play: () => state.current < 0 ? togglePlay() : void startPlayback(), pause: () => audio.pause(), previoustrack: previous, nexttrack: () => next(), seekto: details => seekTo(details.seekTime), seekbackward: details => seekTo(audio.currentTime - (details.seekOffset || 10)), seekforward: details => seekTo(audio.currentTime + (details.seekOffset || 10)) };
  for (const [action, handler] of Object.entries(handlers)) { try { navigator.mediaSession.setActionHandler(action, handler); } catch { /* Not every browser supports every action. */ } }
}
document.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey || $('share-dialog').open || event.target.closest('input, textarea, button, a, summary, [contenteditable]')) return;
  if (event.code === 'Space') { event.preventDefault(); togglePlay(); }
  if (event.code === 'ArrowRight') { event.preventDefault(); seekTo(audio.currentTime + 10); }
  if (event.code === 'ArrowLeft') { event.preventDefault(); seekTo(audio.currentTime - 10); }
});

async function copyLink() {
  try { await navigator.clipboard.writeText(shareURL); toast('Playlist link copied. Pass it on.'); $('share-dialog').close(); }
  catch { $('share-url').focus(); $('share-url').select(); toast('Select and copy the link above.'); }
}
$('share')?.addEventListener('click', async () => {
  if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) toast('This is a local preview. Publish the site to get a link others can open.');
  $('share-url').value = shareURL; $('share-dialog').showModal();
});
$('copy-url').addEventListener('click', copyLink);

try {
  const response = await fetch('playlist.json', { cache: 'no-cache' });
  if (!response.ok) throw new Error('The playlist couldn’t load. Check your connection and refresh.');
  state.playlist = normalizePlaylist(await response.json(), location.href); buildOrder(); render();
} catch (error) { render(); $('playlist-description').textContent = 'Your playlist couldn’t load. Please refresh to try again.'; toast(error.message); }
