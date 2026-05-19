import { StyleSheet, Text, useColorScheme, View } from 'react-native';
import { Colors, BorderRadius, Spacing } from '@/constants/theme';
import type { InventoryLogRecord } from '@/hooks/use-inventory';

const CHANGE_TYPE_CONFIG: Record<string, { label: string; color: string; icon: string }> = {
  restock:          { label: 'Restock',        color: '#28A745', icon: '+' },
  order_deduction:  { label: 'Order',          color: '#DC3545', icon: '-' },
  admin_edit:       { label: 'Admin Edit',      color: '#007BFF', icon: 'Edit' },
  return:           { label: 'Return',          color: '#17A2B8', icon: 'Ret' },
  initial:          { label: 'Initial Stock',   color: '#6C757D', icon: 'Init' },
};

interface InventoryActivityFeedProps {
  logs: InventoryLogRecord[];
  maxItems?: number;
}

export function InventoryActivityFeed({ logs, maxItems = 20 }: InventoryActivityFeedProps) {
  const scheme = useColorScheme() ?? 'light';
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const displayed = logs.slice(0, maxItems);

  if (displayed.length === 0) {
    return (
      <View style={styles.empty}>
        <Text style={[styles.emptyText, { color: colors.textSecondary }]}>No activity yet</Text>
      </View>
    );
  }

  return (
    <View>
      {displayed.map((log) => {
        const cfg = CHANGE_TYPE_CONFIG[log.change_type] ?? { label: log.change_type, color: '#6C757D', icon: '•' };
        const sign = log.quantity_change > 0 ? '+' : '';
        const date = new Date(log.created_at).toLocaleString();
        const productName = log.product_variants?.products?.name ?? '—';
        const variantName = log.product_variants?.variant_name ?? '—';

        return (
          <View key={log.id} style={[styles.row, { borderLeftColor: cfg.color, backgroundColor: colors.card }]}>
            <Text style={styles.icon}>{cfg.icon}</Text>
            <View style={styles.info}>
              <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                {productName} · {variantName}
              </Text>
              <Text style={[styles.meta, { color: colors.textSecondary }]}>{cfg.label} · {date}</Text>
              {log.reason ? <Text style={[styles.reason, { color: colors.textSecondary }]}>{log.reason}</Text> : null}
            </View>
            <Text style={[styles.change, { color: log.quantity_change < 0 ? '#DC3545' : '#28A745' }]}>
              {sign}{log.quantity_change}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.two,
    marginBottom: Spacing.one,
    borderRadius: BorderRadius.md,
    borderLeftWidth: 4,
    gap: Spacing.two,
  },
  icon: { fontSize: 18 },
  info: { flex: 1 },
  name: { fontSize: 13, fontWeight: '600' },
  meta: { fontSize: 11, marginTop: 2 },
  reason: { fontSize: 11, marginTop: 1, fontStyle: 'italic' },
  change: { fontSize: 16, fontWeight: '800', minWidth: 40, textAlign: 'right' },
  empty: { alignItems: 'center', padding: Spacing.four },
  emptyText: { fontSize: 14 },
});
