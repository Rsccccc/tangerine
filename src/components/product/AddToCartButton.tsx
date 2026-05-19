import React from 'react';
import { Pressable, StyleSheet, Text, useColorScheme, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { Colors, BorderRadius, Spacing } from '@/constants/theme';

interface AddToCartButtonProps {
  status: 'in_stock' | 'low_stock' | 'out_of_stock' | 'pre_order';
  onPress: () => void;
  fullWidth?: boolean;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function AddToCartButton({ status, onPress, fullWidth = true }: AddToCartButtonProps) {
  const scheme = useColorScheme() ?? 'light';
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const scale = useSharedValue(1);

  const isDisabled = status === 'out_of_stock';

  const animStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const handlePress = () => {
    if (isDisabled) return;
    scale.value = withSpring(0.95, {}, () => { scale.value = withSpring(1); });
    onPress();
  };

  const config = {
    in_stock:    { label: 'Add to Cart',    bg: colors.primary, text: '#fff' },
    low_stock:   { label: 'Add to Cart',     bg: '#F59E0B', text: '#fff' },
    out_of_stock:{ label: 'Out of Stock',    bg: colors.backgroundElement, text: colors.textSecondary },
    pre_order:   { label: 'Pre-Order Now',   bg: '#3B82F6', text: '#fff' },
  };

  const { label, bg, text } = config[status];

  return (
    <AnimatedPressable
      style={[
        styles.btn,
        animStyle,
        {
          backgroundColor: bg,
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
          opacity: isDisabled ? 0.7 : 1,
        },
      ]}
      onPress={handlePress}
      disabled={isDisabled}>
      <Text style={[styles.label, { color: text }]}>{label}</Text>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    paddingVertical: 14,
    paddingHorizontal: Spacing.four,
    borderRadius: BorderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontSize: 16, fontWeight: '800', letterSpacing: 0.3 },
});
