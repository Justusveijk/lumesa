import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import { Lamp } from '../components/Lamp';
import { H1, Screen } from '../components/ui';

/**
 * A breath between phases: the lamp and one line, for about a second.
 * The lamp is a little bigger each time, because it knows you a little better.
 */
export default function Pulse() {
  const { text, next, size } = useLocalSearchParams<{ text: string; next: string; size?: string }>();
  const step = Math.min(3, Math.max(1, Number(size) || 1)) as 1 | 2 | 3;
  useEffect(() => {
    const t = setTimeout(() => router.replace(next ?? '/scan'), 1500);
    return () => clearTimeout(t);
  }, [next]);
  return (
    <Screen spread={false} style={{ justifyContent: 'center', alignItems: 'center', gap: 40 }}>
      <Lamp size={[70, 110, 150][step - 1]} level={[1, 3, 5][step - 1] as 1 | 3 | 5} />
      <View style={{ maxWidth: 300 }}>
        <H1 center>{text}</H1>
      </View>
    </Screen>
  );
}

