import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useDatabaseData } from '@/hooks/useDatabaseData';
import { useThemeColors } from '@/hooks/useThemeColors';
import { getImageStatus, type ImageCredit, type ImageStatus, listImageCredits } from '@/services/carImages';

const SOURCE_LINKS = [
  { label: 'Forza Wiki', url: 'https://forza.fandom.com' },
  { label: 'ForzaLabs', url: 'https://forza.labsgg.com' },
  { label: 'Planet Carz', url: 'https://www.planetcarsz.com' },
];

export default function AjustesScreen() {
  const colors = useThemeColors();
  const { data: status } = useDatabaseData<ImageStatus>({ bundled: 0, uploaded: 0 }, getImageStatus, []);
  const { data: credits } = useDatabaseData<ImageCredit[]>([], listImageCredits, []);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.content}>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.title, { color: colors.text }]}>Imagens</Text>
        <Text style={{ color: colors.muted, fontSize: 14 }}>
          {status.bundled} imagens incluídas no app para uso offline
        </Text>
        <Text style={{ color: colors.muted, fontSize: 14 }}>
          {status.uploaded} fotos enviadas por você
        </Text>
        <Text style={{ color: colors.muted, fontSize: 13 }}>
          Para trocar a foto de um carro, toque na miniatura dele na garagem, na lista de compras ou no sorteio.
        </Text>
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
});
