import { useEffect, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { useDatabase } from '@/database/DatabaseProvider';
import { useThemeColors } from '@/hooks/useThemeColors';
import {
  downloadCarImages,
  getImageSyncState,
  loadLocalImageStore,
  setOnlineImagesMode,
} from '@/services/carImageSync';

type Phase = 'checking' | 'choose' | 'downloading' | 'ready';

/** Na primeira abertura pergunta se as imagens devem ser baixadas e só libera o app depois disso. */
export function ImageSetupGate({ children }: { children: ReactNode }) {
  const db = useDatabase();
  const colors = useThemeColors();
  const [phase, setPhase] = useState<Phase>('checking');
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getImageSyncState(db).then(async ({ mode }) => {
      if (!active) return;
      if (mode) {
        await loadLocalImageStore(db);
        setPhase('ready');
      } else {
        setPhase('choose');
      }
    });
    return () => {
      active = false;
    };
  }, [db]);

  const startDownload = async () => {
    setError(null);
    setPhase('downloading');
    try {
      await downloadCarImages(db, (done, total) =>
        setProgress({ done, total }),
      );
      setPhase('ready');
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : 'Erro ao baixar as imagens.',
      );
      setPhase('choose');
    }
  };

  const useOnline = async () => {
    await setOnlineImagesMode(db);
    setPhase('ready');
  };

  if (phase === 'ready') return children;

  if (phase === 'checking' || phase === 'downloading') {
    const ratio = progress.total > 0 ? progress.done / progress.total : 0;
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        {phase === 'checking' ? (
          <ActivityIndicator size="large" color={colors.tint} />
        ) : (
          <>
            <Text style={[styles.title, { color: colors.text }]}>
              Baixando imagens dos carros
            </Text>
            <View style={[styles.track, { backgroundColor: colors.border }]}>
              <View
                style={[
                  styles.fill,
                  {
                    backgroundColor: colors.tint,
                    width: `${Math.round(ratio * 100)}%`,
                  },
                ]}
              />
            </View>
            <Text style={{ color: colors.muted, fontSize: 14 }}>
              {progress.done} de {progress.total} ({Math.round(ratio * 100)}%)
            </Text>
            <Text
              style={{ color: colors.muted, fontSize: 13, textAlign: 'center' }}
            >
              Isso acontece só na primeira abertura. Não feche o app.
            </Text>
          </>
        )}
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <Text style={[styles.title, { color: colors.text }]}>
        Imagens dos carros
      </Text>
      <Text style={{ color: colors.muted, fontSize: 15, textAlign: 'center' }}>
        Baixar as imagens (cerca de 100 MB) deixa o app funcionando sem
        internet. Se preferir, o app usa as imagens online. Você pode baixar
        depois em Ajustes.
      </Text>
      {error ? (
        <Text style={{ color: colors.tint, fontSize: 14, textAlign: 'center' }}>
          {error}
        </Text>
      ) : null}
      <Pressable
        style={[styles.button, { backgroundColor: colors.tint }]}
        onPress={startDownload}
      >
        <Text style={[styles.buttonText, { color: colors.background }]}>
          Baixar agora
        </Text>
      </Pressable>
      <Pressable
        style={[styles.button, { borderColor: colors.border, borderWidth: 1 }]}
        onPress={useOnline}
      >
        <Text style={[styles.buttonText, { color: colors.text }]}>
          Usar online
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    padding: 24,
  },
  title: { fontSize: 20, fontWeight: '700', textAlign: 'center' },
  track: { width: '100%', height: 12, borderRadius: 6, overflow: 'hidden' },
  fill: { height: '100%' },
  button: {
    width: '100%',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  buttonText: { fontSize: 16, fontWeight: '600' },
});
