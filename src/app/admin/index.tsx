import React, { useCallback, useEffect, useState } from 'react';
import {
  Pressable, RefreshControl, ScrollView,
  StyleSheet, Text, View,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { InventoryBarChart } from '@/components/inventory/InventoryBarChart';
import { useInventorySummary } from '@/hooks/use-inventory';
import { supabase } from '@/lib/supabase';
import { BorderRadius } from '@/constants/theme';

// Same palette as explore.tsx
const C = {
  bg:     '#fffec5',
  amber:  '#fdb352',
  deep:   '#e8830a',
  text:   '#2C2000',
  muted:  '#7A6A40',
  white:  '#ffffff',
  border: '#f0dc6e',
  card:   '#ffffff',
  sidebar:'#fffdf0',
  input:  '#fffff5',
  blue:   '#3B82F6',
  green:  '#059669',
  yellow: '#F59E0B',
  red:    '#EF4444',
  purple: '#7C3AED',
};

const ACCENT_LIST = [C.amber, C.blue, C.green, C.yellow, C.red, C.purple];

interface CategoryStat { category: string; units: number }

const QUICK_LINKS = [
  { label: 'Products',    route: '/admin/products'   },
  { label: 'Users',       route: '/admin/users'      },
  { label: 'Logs',        route: '/admin/logs'       },
  { label: 'Promotions',  route: '/admin/promotions' },
];

function StatCard({
  label, value, accentColor, subtitle,
}: { label: string; value: number | string; accentColor: string; subtitle?: string }) {
  return (
    <View style={[S.card, { borderTopColor: accentColor }]}>
      <Text style={[S.cardValue, { color: accentColor }]}>{value}</Text>
      <Text style={S.cardLabel}>{label}</Text>
      {subtitle ? <Text style={[S.cardSub, { color: accentColor }]}>{subtitle}</Text> : null}
    </View>
  );
}

export default function AdminDashboard() {
  const insets = useSafeAreaInsets();

  const [refreshing,    setRefreshing]    = useState(false);
  const [categoryStats, setCategoryStats] = useState<CategoryStat[]>([]);

  const { summary, refresh: refreshSummary }             = useInventorySummary();

  const fetchCategoryStats = useCallback(async () => {
    const { data } = await supabase
      .from('products')
      .select('category, product_variants ( inventory ( quantity ) )');
    if (!data) return;
    const map: Record<string, number> = {};
    for (const p of data as any[]) {
      const units = (p.product_variants ?? [])
        .flatMap((v: any) => v.inventory ?? [])
        .reduce((s: number, i: any) => s + i.quantity, 0);
      map[p.category] = (map[p.category] ?? 0) + units;
    }
    setCategoryStats(Object.entries(map).map(([category, units]) => ({ category, units })));
  }, []);

  useEffect(() => { fetchCategoryStats(); }, [fetchCategoryStats]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([refreshSummary(), fetchCategoryStats()]);
    setRefreshing(false);
  }, [refreshSummary, fetchCategoryStats]);

  return (
    <ScrollView
      style={S.scroll}
      contentContainerStyle={[S.main, { paddingBottom: insets.bottom + 40 }]}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.amber} />}
      showsVerticalScrollIndicator={false}
    >
      {/* Page header */}
      <View style={S.pageHeader}>
        <Text style={S.pageTitle}>Dashboard</Text>
      </View>



      {/* Stat cards */}
      <View style={S.statsGrid}>
        <StatCard label="Total SKUs"   value={summary.totalSkus}   accentColor={C.amber} />
        <StatCard label="Total Units"  value={summary.totalUnits}  accentColor={C.blue}  />
        <StatCard label="In Stock"     value={summary.inStock}     accentColor={C.green} />
        <StatCard label="Out of Stock" value={summary.outOfStock}  accentColor={C.red}
          subtitle={summary.outOfStock > 0 ? 'Restock required' : undefined} />
      </View>

      {/* Charts + alerts row */}
      <View style={S.lowerGrid}>
        {categoryStats.length > 0 && (
          <View style={[S.panel, S.panelLeft]}>
            <Text style={S.panelTitle}>Stock by Category</Text>
            <InventoryBarChart
              title=""
              data={categoryStats.map((s, i) => ({
                label: s.category,
                value: s.units,
                color: ACCENT_LIST[i % ACCENT_LIST.length],
              }))}
            />
          </View>
        )}

      </View>

      {/* Quick actions */}
      <View style={S.panel}>
        <Text style={S.panelTitle}>Quick Actions</Text>
        <View style={S.quickGrid}>
          {QUICK_LINKS.map(n => (
            <Pressable
              key={n.route}
              onPress={() => router.push(n.route as any)}
              style={({ pressed }) => [S.quickCard, { opacity: pressed ? 0.8 : 1 }]}
            >
              <Text style={S.quickLabel}>{n.label}</Text>
              <Text style={S.quickArrow}>{'→'}</Text>
            </Pressable>
          ))}
        </View>
      </View>


    </ScrollView>
  );
}

const S = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: C.bg },
  main:   { padding: 20, gap: 16 },

  pageHeader: { marginBottom: 4 },
  pageTitle:  { fontSize: 26, fontWeight: '900', color: C.text },

  alertBanner: {
    backgroundColor: '#FFF3CD',
    borderLeftWidth: 4, borderLeftColor: '#F59E0B',
    borderRadius: BorderRadius.md, padding: 12,
  },
  alertBannerTxt: { fontSize: 13, fontWeight: '600', color: '#856404' },

  statsGrid:  { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  lowerGrid:  { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  panelLeft:  { flex: 1.2, minWidth: 240 },
  panelRight: { flex: 1, minWidth: 200 },

  panel: {
    backgroundColor: C.card,
    borderRadius: BorderRadius.lg,
    borderWidth: 1, borderColor: C.border,
    padding: 16, gap: 12,
    shadowColor: '#c09000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07, shadowRadius: 8, elevation: 3,
  },
  panelTitleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  panelTitle:    { fontSize: 14, fontWeight: '800', color: C.text, letterSpacing: 0.3 },
  viewAll:       { fontSize: 12, fontWeight: '700', color: C.deep },
  emptyTxt:      { fontSize: 13, color: C.muted, fontStyle: 'italic' },

  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  quickCard: {
    flex: 1, minWidth: 130,
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: C.bg, borderRadius: BorderRadius.md,
    borderWidth: 1.5, borderColor: C.border,
    paddingHorizontal: 14, paddingVertical: 12,
  },
  quickLabel: { fontSize: 13, fontWeight: '700', color: C.text },
  quickArrow: { fontSize: 14, fontWeight: '700', color: C.deep },

  card: {
    flex: 1, minWidth: 130,
    backgroundColor: C.card, borderRadius: BorderRadius.lg,
    borderTopWidth: 3, borderWidth: 1, borderColor: C.border,
    padding: 16, gap: 4,
    shadowColor: '#c09000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08, shadowRadius: 8, elevation: 3,
  },
  cardValue: { fontSize: 26, fontWeight: '900' },
  cardLabel: { fontSize: 12, fontWeight: '600', color: C.muted },
  cardSub:   { fontSize: 11, fontWeight: '700', marginTop: 2 },
});
