import React from 'react';
import { StyleSheet, Text, useColorScheme, View } from 'react-native';
import { Colors, BorderRadius, Spacing } from '@/constants/theme';
import type { LowStockItem } from '@/hooks/use-inventory';

interface LowStockAlertProps {
  items: LowStockItem[];
}

export function LowStockAlert({ items }: LowStockAlertProps) {
  const scheme = useColorScheme() ?? 'light';
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];

  if (items.length === 0) return null;

  const outOfStock = items.filter((i) => i.status === 'out_of_stock');
  const lowStock = items.filter((i) => i.status === 'low_stock');

  return (
    <View>
      {outOfStock.length > 0 && (
        <View style={[styles.alertCard, { backgroundColor: '#FFF5F5', borderColor: '#FC8181' }]}>
          <View style={styles.alertHeader}>
            <Text style={styles.alertIcon}>🔴</Text>
            <Text style={[styles.alertTitle, { color: '#C53030' }]}>
              Out of Stock ({outOfStock.length})
            </Text>
          </View>
          {outOfStock.map((item) => (
            <View key={item.variantId} style={styles.alertRow}>
              <Text style={[styles.alertProduct, { color: '#742A2A' }]} numberOfLines={1}>
                {item.productName} · {item.variantName}
              </Text>
              <Text style={[styles.alertQty, { color: '#C53030' }]}>0 units</Text>
            </View>
          ))}
        </View>
      )}

      {lowStock.length > 0 && (
        <View style={[styles.alertCard, { backgroundColor: '#FFFAF0', borderColor: '#F6AD55' }]}>
          <View style={styles.alertHeader}>
            <Text style={styles.alertIcon}>🟡</Text>
            <Text style={[styles.alertTitle, { color: '#C05621' }]}>
              Low Stock ({lowStock.length})
            </Text>
          </View>
          {lowStock.map((item) => (
            <View key={item.variantId} style={styles.alertRow}>
              <Text style={[styles.alertProduct, { color: '#7B341E' }]} numberOfLines={1}>
                {item.productName} · {item.variantName}
              </Text>
              <Text style={[styles.alertQty, { color: '#C05621' }]}>{item.quantity} left</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  alertCard: {
    borderRadius: BorderRadius.lg,
    borderWidth: 1.5,
    padding: Spacing.three,
    marginBottom: Spacing.two,
  },
  alertHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: Spacing.two },
  alertIcon: { fontSize: 16 },
  alertTitle: { fontSize: 15, fontWeight: '700' },
  alertRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 4,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.06)',
  },
  alertProduct: { fontSize: 13, flex: 1 },
  alertQty: { fontSize: 13, fontWeight: '700' },
});
