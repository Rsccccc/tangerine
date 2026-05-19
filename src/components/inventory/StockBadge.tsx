import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Colors, BorderRadius, Spacing } from '@/constants/theme';
import { useColorScheme } from 'react-native';

type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock' | 'pre_order';

interface StockBadgeProps {
  status: StockStatus;
  quantity?: number;
  size?: 'sm' | 'md';
}

const STATUS_CONFIG: Record<StockStatus, { label: string; bg: string; text: string; dot: string }> = {
  in_stock:    { label: 'In Stock',     bg: '#D4EDDA', text: '#155724', dot: '#28A745' },
  low_stock:   { label: 'Low Stock',    bg: '#FFF3CD', text: '#856404', dot: '#FFC107' },
  out_of_stock:{ label: 'Out of Stock', bg: '#F8D7DA', text: '#721C24', dot: '#DC3545' },
  pre_order:   { label: 'Pre-Order',    bg: '#D1ECF1', text: '#0C5460', dot: '#17A2B8' },
};

export function StockBadge({ status, quantity, size = 'md' }: StockBadgeProps) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.out_of_stock;
  const isSmall = size === 'sm';

  return (
    <View style={[styles.badge, { backgroundColor: cfg.bg, paddingHorizontal: isSmall ? 6 : 10, paddingVertical: isSmall ? 2 : 4 }]}>
      <View style={[styles.dot, { backgroundColor: cfg.dot, width: isSmall ? 5 : 7, height: isSmall ? 5 : 7 }]} />
      <Text style={[styles.label, { color: cfg.text, fontSize: isSmall ? 11 : 12 }]}>
        {cfg.label}{quantity !== undefined && status !== 'out_of_stock' ? ` (${quantity})` : ''}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: BorderRadius.full,
    gap: 4,
    alignSelf: 'flex-start',
  },
  dot: {
    borderRadius: BorderRadius.full,
  },
  label: {
    fontWeight: '600',
    letterSpacing: 0.2,
  },
});
