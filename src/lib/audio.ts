import type { FutureAudioConfig } from '../config/constellation.config';

/**
 * Reserved audio controller seam for a future Kindred Web Gifts release.
 *
 * Audio is intentionally disabled in this version (no <audio> element is mounted
 * and no audio file is fetched). When a sender adds `assets.music.src` in a
 * future release, wire an HTMLAudioElement inside `useAmbientAudio` and render
 * a quiet play/mute toggle beside the existing sky motion control.
 */
export interface AmbientAudioState {
  available: boolean;
  isPlaying: boolean;
  toggle: () => void;
}

export function getAmbientAudioState(config?: FutureAudioConfig): AmbientAudioState {
  const hasSource = Boolean(config?.src && config.src.trim().length > 0);
  return {
    available: hasSource && false, // Flip when enabling audio UI in v2
    isPlaying: false,
    toggle: () => {
      // No-op in v1.
    },
  };
}
