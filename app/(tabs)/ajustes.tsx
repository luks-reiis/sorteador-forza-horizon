import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { THEME_OPTIONS } from '@/constants/Themes';
import { useDatabaseData } from '@/hooks/useDatabaseData';
import { useLoopingMusic } from '@/hooks/useLoopingMusic';
import { useThemeColors } from '@/hooks/useThemeColors';
import { getImageStatus, type ImageCredit, type ImageStatus, listImageCredits } from '@/services/carImages';
import { useThemeSettings } from '@/providers/ThemeProvider';

const SOURCE_LINKS = [
  { label: 'Forza Wiki', url: 'https://forza.fandom.com' },
  { label: 'ForzaLabs', url: 'https://forza.labsgg.com' },
  { label: 'Planet Carz', url: 'https://www.planetcarsz.com' },
];

const SOUND_CREDITS = [
  'Retro UI Click por SignatureSoundsOrg (Freesound, CC0)',
  'Roulette Wheel Spin Loop por Joao_Janz (Freesound, CC0)',
  'SFX reward por MATUSTRM (Freesound, CC0)',
  'Whoosh Short por Mellau (Freesound, CC BY-NC 4.0)',
  'Berlin Town – Synthwave Track for Retrowave and Games por kjartan_abel (Freesound, CC BY 4.0)',
];

export default function AjustesScreen() {
  const colors = useThemeColors();
  const { themeId, setThemeId } = useThemeSettings();
  const { data: status } = useDatabaseData<ImageStatus>({ bundled: 0, uploaded: 0 }, getImageStatus, []);
  const { data: credits } = useDatabaseData<ImageCredit[]>([], listImageCredits, []);
  const [musicOn, setMusicOn] = useState(false);
  useLoopingMusic(musicOn);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.content}>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text style={[styles.title, { color: colors.text }]}>Tema</Text>
        {THEME_OPTIONS.map((option) => {
          const selected = option.id === themeId;
          return (
            <Pressable
              key={option.id}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => setThemeId(option.id)}
              style={[styles.option, { borderColor: selected ? colors.tint : colors.border }]}>
              <View style={styles.optionText}>
                <Text style={{ color: colors.text, fontSize: 15, fontWeight: '600' }}>{option.label}</Text>
                <Text style={{ color: colors.muted, fontSize: 13 }}>{option.description}</Text>
              </View>
              <View style={[styles.radio, { borderColor: colors.tint }]}>
                {selected && <View style={[styles.radioDot, { backgroundColor: colors.tint }]} />}
              </View>
            </Pressable>
          );
        })}
      </View>

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={styles.row}>
          <Text style={[styles.title, { color: colors.text }]}>Música</Text>
          <Switch value={musicOn} onValueChange={setMusicOn} trackColor={{ true: colors.tint }} />
        </View>
        <Text style={{ color: colors.muted, fontSize: 13 }}>
          Música de fundo em loop. Fica ligada só enquanto esta tela está aberta.
        </Text>
      </View>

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

        <Text style={[styles.subtitle, { color: colors.text }]}>Sons</Text>
        {SOUND_CREDITS.map((credit) => (
          <Text key={credit} style={{ color: colors.muted, fontSize: 13 }}>
            {credit}
          </Text>
        ))}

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
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  optionText: {
    flex: 1,
    gap: 2,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  subtitle: {
    fontSize: 15,
    fontWeight: '600',
    marginTop: 8,
  },
});
