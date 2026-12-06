import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { isThemeId, type ThemeId } from '@/constants/Themes';
import { useDatabase } from '@/database/DatabaseProvider';
import { getSetting, setSetting } from '@/database/settingsRepository';

const THEME_KEY = 'theme';

interface ThemeSettings {
  themeId: ThemeId;
  setThemeId: (themeId: ThemeId) => void;
}

const ThemeSettingsContext = createContext<ThemeSettings>({
  themeId: 'classic-light',
  setThemeId: () => {},
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const db = useDatabase();
  const [themeId, setState] = useState<ThemeId>('classic-light');

  useEffect(() => {
    let active = true;
    getSetting(db, THEME_KEY).then((saved) => {
      if (active && isThemeId(saved)) setState(saved);
    });
    return () => {
      active = false;
    };
  }, [db]);

  const setThemeId = useCallback(
    (next: ThemeId) => {
      setState(next);
      void setSetting(db, THEME_KEY, next);
    },
    [db],
  );

  const value = useMemo(() => ({ themeId, setThemeId }), [themeId, setThemeId]);

  return <ThemeSettingsContext.Provider value={value}>{children}</ThemeSettingsContext.Provider>;
}

export function useThemeSettings(): ThemeSettings {
  return useContext(ThemeSettingsContext);
}
