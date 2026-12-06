import { useAudioPlayer } from 'expo-audio';
import { useEffect } from 'react';

const TRACK = require('@/assets/audio/berlin-town-loop.mp3');

export function useLoopingMusic(enabled: boolean) {
  const player = useAudioPlayer(TRACK);

  useEffect(() => {
    player.loop = true;
    player.volume = 0.35;
  }, [player]);

  useEffect(() => {
    if (enabled) {
      player.play();
    } else {
      player.pause();
    }
  }, [enabled, player]);
}
