import { BorderRadius, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator, FlatList, Pressable,
    RefreshControl, StyleSheet, Text, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const C = {
  bg:     '#fffec5',
  amber:  '#fdb352',
  deep:   '#e8830a',
  text:   '#1a1200',
  muted:  '#7A6A40',
  white:  '#ffffff',
  border: '#f0dc6e',
  card:   '#ffffff',
  green:  '#2E7D32',
  red:    '#C62828',
  teal:   '#00695C',
  blue:   '#1565C0',
};

const TRANSIT_MS = 5 * 60 * 1000; // 5 minutes

const STATUS: Record<string, { headline: string; color: string }> = {
  pending:    { headline: "IT'S PENDING!",    color: '#B45309' },
  confirmed:  { headline: "IT'S CONFIRMED!",  color: C.blue   },
  processing: { headline: "IT'S PROCESSING!", color: '#6D28D9' },
  shipped:    { headline: "IT'S IN TRANSIT!", color: C.teal   },
  delivered:  { headline: "IT'S DELIVERED!",  color: C.green  },
  cancelled:  { headline: "IT'S CANCELLED",   color: C.red    },
  refunded:   { headline: "IT'S REFUNDED",    color: '#555'   },
};

interface OrderItem {
  id: string;
  order_id: string;
  quantity: number;
  unit_price: number;
  product_variants: {
    variant_name: string;
    image_url: string | null;
    products: { name: string; image_url: string | null } | null;
  } | null;
}

interface Order {
  id: string;
  status: string;
  total_amount: number;
  created_at: string;
  shipping_address: string | null;
  order_items: OrderItem[];
}

function addBusinessDays(dateStr: string, days: number) {
  const d = new Date(dateStr);
  let added = 0;
  while (added < days) {
    d.setDate(d.getDate() + 1);
    const day = d.getDay();
    if (day !== 0 && day !== 6) added++;
  }
  return d.toLocaleDateString('en-PH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-PH', { day: '2-digit', month: 'short', year: 'numeric' });
}

// ── Order Card ────────────────────────────────────────────────────────────────
function OrderCard({ order, expanded, onToggle, onCancel }: {
  order: Order;
  expanded: boolean;
  onToggle: () => void;
  onCancel: () => void;
}) {
  const [confirming, setConfirming] = React.useState(false);
  const st = STATUS[order.status] ?? STATUS.pending;
  const isConfirmed = order.status === 'confirmed';
  const isActive    = isConfirmed || order.status === 'shipped';
  const thumbs      = order.order_items.slice(0, 4);

  return (
    <View style={S.card}>
      {/* Status */}
      <View style={S.statusSection}>
        <Text style={S.statusLabel}>ORDER STATUS:</Text>
        <Text style={[S.statusHeadline, { color: st.color }]}>{st.headline}</Text>
        {isActive && (
          <Text style={[S.estimatedDelivery, { color: st.color }]}>
            Estimated delivery {addBusinessDays(order.created_at, 5)}
          </Text>
        )}
      </View>

      {/* Thumbnails */}
      <View style={S.thumbsSection}>
        {thumbs.map((oi) => {
          const img = oi.product_variants?.image_url
            ?? oi.product_variants?.products?.image_url ?? null;
          return img
            ? <Image key={oi.id} source={{ uri: img }} style={S.thumb} contentFit="cover" />
            : <View key={oi.id} style={[S.thumb, { backgroundColor: '#ecdfa0' }]} />;
        })}
      </View>

      {/* Expanded items */}
      {expanded && (
        <View style={S.expandedSection}>
          {order.order_items.map((oi) => {
            const img = oi.product_variants?.image_url
              ?? oi.product_variants?.products?.image_url ?? null;
            const name    = oi.product_variants?.products?.name ?? 'Product';
            const variant = oi.product_variants?.variant_name ?? '';
            return (
              <View key={oi.id} style={S.expandItem}>
                {img
                  ? <Image source={{ uri: img }} style={S.expandImg} contentFit="cover" />
                  : <View style={[S.expandImg, { backgroundColor: '#ecdfa0' }]} />}
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={S.expandName} numberOfLines={1}>{name}</Text>
                  {variant && variant !== 'Default' && (
                    <Text style={S.expandVariant}>{variant}</Text>
                  )}
                  <Text style={S.expandQty}>
                    Qty: {oi.quantity} · ₱{oi.unit_price.toLocaleString()}
                  </Text>
                </View>
                <Text style={S.expandTotal}>
                  ₱{(oi.unit_price * oi.quantity).toLocaleString()}
                </Text>
              </View>
            );
          })}
        </View>
      )}

      <View style={S.divider} />

      {/* Footer */}
      <View style={S.footer}>
        <View style={S.footerMeta}>
          <Text style={S.metaRow}>
            <Text style={S.metaLabel}>ORDER NO.:  </Text>
            <Text style={S.metaValue}>{order.id.slice(0, 8).toUpperCase()}</Text>
          </Text>
          <Text style={S.metaRow}>
            <Text style={S.metaLabel}>ORDER DATE:  </Text>
            <Text style={S.metaValue}>{formatDate(order.created_at)}</Text>
          </Text>
          {order.shipping_address && (
            <>
              <Text style={S.metaRow}>
                <Text style={S.metaLabel}>SHIP TO:  </Text>
                <Text style={S.metaValue}>{order.shipping_address.split('\n')[0]}</Text>
              </Text>
              <Text style={S.metaRow}>
                <Text style={S.metaLabel}>PHONE:  </Text>
                <Text style={S.metaValue}>{order.shipping_address.split('\n')[1]}</Text>
              </Text>
              <Text style={S.metaRow}>
                <Text style={S.metaLabel}>ADDRESS:  </Text>
                <Text style={S.metaValue}>{order.shipping_address.split('\n')[2]}</Text>
              </Text>
            </>
          )}
          <Text style={S.metaRow}>
            <Text style={S.metaLabel}>TOTAL:  </Text>
            <Text style={[S.metaValue, { color: C.deep }]}>
              ₱{order.total_amount.toLocaleString()}
            </Text>
          </Text>
        </View>

        <View style={S.footerBtns}>
          <Pressable
            style={({ pressed }) => [S.actionBtn, pressed && { backgroundColor: '#fffde0' }]}
            onPress={onToggle}
          >
            <Text style={S.actionBtnTxt}>{expanded ? 'HIDE ITEMS' : 'VIEW ORDER'}</Text>
          </Pressable>

          {isConfirmed && !confirming && (
            <Pressable
              style={({ pressed }) => [S.actionBtn, S.cancelBtn, pressed && { backgroundColor: '#fff0f0' }]}
              onPress={() => setConfirming(true)}
            >
              <Text style={[S.actionBtnTxt, { color: C.red }]}>CANCEL ORDER</Text>
            </Pressable>
          )}

          {isConfirmed && confirming && (
            <View style={S.confirmRow}>
              <Text style={S.confirmTxt}>Cancel this order?</Text>
              <View style={S.confirmBtns}>
                <Pressable
                  style={[S.actionBtn, S.cancelBtn]}
                  onPress={() => { setConfirming(false); onCancel(); }}
                >
                  <Text style={[S.actionBtnTxt, { color: C.red }]}>YES</Text>
                </Pressable>
                <Pressable
                  style={S.actionBtn}
                  onPress={() => setConfirming(false)}
                >
                  <Text style={S.actionBtnTxt}>NO</Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

// ── Screen ────────────────────────────────────────────────────────────────────
export default function OrdersScreen() {
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const [orders, setOrders]     = useState<Order[]>([]);
  const [loading, setLoading]   = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);

  // Per-order timers: orderId → timeoutId
  const timers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const scheduleTransit = useCallback((orderId: string, createdAt: string) => {
    const remaining = TRANSIT_MS - (Date.now() - new Date(createdAt).getTime());
    if (remaining <= 0) return;

    const t = setTimeout(async () => {
      timers.current.delete(orderId);
      // Best-effort DB update
      try {
        await supabase
          .from('orders')
          .update({ status: 'shipped' })
          .eq('id', orderId);
      } catch (_) {}
      // Always update local state
      setOrders((prev) =>
        prev.map((o) =>
          o.id === orderId && o.status === 'confirmed'
            ? { ...o, status: 'shipped' }
            : o
        )
      );
    }, remaining);

    timers.current.set(orderId, t);
  }, []);

  const fetchOrders = useCallback(async () => {
    if (!user) { setLoading(false); return; }

    // Clear all existing timers
    timers.current.forEach(clearTimeout);
    timers.current.clear();

    const { data: raw, error } = await supabase
      .from('orders')
      .select('id, status, total_amount, created_at, shipping_address')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (error) console.error('[ORDERS]', error.message);
    if (!raw) { setLoading(false); setRefreshing(false); return; }

    // Immediately upgrade overdue confirmed orders
    for (const o of raw) {
      if (o.status === 'confirmed' &&
          Date.now() - new Date(o.created_at).getTime() >= TRANSIT_MS) {
        o.status = 'shipped';
        try {
          await supabase.from('orders').update({ status: 'shipped' }).eq('id', o.id);
        } catch (_) {}
      }
    }

    // Fetch items
    const ids = raw.map((o) => o.id);
    const { data: items, error: itemsErr } = await supabase
      .from('order_items')
      .select(`
        id, order_id, quantity, unit_price,
        product_variants (
          variant_name, image_url,
          products ( name, image_url )
        )
      `)
      .in('order_id', ids);

    if (itemsErr) console.error('[ORDERS items]', itemsErr.message);

    const merged: Order[] = raw.map((o) => ({
      ...o,
      order_items: (items ?? []).filter((i) => i.order_id === o.id) as OrderItem[],
    }));

    setOrders(merged);
    setLoading(false);
    setRefreshing(false);

    // Schedule timers for still-confirmed orders
    for (const o of merged) {
      if (o.status === 'confirmed') scheduleTransit(o.id, o.created_at);
    }
  }, [user, scheduleTransit]);

  useEffect(() => {
    fetchOrders();
    return () => { timers.current.forEach(clearTimeout); };
  }, [fetchOrders]);

  // ── Cancel: optimistic first, Supabase second ─────────────────────────────
  const handleCancel = useCallback(async (orderId: string) => {
    // 1. Cancel the auto-upgrade timer immediately
    const t = timers.current.get(orderId);
    if (t) { clearTimeout(t); timers.current.delete(orderId); }

    // 2. Optimistic UI update — show cancelled right away
    setOrders((prev) =>
      prev.map((o) => o.id === orderId ? { ...o, status: 'cancelled' } : o)
    );

    // 3. Persist to Supabase (try RPC, then direct)
    const { error: rpcErr } = await supabase
      .rpc('fn_cancel_order', { p_order_id: orderId });

    if (rpcErr) {
      console.warn('[CANCEL] RPC failed, trying direct update:', rpcErr.message);
      try {
        await supabase.from('orders').update({ status: 'cancelled' }).eq('id', orderId);
      } catch (_) {}
    }
  }, []);

  if (!user) {
    return (
      <View style={[S.root, S.center]}>
        <Text style={S.emptyTitle}>Sign in to view your orders</Text>
        <Pressable style={S.shopBtn} onPress={() => router.push('/login')}>
          <Text style={S.shopBtnTxt}>Sign In</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={S.root}>
      <LinearGradient
        colors={[C.amber, C.deep]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={[S.header, { paddingTop: insets.top + 8 }]}
      >
        <Pressable onPress={() => router.replace('/profile')}>
          <Text style={S.backTxt}>← Back</Text>
        </Pressable>
        <Text style={S.headerTitle}>My Orders</Text>
        <View style={{ width: 48 }} />
      </LinearGradient>

      {loading ? (
        <View style={S.center}>
          <ActivityIndicator size="large" color={C.amber} />
        </View>
      ) : orders.length === 0 ? (
        <View style={S.center}>
          <Text style={S.emptyTitle}>No orders yet</Text>
          <Text style={S.emptySub}>When you place an order, it will appear here</Text>
          <Pressable style={S.shopBtn} onPress={() => router.replace('/')}>
            <Text style={S.shopBtnTxt}>Start Shopping</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(o) => o.id}
          extraData={expanded}
          contentContainerStyle={S.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => { setRefreshing(true); fetchOrders(); }}
              tintColor={C.amber}
            />
          }
          ListHeaderComponent={
            <Text style={S.displayCount}>
              Displaying {orders.length} order{orders.length !== 1 ? 's' : ''}
            </Text>
          }
          renderItem={({ item }) => (
            <OrderCard
              order={item}
              expanded={expanded === item.id}
              onToggle={() => setExpanded((p) => p === item.id ? null : item.id)}
              onCancel={() => handleCancel(item.id)}
            />
          )}
        />
      )}
    </View>
  );
}

const S = StyleSheet.create({
  root:   { flex: 1, backgroundColor: C.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.four },

  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, paddingBottom: 14,
  },
  backTxt:     { fontSize: 15, fontWeight: '700', color: C.white },
  headerTitle: { fontSize: 16, fontWeight: '900', color: C.white, letterSpacing: 1.2 },

  list:         { padding: 16, gap: 12 },
  displayCount: { fontSize: 12, color: C.muted, marginBottom: 4, fontWeight: '600' },

  card: {
    backgroundColor: C.card,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: C.border,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },

  statusSection:     { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10, gap: 2 },
  statusLabel:       { fontSize: 11, fontWeight: '700', color: C.muted, letterSpacing: 0.5 },
  statusHeadline:    { fontSize: 17, fontWeight: '900', letterSpacing: 0.3 },
  estimatedDelivery: { fontSize: 12, fontWeight: '600', marginTop: 2 },

  thumbsSection: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingBottom: 14 },
  thumb: {
    width: 70, height: 70, borderRadius: BorderRadius.sm,
    backgroundColor: '#ecdfa0', borderWidth: 1, borderColor: C.border,
  },

  expandedSection: { paddingHorizontal: 16, paddingBottom: 12, gap: 10 },
  expandItem:   { flexDirection: 'row', alignItems: 'center', gap: 12 },
  expandImg:    { width: 48, height: 48, borderRadius: BorderRadius.sm, backgroundColor: '#ecdfa0' },
  expandName:   { fontSize: 13, fontWeight: '700', color: C.text },
  expandVariant:{ fontSize: 11, color: C.muted },
  expandQty:    { fontSize: 12, color: C.muted },
  expandTotal:  { fontSize: 13, fontWeight: '800', color: C.text },

  divider: { height: 1, backgroundColor: C.border },

  footer: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12, gap: 12,
  },
  footerMeta: { flex: 1, gap: 3 },
  metaRow:    { fontSize: 12 },
  metaLabel:  { color: C.muted, fontWeight: '600' },
  metaValue:  { color: C.text, fontWeight: '700' },

  footerBtns: { gap: 8, minWidth: 120 },
  actionBtn: {
    borderWidth: 1.5, borderColor: C.text, borderRadius: BorderRadius.sm,
    paddingHorizontal: 14, paddingVertical: 9, alignItems: 'center',
  },
  cancelBtn:    { borderColor: C.red },
  actionBtnTxt: { fontSize: 11, fontWeight: '800', color: C.text, letterSpacing: 0.5 },

  confirmRow:  { gap: 6 },
  confirmTxt:  { fontSize: 11, color: C.muted, fontWeight: '600', textAlign: 'center' },
  confirmBtns: { flexDirection: 'row', gap: 6 },

  emptyTitle: { fontSize: 20, fontWeight: '800', color: C.text, textAlign: 'center', marginBottom: 6 },
  emptySub:   { fontSize: 14, color: C.muted, textAlign: 'center', marginBottom: 16 },
  shopBtn: {
    backgroundColor: C.amber, borderRadius: BorderRadius.full,
    paddingHorizontal: 28, paddingVertical: 12, marginTop: 8,
  },
  shopBtnTxt: { color: C.white, fontWeight: '800', fontSize: 15 },
});
