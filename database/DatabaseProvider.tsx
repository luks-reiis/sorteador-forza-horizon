import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { createContext, type ReactNode, useContext, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { createSchema, ensureSettingsTable, SCHEMA_VERSION, upgradeSchema } from './schema';
import { seedSnapshots } from './seed';

const DATABASE_NAME = 'forza-companion.db';

const DatabaseContext = createContext<SQLiteDatabase | null>(null);

let progressListener: ((ratio: number) => void) | null = null;

/** Fica no globalThis para sobreviver ao Fast Refresh: na web, uma segunda conexão ao mesmo arquivo OPFS falha. */
const globalStore = globalThis as typeof globalThis & { __forzaDatabasePromise?: Promise<SQLiteDatabase> };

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
  await ensureSettingsTable(db);

  return db;
}

/** Garante uma única inicialização, mesmo com efeitos rodando duas vezes (StrictMode). */
function getDatabase(): Promise<SQLiteDatabase> {
  globalStore.__forzaDatabasePromise ??= initializeDatabase();
  return globalStore.__forzaDatabasePromise;
}

/** Na web, o SQLite segura um acesso exclusivo ao arquivo OPFS: uma segunda aba não consegue abri-lo. */
function isOpenInAnotherTab(error: Error): boolean {
  return error.message.includes('Access Handle');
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

  if (error && isOpenInAnotherTab(error)) {
    return (
      <View style={styles.loading}>
        <Text style={styles.loadingText}>O app já está aberto em outra aba do navegador. Feche as outras abas e recarregue esta.</Text>
      </View>
    );
  }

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
