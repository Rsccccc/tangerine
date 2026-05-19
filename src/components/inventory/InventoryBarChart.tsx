import React from 'react';
import { StyleSheet, Text, useColorScheme, View } from 'react-native';
import { Colors, BorderRadius, Spacing } from '@/constants/theme';

interface BarData {
  label: string;
  value: number;
  color?: string;
}

interface InventoryBarChartProps {
  data: BarData[];
  title?: string;
  height?: number;
}

export function InventoryBarChart({ data, title, height = 160 }: InventoryBarChartProps) {
  const scheme = useColorScheme() ?? 'light';
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const max = Math.max(...data.map((d) => d.value), 1);

  return (
    <View style={styles.container}>
      {title ? <Text style={[styles.title, { color: colors.text }]}>{title}</Text> : null}
      <View style={[styles.chart, { height }]}>
        {data.map((d, i) => {
          const barHeight = Math.max((d.value / max) * (height - 40), 4);
          const barColor = d.color ?? colors.primary;
          return (
            <View key={i} style={styles.barCol}>
              <Text style={[styles.valueLabel, { color: colors.text }]}>{d.value}</Text>
              <View style={[styles.bar, { height: barHeight, backgroundColor: barColor }]} />
              <Text style={[styles.barLabel, { color: colors.textSecondary }]} numberOfLines={2}>{d.label}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingVertical: Spacing.two },
  title: { fontSize: 15, fontWeight: '700', marginBottom: Spacing.two },
  chart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    paddingHorizontal: Spacing.one,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
    paddingHorizontal: 4,
  },
  valueLabel: { fontSize: 11, fontWeight: '700' },
  bar: { width: '80%', borderRadius: BorderRadius.sm, maxWidth: 40 },
  barLabel: { fontSize: 10, textAlign: 'center', lineHeight: 13 },
});
