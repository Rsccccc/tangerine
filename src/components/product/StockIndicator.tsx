import React from 'react';
import { StyleSheet, Text, useColorScheme, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { Colors, BorderRadius, Spacing } from '@/constants/theme';

type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock' | 'pre_order';

interface StockIndicatorProps {
  quantity: number;
  status: StockStatus;
  threshold?: number;
  showRestock?: boolean;
  restockDate?: string | null;
}

export function StockIndicator({ quantity, status, threshold = 5, showRestock, restockDate }: StockIndicatorProps) {
  const scheme = useColorScheme() ?? 'light';
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const pulse = useSharedValue(1);

  React.useEffect(() => {
    if (status === 'low_stock') {
      pulse.value = withRepeat(withTiming(0.5, { duration: 800 }), -1, true);
    } else {
      pulse.value = 1;
    }
  }, [status]);

  const pulseStyle = useAnimatedStyle(() => ({ opacity: pulse.value }));

  if (status === 'out_of_stock') {
    return (
      <View>
        <View style={[styles.badge, { backgroundColor: '#FEE2E2' }]}>
          <Text style={[styles.badgeText, { color: '#DC2626' }]}>🚫 Out of Stock</Text>
        </View>
        {showRestock && restockDate && (
          <Text style={[styles.restock, { color: colors.textSecondary }]}>
            Estimated restock: {new Date(restockDate).toLocaleDateString()}
          </Text>
        )}
      </View>
    );
  }

  if (status === 'pre_order') {
    return (
      <View style={[styles.badge, { backgroundColor: '#DBEAFE' }]}>
        <Text style={[styles.badgeText, { color: '#1D4ED8' }]}>🔵 Pre-Order Available</Text>
      </View>
    );
  }

  if (status === 'low_stock') {
    return (
      <Animated.View style={[styles.badge, { backgroundColor: '#FEF3C7' }, pulseStyle]}>
        <Text style={[styles.badgeText, { color: '#D97706' }]}>⚡ Only {quantity} left!</Text>
      </Animated.View>
    );
  }

  return (
    <View style={[styles.badge, { backgroundColor: '#DCFCE7' }]}>
      <Text style={[styles.badgeText, { color: '#16A34A' }]}>In Stock ({quantity} available)</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: Spacing.two,
    paddingVertical: 5,
    borderRadius: BorderRadius.md,
    alignSelf: 'flex-start',
  },
  badgeText: { fontSize: 13, fontWeight: '700' },
  restock: { fontSize: 12, marginTop: 4, fontStyle: 'italic' },
});
