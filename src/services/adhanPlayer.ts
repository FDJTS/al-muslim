import { clampVolume } from '@/domain/playback';
export interface AdhanState {
  playing: boolean;
  /** What the adhan is for, e.g. the prayer name. Empty for a preview. */
  label: string;
}

let state: AdhanState = { playing: false, label: '' };
let audio: HTMLAudioElement | null = null;
let source: Promise<string> | null = null;
let volume = 1;
const listeners = new Set<() => void>();

function setState(next: AdhanState): void {
  state = next;
  listeners.forEach((listener) => listener());
}

const CACHE = 'al-muslim-local-audio';
const PATH =
  typeof location !== 'undefined' && !/^https?:$/.test(location.protocol)
    ? 'https://almuslim.localhost/user-sound'
    : './user-sound';
export async function hasSound() {
  return typeof caches !== 'undefined' && (await caches.open(CACHE)).match(PATH).then(Boolean);
}
export async function setSound(file: File | null) {
  const cache = await caches.open(CACHE);
  if (file) {
    if (
      !['audio/mpeg', 'audio/ogg', 'audio/wav', 'audio/x-wav', 'audio/mp4'].includes(file.type) ||
      !file.size ||
      file.size > 20 * 1024 * 1024
    )
      throw new Error('format');
    await cache.put(PATH, new Response(file, { headers: { 'Content-Type': file.type } }));
  } else await cache.delete(PATH);
  adhanPlayer.stop();
  if (source)
    void source.then(
      (url) => URL.revokeObjectURL(url),
      () => undefined,
    );
  source = null;
}
async function resolveSource() {
  source ??= (async () => {
    const result = await (await caches.open(CACHE)).match(PATH);
    if (!result) throw new Error('missing');
    return URL.createObjectURL(await result.blob());
  })().catch((error) => {
    source = null;
    throw error;
  });
  return source;
}
export function prepareAdhan() {
  void resolveSource().catch(() => undefined);
}
// Read only the local file explicitly selected by this user.
export const adhanPlayer = {
  getState: (): AdhanState => state,

  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  /**
   * Plays the adhan. Resolves to false when playback could not start, which
   * browsers do for sound that was not triggered by the user.
   */
  async play(label = ''): Promise<boolean> {
    try {
      audio ??= new Audio();
      audio.volume = volume;
      audio.onended = () => setState({ playing: false, label: '' });
      audio.onerror = () => setState({ playing: false, label: '' });
      audio.src = await resolveSource();
      audio.currentTime = 0;
      await audio.play();
      setState({ playing: true, label });
      return true;
    } catch {
      setState({ playing: false, label: '' });
      return false;
    }
  },

  stop(): void {
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    if (state.playing) setState({ playing: false, label: '' });
  },

  /** The same in-app loudness the recitation uses. */
  setVolume(next: number): void {
    volume = clampVolume(next);
    if (audio) audio.volume = volume;
  },
};
