import type { SQLiteDatabase } from 'expo-sqlite';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { useDatabase } from '@/database/DatabaseProvider';

/** Carrega dados do banco ao ganhar foco na tela e quando `deps` mudam. */
export function useDatabaseData<T>(
  initial: T,
  load: (db: SQLiteDatabase) => Promise<T>,
  deps: unknown[],
) {
  const db = useDatabase();
  const [data, setData] = useState<T>(initial);

  const refresh = useCallback(async () => {
    setData(await load(db));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, ...deps]);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  return { data, refresh };
}
