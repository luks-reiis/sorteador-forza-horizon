import { type AudioSource, useAudioPlayer } from 'expo-audio';
import { useCallback, useEffect } from 'react';

const CLICK = require('@/assets/audio/sfx/click.mp3');
const ROULETTE = require('@/assets/audio/sfx/roulette.mp3');
const REWARD = require('@/assets/audio/sfx/reward.mp3');
const WHOOSH = require('@/assets/audio/sfx/whoosh.mp3');

function useOneShot(source: AudioSource, volume: number) {
  const player = useAudioPlayer(source);

  useEffect(() => {
    player.volume = volume;
  }, [player, volume]);

  return useCallback(() => {
    void player.seekTo(0);
    player.play();
  }, [player]);
}

/** Efeitos curtos e baixos. Respeitam o modo silencioso do sistema. */
export function useSoundEffects() {
  return {
    playClick: useOneShot(CLICK, 0.5),
    playRoulette: useOneShot(ROULETTE, 0.4),
    playReward: useOneShot(REWARD, 0.5),
    playWhoosh: useOneShot(WHOOSH, 0.4),
  };
}
