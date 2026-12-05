import { View } from 'react-native';

import { Chip } from '@/components/Chip';
import type { Pool } from '@/database/carRepository';

const OPTIONS: { value: Pool; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'owned', label: 'Tenho' },
  { value: 'missing', label: 'Faltam' },
];

interface PoolSelectorProps {
  value: Pool;
  onChange: (pool: Pool) => void;
}

export function PoolSelector({ value, onChange }: PoolSelectorProps) {
  return (
    <View style={{ flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 4 }}>
      {OPTIONS.map((option) => (
        <Chip
          key={option.value}
          label={option.label}
          selected={value === option.value}
          onPress={() => onChange(option.value)}
        />
      ))}
    </View>
  );
}
