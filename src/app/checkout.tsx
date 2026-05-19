import { Button } from '@/components/ui/Button';
import { BorderRadius, Colors, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useCheckout } from '@/hooks/use-checkout';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
    Alert, KeyboardAvoidingView, Platform, ScrollView,
    StyleSheet, Text, TextInput, useColorScheme, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function CheckoutScreen() {
  const { items, total, clearCart } = useCart();
  const { user } = useAuth();
  const { loading, placeOrder } = useCheckout();
  const scheme = useColorScheme() ?? 'light';
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const insets = useSafeAreaInsets();

  const [address, setAddress] = useState(user?.address ?? '');
  const [name, setName] = useState(user?.display_name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [success, setSuccess] = useState(false);
  const [orderId, setOrderId] = useState<string | null>(null);

  const shipping = total >= 100 ? 0 : 9.99;
  const grandTotal = total + shipping;

  const handlePlaceOrder = async () => {
    if (!user) return;
    if (!address.trim()) {
      Alert.alert('Error', 'Please enter your shipping address');
      return;
    }
    const fullAddress = `${name}\n${phone}\n${address}`;
    const result = await placeOrder(user.id, items, fullAddress);

    if (result.success) {
      setOrderId(result.orderId ?? null);
      setSuccess(true);
      clearCart();
    } else if (result.failedItems && result.failedItems.length > 0) {
      Alert.alert(
        'Stock Issue',
        `Some items are no longer available:\n\n${result.failedItems.join('\n')}\n\nPlease review your cart.`,
        [{ text: 'Go to Cart', onPress: () => router.replace('/cart') }]
      );
    } else {
      Alert.alert('Checkout Failed', result.error ?? 'Something went wrong. Please try again.');
    }
  };

  if (success) {
    return (
      <View style={[styles.root, styles.successScreen, { backgroundColor: colors.background, paddingTop: insets.top }]}>
        <Text style={[styles.successTitle, { color: colors.text }]}>Order Placed!</Text>
        <Text style={[styles.successSub, { color: colors.textSecondary }]}>
          Your order #{orderId?.slice(0, 8)} has been confirmed.
        </Text>
        <Text style={[styles.successNote, { color: colors.textSecondary }]}>
          Thank you for shopping with Tangerine! You'll receive a confirmation shortly.
        </Text>
        <Button
          title="Continue Shopping"
          onPress={() => router.replace('/')}
          style={{ marginTop: Spacing.four }}
          size="lg"
        />
      </View>
    );
  }

  const inputStyle = [styles.input, { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.text }];

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 100 }]}>
        {/* Header */}
        <View style={styles.pageHeader}>
          <Text onPress={() => router.back()} style={[styles.back, { color: colors.primary }]}>← Cart</Text>
          <Text style={[styles.pageTitle, { color: colors.text }]}>Checkout</Text>
        </View>

        {/* Order Summary */}
        <View style={[styles.card, { backgroundColor: colors.card, shadowColor: colors.shadow }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Order Summary</Text>
          {items.map((item) => (
            <View key={item.variantId} style={styles.orderRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.orderItemName, { color: colors.text }]} numberOfLines={1}>
                  {item.productName}
                </Text>
                <Text style={[styles.orderItemVariant, { color: colors.textSecondary }]}>
                  {item.variantName} × {item.quantity}
                </Text>
              </View>
              <Text style={[styles.orderItemPrice, { color: colors.text }]}>
                ${(item.unitPrice * item.quantity).toFixed(2)}
              </Text>
            </View>
          ))}
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <View style={styles.orderRow}>
            <Text style={{ color: colors.textSecondary }}>Shipping</Text>
            <Text style={{ color: shipping === 0 ? colors.success : colors.text, fontWeight: '600' }}>
              {shipping === 0 ? 'FREE' : `$${shipping.toFixed(2)}`}
            </Text>
          </View>
          <View style={styles.orderRow}>
            <Text style={[styles.totalLabel, { color: colors.text }]}>Total</Text>
            <Text style={[styles.totalValue, { color: colors.primary }]}>${grandTotal.toFixed(2)}</Text>
          </View>
        </View>

        {/* Shipping details */}
        <View style={[styles.card, { backgroundColor: colors.card, shadowColor: colors.shadow }]}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Shipping Details</Text>
          <View style={styles.fields}>
            <View>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Full Name</Text>
              <TextInput style={inputStyle} value={name} onChangeText={setName} placeholder="Your full name" placeholderTextColor={colors.textSecondary} />
            </View>
            <View>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Phone</Text>
              <TextInput style={inputStyle} value={phone} onChangeText={setPhone} placeholder="+1 234 567 8900" placeholderTextColor={colors.textSecondary} keyboardType="phone-pad" />
            </View>
            <View>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Shipping Address *</Text>
              <TextInput
                style={[inputStyle, { height: 80, textAlignVertical: 'top' }]}
                value={address}
                onChangeText={setAddress}
                placeholder="Street, City, State, ZIP"
                placeholderTextColor={colors.textSecondary}
                multiline
              />
            </View>
          </View>
        </View>

        {/* Stock warning */}
        <View style={[styles.notice, { backgroundColor: '#FFF8E1', borderColor: '#FFC107' }]}>
          <Text style={styles.noticeText}>⚡ Stock is verified at time of order. Items may sell out before checkout completes.</Text>
        </View>
      </ScrollView>

      {/* CTA */}
      <View style={[styles.bottomBar, { backgroundColor: colors.card, paddingBottom: insets.bottom + 8, borderTopColor: colors.border }]}>
        <Button
          title={`Place Order · $${grandTotal.toFixed(2)}`}
          onPress={handlePlaceOrder}
          loading={loading}
          fullWidth size="lg"
        />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { padding: Spacing.three, gap: Spacing.two },
  successScreen: { alignItems: 'center', justifyContent: 'center', padding: Spacing.four },
  successIcon: { fontSize: 72, marginBottom: Spacing.two },
  successTitle: { fontSize: 28, fontWeight: '900' },
  successSub: { fontSize: 16, marginTop: 8, textAlign: 'center' },
  successNote: { fontSize: 14, marginTop: 8, textAlign: 'center', lineHeight: 20 },
  pageHeader: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, marginBottom: Spacing.one },
  back: { fontSize: 15, fontWeight: '600' },
  pageTitle: { fontSize: 22, fontWeight: '800' },
  card: {
    borderRadius: BorderRadius.lg, padding: Spacing.three,
    shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.08, shadowRadius: 8, elevation: 3,
    gap: 8,
  },
  cardTitle: { fontSize: 16, fontWeight: '800', marginBottom: 4 },
  orderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  orderItemName: { fontSize: 14, fontWeight: '600' },
  orderItemVariant: { fontSize: 12 },
  orderItemPrice: { fontSize: 14, fontWeight: '700' },
  divider: { height: 1, marginVertical: 4 },
  totalLabel: { fontSize: 16, fontWeight: '800' },
  totalValue: { fontSize: 20, fontWeight: '900' },
  fields: { gap: Spacing.two },
  fieldLabel: { fontSize: 13, fontWeight: '600', marginBottom: 6 },
  input: { borderWidth: 1.5, borderRadius: BorderRadius.md, paddingHorizontal: Spacing.three, paddingVertical: 12, fontSize: 15 },
  notice: { borderRadius: BorderRadius.md, borderWidth: 1, padding: Spacing.two },
  noticeText: { fontSize: 12, color: '#856404', lineHeight: 18 },
  bottomBar: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    padding: Spacing.three, borderTopWidth: 1,
  },
});
