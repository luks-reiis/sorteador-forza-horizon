import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Chip } from '@/components/Chip';
import { useThemeColors } from '@/hooks/useThemeColors';

interface MakeSelectorProps {
  makes: string[];
  selected: string[];
  onChange: (selected: string[]) => void;
}

export function MakeSelector({ makes, selected, onChange }: MakeSelectorProps) {
  const colors = useThemeColors();
  const [open, setOpen] = useState(false);

  const summary = selected.length === 0 ? 'Todas' : selected.join(', ');

  const toggle = (make: string) => {
    const next = selected.includes(make) ? selected.filter((item) => item !== make) : [...selected, make];
    // Com todas marcadas, o filtro equivale a "Todas": fecha e volta ao estado vazio.
    if (next.length === makes.length) {
      onChange([]);
      setOpen(false);
      return;
    }
    onChange(next);
  };

  const clear = () => {
    onChange([]);
    setOpen(false);
  };

  return (
    <View>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="combobox"
        accessibilityLabel="Filtrar por marca"
        style={[styles.trigger, { borderColor: colors.border, backgroundColor: colors.surface }]}>
        <Text style={[styles.triggerText, { color: colors.text }]} numberOfLines={1}>
          {summary}
        </Text>
        <Text style={{ color: colors.muted }}>▾</Text>
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.overlay} onPress={() => setOpen(false)}>
          <Pressable style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.title, { color: colors.text }]}>Marcas</Text>
            <ScrollView>
              <View style={styles.wrap}>
                <Chip label="Todas" selected={selected.length === 0} onPress={clear} />
                {makes.map((make) => (
                  <Chip key={make} label={make} selected={selected.includes(make)} onPress={() => toggle(make)} />
                ))}
              </View>
            </ScrollView>
            <Pressable onPress={() => setOpen(false)} style={[styles.done, { backgroundColor: colors.tint }]}>
              <Text style={{ color: colors.onTint, fontWeight: '700' }}>Concluir</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  triggerText: {
    flex: 1,
    fontSize: 15,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 24,
  },
  sheet: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 16,
    maxHeight: '80%',
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 12,
  },
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 8,
  },
  done: {
    marginTop: 12,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
});
