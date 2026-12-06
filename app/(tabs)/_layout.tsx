import { Tabs } from 'expo-router';
import { ChartColumn, Dices, Settings, ShoppingCart, Warehouse } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GameProvider } from '@/context/GameContext';
import { useThemeColors } from '@/hooks/useThemeColors';

const TAB_BAR_BASE_HEIGHT = 49;
const EXTRA_EDGE_SPACING = 16;

export default function TabLayout() {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const bottomSpacing = insets.bottom + EXTRA_EDGE_SPACING;

  return (
    <GameProvider>
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: colors.tint,
          tabBarInactiveTintColor: colors.tabIconDefault,
          tabBarStyle: {
            backgroundColor: colors.surface,
            height: TAB_BAR_BASE_HEIGHT + bottomSpacing,
            paddingBottom: bottomSpacing,
          },
          headerStatusBarHeight: insets.top + EXTRA_EDGE_SPACING,
          headerStyle: { backgroundColor: colors.surface },
          headerTitleStyle: { color: colors.text },
        }}>
        <Tabs.Screen
          name="index"
          options={{
            title: 'Sorteio',
            tabBarIcon: ({ color, size }) => <Dices color={color} size={size} />,
          }}
        />
        <Tabs.Screen
          name="garagem"
          options={{
            title: 'Garagem',
            tabBarIcon: ({ color, size }) => <Warehouse color={color} size={size} />,
          }}
        />
        <Tabs.Screen
          name="compras"
          options={{
            title: 'Compras',
            tabBarIcon: ({ color, size }) => <ShoppingCart color={color} size={size} />,
          }}
        />
        <Tabs.Screen
          name="progresso"
          options={{
            title: 'Progresso',
            tabBarIcon: ({ color, size }) => <ChartColumn color={color} size={size} />,
          }}
        />
        <Tabs.Screen
          name="ajustes"
          options={{
            title: 'Ajustes',
            tabBarIcon: ({ color, size }) => <Settings color={color} size={size} />,
          }}
        />
      </Tabs>
    </GameProvider>
  );
}
