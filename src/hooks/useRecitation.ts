import { createContext, useContext } from 'react';
import type { RecitationState } from '@/services/recitationPlayer';

export interface Recitation {
  state: RecitationState;
  /** The ayah of this surah being recited (1 during the opening basmalah), or null. */
  ayah: number | null;
  playFrom(ayah: number): void;
  pause(): void;
  resume(): void;
  stop(): void;
  next(): void;
  previous(): void;
  /** Moves to a moment in the recording, in seconds. */
  seekTo(seconds: number): void;
  /** Where the audio is, in seconds, and how long the recording is once that is known. */
  progress(): { position: number; duration: number | null };
}

export interface Listening {
  surah: number;
  ayah: number | null;
  start(surah: number, ayah: number, loopEnd?: number): void;
}
export const PlayerContext = createContext<Listening | null>(null);
export function useRecitation() {
  const session = useContext(PlayerContext);
  if (!session) throw new Error('Missing player');
  return session;
}
