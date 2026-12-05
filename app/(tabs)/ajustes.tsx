import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useDatabase } from '@/database/DatabaseProvider';
import { useDatabaseData } from '@/hooks/useDatabaseData';
import { useThemeColors } from '@/hooks/useThemeColors';
import {
  downloadCarImages,
  getImageStatus,
  type ImageCredit,
  type ImageDownloadProgress,
  type ImageStatus,
  listImageCredits,
} from '@/services/carImageSync';

const SOURCE_LINKS = [
  { label: 'Forza Wiki', url: 'https://forza.fandom.com' },
  { label: 'ForzaLabs', url: 'https://forza.labsgg.com' },
];

export default function AjustesScreen() {
  const colors = useThemeColors();
  const db = useDatabase();
  const { data: status, refresh } = useDatabaseData<ImageStatus>(
    { withImage: 0, offline: 0 },
    getImageStatus,
    [],
  );
  const { data: credits } = useDatabaseData<ImageCredit[]>([], listImageCredits, []);
  const [progress, setProgress] = useState<ImageDownloadProgress | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

  async function handleDownload() {
    setRunning(true);
    setMessage(null);
    try {
      const failed = await downloadCarImages(db, setProgress);
      setMessage(
        failed > 0
          ? `${failed} imagem(ns) não baixaram. Toque de novo para tentar outra vez.`
          : 'Todas as imagens estão no aparelho.',
      );
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Falha no download das imagens.');
    } finally {
      setRunning(false);
      setProgress(null);
      await refresh();
    }
  }

  const pendingCount = status.withImage - status.offline;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.content}>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.title, { color: colors.text }]}>Imagens offline</Text>
        <Text style={{ color: colors.muted, fontSize: 14 }}>
          {status.offline} de {status.withImage} imagens no aparelho
          {pendingCount > 0 ? ` · ${pendingCount} para baixar` : ''}
        </Text>
        {progress ? (
          <>
            <View style={[styles.bar, { backgroundColor: colors.border }]}>
              <View
                style={[
                  styles.barFill,
                  { width: `${Math.round((progress.done / progress.total) * 100)}%`, backgroundColor: colors.tint },
                ]}
              />
            </View>
            <Text style={{ color: colors.muted, fontSize: 13 }}>
              Baixando {progress.done} de {progress.total}
              {progress.failed > 0 ? ` · ${progress.failed} com falha` : ''}
            </Text>
          </>
        ) : null}
        <Pressable
          onPress={handleDownload}
          disabled={running || pendingCount === 0}
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: colors.tint, opacity: running || pendingCount === 0 || pressed ? 0.6 : 1 },
          ]}>
          <Text style={styles.buttonText}>
            {pendingCount === 0 ? 'Imagens já baixadas' : running ? 'Baixando…' : 'Baixar imagens para uso offline'}
          </Text>
        </Pressable>
        {message ? <Text style={{ color: colors.muted, fontSize: 13 }}>{message}</Text> : null}
      </View>

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.title, { color: colors.text }]}>Sobre</Text>
        <Text style={{ color: colors.muted, fontSize: 14 }}>
          Companheiro e sorteador de carros para Forza Horizon 1 a 6. Projeto pessoal e de aprendizado, sem fins
          comerciais.
        </Text>
        <Text style={{ color: colors.muted, fontSize: 13 }}>
          Forza é marca da Microsoft e da Turn 10 Studios. Este app não é oficial e não tem vínculo com elas.
        </Text>

        <Text style={[styles.subtitle, { color: colors.text }]}>Créditos das imagens</Text>
        {credits.length === 0 ? (
          <Text style={{ color: colors.muted, fontSize: 13 }}>Nenhuma imagem com crédito.</Text>
        ) : (
          credits.map((item) => (
            <Text key={item.credit} style={{ color: colors.muted, fontSize: 13 }}>
              {item.credit} · {item.count} imagens
            </Text>
          ))
        )}

        <Text style={[styles.subtitle, { color: colors.text }]}>Sites</Text>
        {SOURCE_LINKS.map((link) => (
          <Pressable key={link.url} onPress={() => Linking.openURL(link.url)}>
            <Text style={{ color: colors.tint, fontSize: 14 }}>{link.label} · {link.url}</Text>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  card: {
    padding: 16,
    marginBottom: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 15,
    fontWeight: '600',
    marginTop: 8,
  },
  bar: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
  },
  button: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    alignItems: 'center',
  },
  buttonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
});
