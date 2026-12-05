import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { GAMES, type GameId } from '@/database/types';
import { useSelectedGame } from '@/context/GameContext';
import { useThemeColors } from '@/hooks/useThemeColors';

const ALL_LABEL = 'Todos os Horizons';

export function GameSelector() {
  const { gameId, setGameId } = useSelectedGame();
  const colors = useThemeColors();
  const [open, setOpen] = useState(false);

  const currentLabel = GAMES.find((game) => game.id === gameId)?.label ?? ALL_LABEL;

  const choose = (id: GameId | null) => {
    setGameId(id);
    setOpen(false);
  };

  return (
    <View style={styles.container}>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="combobox"
        accessibilityLabel="Filtrar por Horizon"
        style={[styles.trigger, { borderColor: colors.border, backgroundColor: colors.surface }]}>
        <Text style={[styles.triggerText, { color: colors.text }]} numberOfLines={1}>
          {currentLabel}
        </Text>
        <Text style={{ color: colors.muted }}>▾</Text>
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.overlay} onPress={() => setOpen(false)}>
          <Pressable style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <OptionRow label={ALL_LABEL} selected={gameId === null} onPress={() => choose(null)} />
            {GAMES.map((game) => (
              <OptionRow
                key={game.id}
                label={game.label}
                selected={gameId === game.id}
                onPress={() => choose(game.id)}
              />
            ))}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

interface OptionRowProps {
  label: string;
  selected: boolean;
  onPress: () => void;
}

function OptionRow({ label, selected, onPress }: OptionRowProps) {
  const colors = useThemeColors();

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="menuitem"
      accessibilityState={{ selected }}
      style={[styles.option, selected && { backgroundColor: colors.tint }]}>
      <Text style={{ color: selected ? colors.onTint : colors.text, fontWeight: selected ? '700' : '400' }}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  triggerText: {
    flex: 1,
    fontWeight: '600',
    marginRight: 8,
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    padding: 24,
  },
  sheet: {
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 8,
    overflow: 'hidden',
  },
  option: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
});
