import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { createContext, type ReactNode, useContext, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { createSchema, SCHEMA_VERSION, upgradeSchema } from './schema';
import { seedSnapshots } from './seed';

const DATABASE_NAME = 'forza-companion.db';

const DatabaseContext = createContext<SQLiteDatabase | null>(null);

let progressListener: ((ratio: number) => void) | null = null;
let databasePromise: Promise<SQLiteDatabase> | null = null;

async function initializeDatabase(): Promise<SQLiteDatabase> {
  const db = await openDatabaseAsync(DATABASE_NAME);
  await db.execAsync('PRAGMA journal_mode = WAL');

  const version = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const installed = version?.user_version ?? 0;
  if (installed < SCHEMA_VERSION) {
    await db.withTransactionAsync(async () => {
      if (installed === 0) await createSchema(db);
      else await upgradeSchema(db);
      await seedSnapshots(db, (done, total) => progressListener?.(done / total));
      await db.execAsync(`PRAGMA user_version = ${SCHEMA_VERSION}`);
    });
  }

  return db;
}

/** Garante uma única inicialização, mesmo com efeitos rodando duas vezes (StrictMode). */
function getDatabase(): Promise<SQLiteDatabase> {
  databasePromise ??= initializeDatabase();
  return databasePromise;
}

export function DatabaseProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<SQLiteDatabase | null>(null);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let active = true;
    progressListener = setProgress;
    getDatabase().then(
      (ready) => active && setDb(ready),
      (reason: unknown) => active && setError(reason instanceof Error ? reason : new Error(String(reason))),
    );
    return () => {
      active = false;
    };
  }, []);

  if (error) throw error;

  if (!db) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" />
        <Text style={styles.loadingText}>Preparando banco de dados… {Math.round(progress * 100)}%</Text>
      </View>
    );
  }

  return <DatabaseContext.Provider value={db}>{children}</DatabaseContext.Provider>;
}

export function useDatabase(): SQLiteDatabase {
  const db = useContext(DatabaseContext);
  if (!db) throw new Error('useDatabase deve ser usado dentro de DatabaseProvider');
  return db;
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 },
  loadingText: { fontSize: 16 },
});
