import React from 'react';
import {
  Alert, FlatList, Pressable, StyleSheet,
  Text, useColorScheme, View,
} from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { Colors, BorderRadius, Spacing } from '@/constants/theme';
import { Button } from '@/components/ui/Button';
import { StockStepper } from '@/components/inventory/StockStepper';

export default function CartScreen() {
  const { items, removeItem, updateQuantity, total, clearCart } = useCart();
  const { user } = useAuth();
  const scheme = useColorScheme() ?? 'light';
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const insets = useSafeAreaInsets();

  const handleCheckout = () => {
    if (!user) {
      Alert.alert('Sign In Required', 'Please sign in to checkout', [
        { text: 'Sign In', onPress: () => router.push('/login') },
        { text: 'Cancel' },
      ]);
      return;
    }
    router.push('/checkout');
  };

  if (items.length === 0) {
    return (
      <View style={[styles.root, styles.centered, { backgroundColor: colors.background, paddingTop: insets.top }]}>
        <Text style={[styles.emptyTitle, { color: colors.text }]}>Your cart is empty</Text>
        <Text style={[styles.emptySub, { color: colors.textSecondary }]}>Start adding products to see them here</Text>
        <Button title="Shop Now" onPress={() => router.push('/')} style={{ marginTop: Spacing.three }} />
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 8, backgroundColor: colors.card, borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()}>
          <Text style={[styles.backText, { color: colors.primary }]}>← Back</Text>
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.text }]}>My Cart ({items.length})</Text>
        <Pressable onPress={() => Alert.alert('Clear Cart', 'Remove all items?', [
          { text: 'Clear', style: 'destructive', onPress: clearCart },
          { text: 'Cancel' },
        ])}>
          <Text style={[styles.clearText, { color: colors.danger }]}>Clear</Text>
        </Pressable>
      </View>

      <FlatList
        data={items}
        keyExtractor={(i) => i.variantId}
        contentContainerStyle={[styles.list, { paddingBottom: 160 + insets.bottom }]}
        renderItem={({ item }) => (
          <View style={[styles.cartItem, { backgroundColor: colors.card, shadowColor: colors.shadow }]}>
            <Image
              source={item.imageUrl ? { uri: item.imageUrl } : require('@/assets/images/react-logo.png')}
              style={styles.itemImage}
              contentFit="cover"
            />
            <View style={styles.itemInfo}>
              <Text style={[styles.itemName, { color: colors.text }]} numberOfLines={2}>{item.productName}</Text>
              <Text style={[styles.itemVariant, { color: colors.textSecondary }]}>{item.variantName}</Text>
              <Text style={[styles.itemPrice, { color: colors.primary }]}>${item.unitPrice.toFixed(2)}</Text>
              <View style={styles.itemActions}>
                <StockStepper
                  value={item.quantity}
                  onChange={(qty) => updateQuantity(item.variantId, qty)}
                  min={0}
                  max={item.maxStock}
                />
                <Text style={[styles.subtotal, { color: colors.text }]}>
                  ${(item.unitPrice * item.quantity).toFixed(2)}
                </Text>
              </View>
            </View>
            <Pressable onPress={() => removeItem(item.variantId)} style={styles.removeBtn}>
              <Text style={{ color: colors.danger, fontSize: 18 }}>×</Text>
            </Pressable>
          </View>
        )}
      />

      {/* Bottom summary */}
      <View style={[styles.summary, { backgroundColor: colors.card, paddingBottom: insets.bottom + 8, borderTopColor: colors.border }]}>
        <View style={styles.summaryRow}>
          <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Subtotal</Text>
          <Text style={[styles.summaryValue, { color: colors.text }]}>${total.toFixed(2)}</Text>
        </View>
        <View style={styles.summaryRow}>
          <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Shipping</Text>
          <Text style={[styles.summaryValue, { color: colors.success }]}>
            {total >= 100 ? 'FREE' : '$9.99'}
          </Text>
        </View>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <View style={styles.summaryRow}>
          <Text style={[styles.totalLabel, { color: colors.text }]}>Total</Text>
          <Text style={[styles.totalValue, { color: colors.primary }]}>
            ${(total + (total >= 100 ? 0 : 9.99)).toFixed(2)}
          </Text>
        </View>
        <Button title="Proceed to Checkout" onPress={handleCheckout} fullWidth size="lg" style={{ marginTop: Spacing.two }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  centered: { alignItems: 'center', justifyContent: 'center' },
  emptyIcon: { fontSize: 64, marginBottom: Spacing.two },
  emptyTitle: { fontSize: 20, fontWeight: '800' },
  emptySub: { fontSize: 14, marginTop: 6 },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: Spacing.three, paddingBottom: Spacing.two, borderBottomWidth: 1,
  },
  headerTitle: { fontSize: 17, fontWeight: '800' },
  backText: { fontSize: 15, fontWeight: '600' },
  clearText: { fontSize: 14, fontWeight: '600' },
  list: { padding: Spacing.three, gap: Spacing.two },
  cartItem: {
    flexDirection: 'row', borderRadius: BorderRadius.lg, overflow: 'hidden',
    shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8, elevation: 3,
  },
  itemImage: { width: 90, height: 100 },
  itemInfo: { flex: 1, padding: Spacing.two, gap: 4 },
  itemName: { fontSize: 14, fontWeight: '700', lineHeight: 18 },
  itemVariant: { fontSize: 12 },
  itemPrice: { fontSize: 15, fontWeight: '700' },
  itemActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  subtotal: { fontSize: 14, fontWeight: '800' },
  removeBtn: { padding: Spacing.two, justifyContent: 'flex-start' },
  summary: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    padding: Spacing.three, borderTopWidth: 1, gap: 8,
  },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  summaryLabel: { fontSize: 14 },
  summaryValue: { fontSize: 14, fontWeight: '600' },
  divider: { height: 1 },
  totalLabel: { fontSize: 17, fontWeight: '800' },
  totalValue: { fontSize: 22, fontWeight: '900' },
});
