import React from 'react';
import { StyleSheet, Text, useColorScheme, View } from 'react-native';
import { Colors, BorderRadius, Spacing } from '@/constants/theme';

interface InventorySummaryCardProps {
  label: string;
  value: number | string;
  icon: string;
  color: string;
  subtitle?: string;
}

export function InventorySummaryCard({ label, value, icon, color, subtitle }: InventorySummaryCardProps) {
  const scheme = useColorScheme() ?? 'light';
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];

  return (
    <View style={[styles.card, { backgroundColor: colors.card, shadowColor: colors.shadow, borderLeftColor: color }]}>
      <View style={[styles.iconWrap, { backgroundColor: color + '20' }]}>
        <Text style={[styles.icon, { color }]}>{icon}</Text>
      </View>
      <View style={styles.content}>
        <Text style={[styles.value, { color: colors.text }]}>{value}</Text>
        <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>
        {subtitle && <Text style={[styles.subtitle, { color }]}>{subtitle}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    minWidth: 140,
    borderRadius: BorderRadius.lg,
    padding: Spacing.three,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
    borderLeftWidth: 4,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: { fontSize: 22 },
  content: { flex: 1 },
  value: { fontSize: 22, fontWeight: '800', lineHeight: 26 },
  label: { fontSize: 12, fontWeight: '500', marginTop: 2 },
  subtitle: { fontSize: 11, fontWeight: '600', marginTop: 3 },
});
