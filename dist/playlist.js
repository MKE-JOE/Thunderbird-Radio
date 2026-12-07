export const AUDIO_EXTENSIONS = /\.(mp3|m4a|aac|wav|ogg|oga|opus|flac|webm)$/i;

// Only published HTTP(S) or relative audio paths are accepted.
export function safeAudioSource(source, base = globalThis.location?.href || 'https://example.test/') {
  if (typeof source !== 'string' || !source.trim()) return null;
  try {
    const url = new URL(source, base);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;
    if (new URL(base).protocol === 'https:' && url.protocol !== 'https:') return null;
    return source;
  } catch { return null; }
}

export function normalizePlaylist(value, base) {
  if (!value || typeof value !== 'object' || !Array.isArray(value.tracks)) throw new Error('The playlist file is missing a tracks list.');
  const tracks = value.tracks.map((track, index) => {
    if (!track || typeof track !== 'object' || !safeAudioSource(track.src, base)) throw new Error(`Track ${index + 1} has an invalid audio link.`);
    return {
      id: `published-${index}`,
      title: String(track.title || `Track ${index + 1}`).slice(0, 160),
      artist: String(track.artist || 'Independent audio').slice(0, 160),
      src: track.src,
      duration: Number.isFinite(track.duration) && track.duration > 0 ? track.duration : 0,
      note: String(track.note || '').slice(0, 120),
    };
  });
  return { title: String(value.title || 'Thunderbird Radio').slice(0, 80), description: String(value.description || '').slice(0, 240), curator: String(value.curator || 'Home Brew').slice(0, 80), tracks };
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  return `${mins}:${String(total % 60).padStart(2, '0')}`;
}

export function trackName(filename) {
  const stem = filename.replace(AUDIO_EXTENSIONS, '').replace(/^\d+[\s._-]+/, '').replace(/_/g, ' ');
  const parts = stem.split(' - ');
  return parts.length > 1 ? { artist: parts.shift().trim(), title: parts.join(' - ').trim() } : { artist: 'Independent audio', title: stem || 'Untitled track' };
}

export function shuffled(values, random = Math.random) {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// Automatic playback respects repeat; a listener's Next command always advances.
export function nextTrackIndex(order, current, repeat = 'off', fromEnd = false) {
  if (!order.length) return null;
  const position = order.indexOf(current);
  if (fromEnd && repeat === 'one' && position >= 0) return current;
  if (fromEnd && repeat === 'off' && position === order.length - 1) return null;
  return order[(position + 1) % order.length];
}

