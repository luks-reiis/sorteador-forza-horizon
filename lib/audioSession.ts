import { setAudioModeAsync } from 'expo-audio';

let musicPlaying = false;

/**
 * Efeitos usam `mixWithOthers` para não pausar Spotify e outros apps. A música do app
 * mantém `doNotMix`, que pausa os outros apps como antes.
 * O modo é global, então é recalculado a cada mudança.
 */
export function applyAudioMode() {
  return setAudioModeAsync({
    interruptionMode: musicPlaying ? 'doNotMix' : 'mixWithOthers',
    playsInSilentMode: true,
    shouldPlayInBackground: false,
    shouldRouteThroughEarpiece: false,
    allowsRecording: false,
    allowsBackgroundRecording: false,
  });
}

export function setMusicPlaying(playing: boolean) {
  musicPlaying = playing;
  return applyAudioMode();
}
