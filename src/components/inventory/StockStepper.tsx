import React from 'react';
import { Pressable, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { Colors, BorderRadius, Spacing } from '@/constants/theme';

interface StockStepperProps {
  value: number;
  onChange: (val: number) => void;
  min?: number;
  max?: number;
  disabled?: boolean;
}

export function StockStepper({ value, onChange, min = 0, max = 9999, disabled = false }: StockStepperProps) {
  const scheme = useColorScheme() ?? 'light';
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];

  const decrement = () => { if (value > min) onChange(value - 1); };
  const increment = () => { if (value < max) onChange(value + 1); };

  return (
    <View style={[styles.container, { backgroundColor: colors.backgroundElement, opacity: disabled ? 0.5 : 1 }]}>
      <Pressable
        onPress={decrement}
        disabled={disabled || value <= min}
        style={({ pressed }) => [styles.btn, { backgroundColor: pressed ? colors.backgroundSelected : 'transparent' }]}>
        <Text style={[styles.btnText, { color: value <= min ? colors.textSecondary : colors.primary }]}>−</Text>
      </Pressable>
      <Text style={[styles.value, { color: colors.text }]}>{value}</Text>
      <Pressable
        onPress={increment}
        disabled={disabled || value >= max}
        style={({ pressed }) => [styles.btn, { backgroundColor: pressed ? colors.backgroundSelected : 'transparent' }]}>
        <Text style={[styles.btnText, { color: value >= max ? colors.textSecondary : colors.primary }]}>+</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: BorderRadius.md,
    overflow: 'hidden',
  },
  btn: {
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: { fontSize: 16, fontWeight: '700', lineHeight: 20 },
  value: { minWidth: 28, textAlign: 'center', fontSize: 13, fontWeight: '700' },
});
