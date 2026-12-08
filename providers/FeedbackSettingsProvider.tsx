import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { useDatabase } from '@/database/DatabaseProvider';
import { getSetting, setSetting } from '@/database/settingsRepository';

const SFX_KEY = 'sfx';
const HAPTICS_KEY = 'haptics';
const SFX_VOLUME_KEY = 'sfxVolume';
const MUSIC_VOLUME_KEY = 'musicVolume';

/** Volume de 0 (mudo) a 1 (máximo). */
export type Volume = number;

function parseVolume(saved: string | null): Volume {
  const value = Number(saved);
  if (saved === null || Number.isNaN(value)) return 1;
  return Math.min(1, Math.max(0, value));
}

interface FeedbackSettings {
  sfxOn: boolean;
  hapticsOn: boolean;
  sfxVolume: Volume;
  musicVolume: Volume;
  setSfxOn: (on: boolean) => void;
  setHapticsOn: (on: boolean) => void;
  setSfxVolume: (volume: Volume) => void;
  setMusicVolume: (volume: Volume) => void;
}

const FeedbackSettingsContext = createContext<FeedbackSettings>({
  sfxOn: true,
  hapticsOn: true,
  sfxVolume: 1,
  musicVolume: 1,
  setSfxOn: () => {},
  setHapticsOn: () => {},
  setSfxVolume: () => {},
  setMusicVolume: () => {},
});

export function FeedbackSettingsProvider({ children }: { children: ReactNode }) {
  const db = useDatabase();
  const [sfxOn, setSfxState] = useState(true);
  const [hapticsOn, setHapticsState] = useState(true);
  const [sfxVolume, setSfxVolumeState] = useState<Volume>(1);
  const [musicVolume, setMusicVolumeState] = useState<Volume>(1);

  useEffect(() => {
    let active = true;
    Promise.all([
      getSetting(db, SFX_KEY),
      getSetting(db, HAPTICS_KEY),
      getSetting(db, SFX_VOLUME_KEY),
      getSetting(db, MUSIC_VOLUME_KEY),
    ]).then(([sfx, haptics, savedSfxVolume, savedMusicVolume]) => {
      if (!active) return;
      if (sfx !== null) setSfxState(sfx === '1');
      if (haptics !== null) setHapticsState(haptics === '1');
      setSfxVolumeState(parseVolume(savedSfxVolume));
      setMusicVolumeState(parseVolume(savedMusicVolume));
    });
    return () => {
      active = false;
    };
  }, [db]);

  const setSfxVolume = useCallback(
    (volume: Volume) => {
      setSfxVolumeState(volume);
      void setSetting(db, SFX_VOLUME_KEY, String(volume));
    },
    [db],
  );

  const setMusicVolume = useCallback(
    (volume: Volume) => {
      setMusicVolumeState(volume);
      void setSetting(db, MUSIC_VOLUME_KEY, String(volume));
    },
    [db],
  );

  const setSfxOn = useCallback(
    (on: boolean) => {
      setSfxState(on);
      void setSetting(db, SFX_KEY, on ? '1' : '0');
    },
    [db],
  );

  const setHapticsOn = useCallback(
    (on: boolean) => {
      setHapticsState(on);
      void setSetting(db, HAPTICS_KEY, on ? '1' : '0');
    },
    [db],
  );

  const value = useMemo(
    () => ({
      sfxOn,
      hapticsOn,
      sfxVolume,
      musicVolume,
      setSfxOn,
      setHapticsOn,
      setSfxVolume,
      setMusicVolume,
    }),
    [sfxOn, hapticsOn, sfxVolume, musicVolume, setSfxOn, setHapticsOn, setSfxVolume, setMusicVolume],
  );

  return <FeedbackSettingsContext.Provider value={value}>{children}</FeedbackSettingsContext.Provider>;
}

export function useFeedbackSettings(): FeedbackSettings {
  return useContext(FeedbackSettingsContext);
}
