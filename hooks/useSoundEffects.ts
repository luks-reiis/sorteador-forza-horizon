import { type AudioSource, useAudioPlayer } from 'expo-audio';
import { useCallback, useEffect } from 'react';

import { applyAudioMode } from '@/lib/audioSession';
import { useFeedbackSettings } from '@/providers/FeedbackSettingsProvider';

const CLICK = require('@/assets/audio/sfx/click.mp3');
const ROULETTE = require('@/assets/audio/sfx/roulette.mp3');
const REWARD = require('@/assets/audio/sfx/reward.mp3');
const WHOOSH = require('@/assets/audio/sfx/whoosh.mp3');

function useOneShot(source: AudioSource, volume: number, enabled: boolean, levelGain: number) {
  const player = useAudioPlayer(source);

  useEffect(() => {
    player.volume = volume * levelGain;
  }, [player, volume, levelGain]);

  return useCallback(() => {
    if (!enabled) return;
    void player.seekTo(0);
    player.play();
  }, [player, enabled]);
}

/** Efeitos curtos e baixos, que não interrompem outros apps de música. */
export function useSoundEffects() {
  const { sfxOn, sfxVolume: gain } = useFeedbackSettings();

  useEffect(() => {
    void applyAudioMode();
  }, []);

  return {
    playClick: useOneShot(CLICK, 0.5, sfxOn, gain),
    playRoulette: useOneShot(ROULETTE, 0.4, sfxOn, gain),
    playReward: useOneShot(REWARD, 0.5, sfxOn, gain),
    playWhoosh: useOneShot(WHOOSH, 0.4, sfxOn, gain),
  };
}
