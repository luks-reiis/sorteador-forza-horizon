import { useAudioPlayer } from 'expo-audio';
import { useEffect } from 'react';

import { setMusicPlaying } from '@/lib/audioSession';
import { useFeedbackSettings } from '@/providers/FeedbackSettingsProvider';

const TRACK = require('@/assets/audio/berlin-town-loop.mp3');
const MUSIC_BASE_VOLUME = 0.35;

export function useLoopingMusic(enabled: boolean) {
  const player = useAudioPlayer(TRACK);
  const { musicVolume } = useFeedbackSettings();

  useEffect(() => {
    player.loop = true;
  }, [player]);

  useEffect(() => {
    player.volume = MUSIC_BASE_VOLUME * musicVolume;
  }, [player, musicVolume]);

  useEffect(() => {
    void setMusicPlaying(enabled);
    if (enabled) {
      player.play();
    } else {
      player.pause();
    }
  }, [enabled, player]);

  // O player é liberado ao desmontar; sem isso, os efeitos continuariam pausando outros apps.
  useEffect(() => () => void setMusicPlaying(false), []);
}
