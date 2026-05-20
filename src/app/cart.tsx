import { StockStepper } from '@/components/inventory/StockStepper';
import { BorderRadius } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useCheckout } from '@/hooks/use-checkout';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
    Alert, KeyboardAvoidingView, Platform, Pressable,
    ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// ── Brand palette ─────────────────────────────────────────────────────────────
const C = {
  bg: '#fffec5',
  amber: '#fdb352',
  deep: '#e8830a',
  text: '#1a1200',
  muted: '#7A6A40',
  white: '#ffffff',
  border: '#f0dc6e',
  card: '#ffffff',
  danger: '#DC2626',
  green: '#059669',
  inputBg: '#fffff5',
};

export default function CartScreen() {
  const { items, removeItem, updateQuantity, total, clearCart } = useCart();
  const { user } = useAuth();
  const { loading, placeOrder } = useCheckout();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;

  const [name, setName] = useState(user?.display_name ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [address, setAddress] = useState(user?.address ?? '');
  const [promo, setPromo] = useState('');
  const [promoApplied, setPromoApplied] = useState(false);
  const [promoError, setPromoError] = useState('');
  const [success, setSuccess] = useState(false);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState('');
  const [showPaymentDropdown, setShowPaymentDropdown] = useState(false);

  const VALID_CODES: Record<string, number> = {
    ilovetangerine: 30,
  };

  const discountPct = promoApplied ? (VALID_CODES[promo.trim().toLowerCase()] ?? 0) : 0;
  const discountAmt = Math.round(total * discountPct / 100);
  const discounted = total - discountAmt;
  const shipping = discounted >= 100 ? 0 : 9.99;
  const grandTotal = discounted + shipping;

  const handleApplyPromo = () => {
    const code = promo.trim().toLowerCase();
    if (VALID_CODES[code] !== undefined) {
      setPromoApplied(true);
      setPromoError('');
    } else {
      setPromoApplied(false);
      setPromoError('Invalid promo code.');
    }
  };

  const handlePlaceOrder = async () => {
    if (!user) {
      Alert.alert('Sign In Required', 'Please sign in to place your order.', [
        { text: 'Sign In', onPress: () => router.push('/login') },
        { text: 'Cancel' },
      ]);
      return;
    }
    if (!paymentMethod) {
      Alert.alert('Payment Method Required', 'Please select a payment method.');
      return;
    }
    if (!address.trim()) {
      Alert.alert('Missing Address', 'Please enter your shipping address.');
      return;
    }
    const fullAddress = `${name}\n${phone}\n${address}`;
    const result = await placeOrder(user.id, items, fullAddress);
    if (result.success) {
      router.push('/orders');
      clearCart();
    } else if (result.failedItems?.length) {
      Alert.alert(
        'Stock Issue',
        `Some items are no longer available:\n\n${result.failedItems.join('\n')}\n\nPlease review your cart.`,
        [{ text: 'OK' }],
      );
    } else {
      Alert.alert('Order Failed', result.error ?? 'Something went wrong. Please try again.');
    }
  };

  // ── Success screen ───────────────────────────────────────────────────────────
  if (success) {
    return (
      <View style={[S.root, S.centered]}>
        <Text style={S.successTitle}>Order Placed!</Text>
        <Text style={S.successSub}>Your order #{orderId?.slice(0, 8)} has been confirmed.</Text>
        <Text style={S.successNote}>Thank you for shopping with Tangerine!</Text>
        <Pressable style={S.shopBtn} onPress={() => router.replace('/')}>
          <Text style={S.shopBtnTxt}>Continue Shopping</Text>
        </Pressable>
      </View>
    );
  }

  // ── Empty cart ───────────────────────────────────────────────────────────────
  if (items.length === 0) {
    return (
      <View style={[S.root, S.centered]}>
        <Text style={S.emptyTitle}>Your cart is empty</Text>
        <Text style={S.emptySub}>Start adding products to see them here</Text>
        <Pressable style={S.shopBtn} onPress={() => router.push('/')}>
          <Text style={S.shopBtnTxt}>Shop Now</Text>
        </Pressable>
      </View>
    );
  }

  // ── Summary panel (shared) ──────────────────────────────────────────────────
  const SummaryPanel = (
    <View style={S.summaryPanel}>
      <Text style={S.summaryHeading}>SUMMARY</Text>

      {/* Promo code */}
      <Text style={S.fieldLabel}>Do you have a promo code?</Text>
      <View style={S.promoRow}>
        <TextInput
          style={[S.promoInput, promoApplied && { borderColor: C.green }]}
          value={promo}
          onChangeText={(t) => { setPromo(t); setPromoApplied(false); setPromoError(''); }}
          placeholder="Enter code"
          placeholderTextColor={C.muted}
          autoCapitalize="none"
          editable={!promoApplied}
        />
        <Pressable style={[S.promoBtn, promoApplied && { backgroundColor: C.green }]} onPress={handleApplyPromo} disabled={promoApplied}>
          <Text style={S.promoBtnTxt}>{promoApplied ? '✓' : 'APPLY'}</Text>
        </Pressable>
      </View>
      {promoApplied && (
        <Text style={S.promoSuccess}>{discountPct}% discount applied!</Text>
      )}
      {promoError.length > 0 && (
        <Text style={S.promoErrorTxt}>{promoError}</Text>
      )}

      <View style={S.summaryDivider} />

      {/* Payment Method */}
      <Text style={S.fieldLabel}>Payment Method *</Text>
      <Pressable 
        style={S.dropdownButton} 
        onPress={() => setShowPaymentDropdown(!showPaymentDropdown)}
      >
        <Text style={[S.dropdownText, !paymentMethod && { color: C.muted }]}>
          {paymentMethod || 'Select payment method'}
        </Text>
        <Text style={S.dropdownArrow}>{showPaymentDropdown ? '▲' : '▼'}</Text>
      </Pressable>
      
      {showPaymentDropdown && (
        <ScrollView style={S.dropdownList} nestedScrollEnabled>
          {[
            { label: 'GCash', value: 'GCash' },
            { label: 'Maya', value: 'Maya' },
            { label: 'ShopeePay', value: 'ShopeePay' },
            { label: 'Cash on Delivery (COD)', value: 'COD' },
            { label: 'InstaPay', value: 'InstaPay' },
            { label: 'PESONet', value: 'PESONet' },
            { label: 'Credit/Debit Card', value: 'Card' },
            { label: 'BillEase (BNPL)', value: 'BillEase' },
            { label: 'Home Credit (BNPL)', value: 'HomeCredit' },
          ].map((option) => (
            <Pressable
              key={option.value}
              style={[
                S.dropdownItem,
                paymentMethod === option.value && S.dropdownItemSelected
              ]}
              onPress={() => {
                setPaymentMethod(option.value);
                setShowPaymentDropdown(false);
              }}
            >
              <Text style={[
                S.dropdownItemText,
                paymentMethod === option.value && S.dropdownItemTextSelected
              ]}>
                {option.label}
              </Text>
              {paymentMethod === option.value && (
                <Text style={S.checkmark}>✓</Text>
              )}
            </Pressable>
          ))}
        </ScrollView>
      )}

      <View style={S.summaryDivider} />

      {/* Shipping details */}
      <Text style={S.fieldLabel}>Full Name</Text>
      <TextInput style={S.input} value={name} onChangeText={setName} placeholder="Your name" placeholderTextColor={C.muted} />

      <Text style={S.fieldLabel}>Phone</Text>
      <TextInput style={S.input} value={phone} onChangeText={setPhone} placeholder="+63 912 345 6789" placeholderTextColor={C.muted} keyboardType="phone-pad" />

      <Text style={S.fieldLabel}>Shipping Address *</Text>
      <TextInput
        style={[S.input, { height: 72, textAlignVertical: 'top' }]}
        value={address}
        onChangeText={setAddress}
        placeholder="Street, City, Province, ZIP"
        placeholderTextColor={C.muted}
        multiline
      />

      <View style={S.summaryDivider} />

      {/* Totals */}
      <View style={S.summaryRow}>
        <Text style={S.summaryLabel}>SUBTOTAL</Text>
        <Text style={S.summaryValue}>₱{total.toLocaleString()}</Text>
      </View>
      {promoApplied && (
        <View style={S.summaryRow}>
          <Text style={[S.summaryLabel, { color: C.green }]}>DISCOUNT ({discountPct}% OFF)</Text>
          <Text style={[S.summaryValue, { color: C.green }]}>−₱{discountAmt.toLocaleString()}</Text>
        </View>
      )}
      <View style={S.summaryRow}>
        <Text style={S.summaryLabel}>Shipping</Text>
        <Text style={[S.summaryValue, { color: shipping === 0 ? C.green : C.text }]}>
          {shipping === 0 ? 'FREE' : `₱${shipping.toFixed(2)}`}
        </Text>
      </View>

      <View style={S.summaryDivider} />

      <View style={S.summaryRow}>
        <Text style={S.estimatedLabel}>ESTIMATED TOTAL</Text>
        <Text style={S.estimatedValue}>₱{grandTotal.toLocaleString()}</Text>
      </View>

      {/* Checkout button */}
      <Pressable style={[S.checkoutBtn, loading && { opacity: 0.7 }]} onPress={handlePlaceOrder} disabled={loading}>
        <Text style={S.checkoutTxt}>{loading ? 'PLACING ORDER…' : 'PLACE ORDER'}</Text>
      </Pressable>

      <Text style={S.helpTxt}>Need help? Call us at 1-800-123-4567</Text>
    </View>
  );

  // ── Items list ───────────────────────────────────────────────────────────────
  const ItemsList = (
    <View style={S.itemsPanel}>
      {/* Table header */}
      <View style={S.tableHeader}>
        <Text style={[S.colHead, { flex: 1 }]}>PRODUCT</Text>
        <Text style={[S.colHead, S.colPrice]}>PRICE</Text>
        <Text style={[S.colHead, S.colTotal]}>TOTAL</Text>
      </View>
      <View style={S.tableDivider} />

      {items.map((item) => {
        const lineTotal = item.unitPrice * item.quantity;
        return (
          <View key={item.variantId}>
            <View style={S.tableRow}>
              {/* Image */}
              <Image
                source={item.imageUrl ? { uri: item.imageUrl } : require('@/assets/images/react-logo.png')}
                style={S.itemImg}
                contentFit="cover"
              />
              {/* Info */}
              <View style={S.itemInfo}>
                <Text style={S.itemName}>{item.productName}</Text>
                <Text style={S.itemMeta}>VARIANT: {item.variantName}</Text>
                <Text style={S.itemMeta}>QTY: {item.quantity}</Text>
                <View style={S.itemActions}>
                  <StockStepper
                    value={item.quantity}
                    onChange={(qty) => updateQuantity(item.variantId, qty)}
                    min={0}
                    max={item.maxStock}
                  />
                </View>
                <View style={S.removeRow}>
                  <Pressable onPress={() => removeItem(item.variantId)}>
                    <Text style={S.removeLink}>REMOVE</Text>
                  </Pressable>
                  <Text style={S.removeSep}>|</Text>
                  <Pressable onPress={() => router.push(`/product/${item.productId}`)}>
                    <Text style={S.editLink}>EDIT</Text>
                  </Pressable>
                </View>
              </View>
              {/* Price */}
              <Text style={[S.colPrice, S.priceCell]}>₱{item.unitPrice.toLocaleString()}</Text>
              {/* Total */}
              <Text style={[S.colTotal, S.totalCell]}>₱{lineTotal.toLocaleString()}</Text>
            </View>
            <View style={S.rowDivider} />
          </View>
        );
      })}
    </View>
  );

  // ── Layout ───────────────────────────────────────────────────────────────────
  return (
    <KeyboardAvoidingView style={S.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {/* Header */}
      <LinearGradient
        colors={[C.amber, C.deep]}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
        style={[S.header, { paddingTop: insets.top + 8 }]}
      >
        <Pressable onPress={() => router.replace('/')}>
          <Text style={S.backTxt}>← Back</Text>
        </Pressable>
        <Text style={S.headerTitle}>My Cart</Text>
        <Pressable onPress={() => { clearCart(); router.replace('/') }}>
          <Text style={S.clearTxt}>Clear</Text>
        </Pressable>
      </LinearGradient>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[
          S.body,
          isDesktop ? S.bodyDesktop : S.bodyMobile,
          { paddingBottom: insets.bottom + 32 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {isDesktop ? (
          <>
            <View style={S.leftCol}>{ItemsList}</View>
            <View style={S.rightCol}>{SummaryPanel}</View>
          </>
        ) : (
          <>
            {ItemsList}
            {SummaryPanel}
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────
const S = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  centered: { alignItems: 'center', justifyContent: 'center' },

  // Empty / success
  emptyIcon: { fontSize: 64, marginBottom: 12 },
  emptyTitle: { fontSize: 20, fontWeight: '800', color: C.text },
  emptySub: { fontSize: 14, marginTop: 6, color: C.muted },
  successIcon: { fontSize: 72, marginBottom: 16 },
  successTitle: { fontSize: 28, fontWeight: '900', color: C.text },
  successSub: { fontSize: 16, marginTop: 8, textAlign: 'center', color: C.muted },
  successNote: { fontSize: 14, marginTop: 6, textAlign: 'center', color: C.muted },
  shopBtn: {
    marginTop: 24, backgroundColor: C.amber,
    borderRadius: BorderRadius.full, paddingHorizontal: 28, paddingVertical: 12,
  },
  shopBtnTxt: { color: C.white, fontWeight: '800', fontSize: 15 },

  // Header
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, paddingBottom: 14,
  },
  backTxt: { fontSize: 15, fontWeight: '700', color: C.white },
  headerTitle: { fontSize: 16, fontWeight: '900', color: C.white, letterSpacing: 1.2 },
  clearTxt: { fontSize: 13, fontWeight: '700', color: 'rgba(255,255,255,0.85)' },

  // Body layout
  body: { padding: 20, gap: 20 },
  bodyDesktop: { flexDirection: 'row', alignItems: 'flex-start' },
  bodyMobile: { flexDirection: 'column' },
  leftCol: { flex: 1.5, marginRight: 20 },
  rightCol: { width: 320 },

  // ── Items panel ──────────────────────────────────────────────────────────────
  itemsPanel: {
    backgroundColor: C.white,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: C.border,
    overflow: 'hidden',
    padding: 16,
  },
  tableHeader: { flexDirection: 'row', alignItems: 'center', paddingBottom: 8 },
  colHead: { fontSize: 11, fontWeight: '800', color: C.muted, letterSpacing: 1 },
  colPrice: { width: 100, textAlign: 'right' },
  colTotal: { width: 100, textAlign: 'right' },
  tableDivider: { height: 1, backgroundColor: C.border, marginBottom: 8 },

  tableRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 16,
  },
  rowDivider: { height: 1, backgroundColor: C.border },

  itemImg: { width: 80, height: 80, borderRadius: BorderRadius.md, backgroundColor: '#ecdfa0' },
  itemInfo: { flex: 1, paddingHorizontal: 14, gap: 3 },
  itemName: { fontSize: 13, fontWeight: '800', color: C.text, textTransform: 'uppercase', letterSpacing: 0.3 },
  itemMeta: { fontSize: 11, color: C.muted, fontWeight: '600' },
  itemActions: { marginTop: 6 },
  removeRow: { flexDirection: 'row', gap: 12, marginTop: 8 },
  removeLink: { fontSize: 11, fontWeight: '800', color: C.muted, textDecorationLine: 'underline', letterSpacing: 0.5 },
  removeSep: { fontSize: 11, color: C.border, fontWeight: '700' },
  editLink: { fontSize: 11, fontWeight: '800', color: C.deep, textDecorationLine: 'underline', letterSpacing: 0.5 },

  priceCell: { fontSize: 13, fontWeight: '700', color: C.muted, textAlign: 'right', paddingTop: 4 },
  totalCell: { fontSize: 13, fontWeight: '900', color: C.text, textAlign: 'right', paddingTop: 4 },

  // ── Summary panel ─────────────────────────────────────────────────────────────
  summaryPanel: {
    backgroundColor: C.white,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: C.border,
    padding: 20,
    gap: 10,
  },
  summaryHeading: {
    fontSize: 13, fontWeight: '900', color: C.text,
    letterSpacing: 1.5, marginBottom: 6,
  },
  promoRow: { flexDirection: 'row', gap: 8, marginBottom: 4 },
  promoInput: {
    flex: 1, height: 38, borderWidth: 1.5, borderColor: C.border,
    backgroundColor: C.inputBg, paddingHorizontal: 10,
    fontSize: 13, color: C.text, borderRadius: 4,
  },
  promoBtn: {
    backgroundColor: C.deep, borderRadius: 4,
    paddingHorizontal: 14, justifyContent: 'center',
  },
  promoBtnTxt: { color: C.white, fontWeight: '800', fontSize: 12, letterSpacing: 0.5 },
  promoSuccess: { fontSize: 12, fontWeight: '700', color: C.green, marginTop: -2 },
  promoErrorTxt: { fontSize: 12, fontWeight: '700', color: C.danger, marginTop: -2 },

  summaryDivider: { height: 1, backgroundColor: C.border, marginVertical: 4 },

  fieldLabel: { fontSize: 12, fontWeight: '700', color: C.muted, marginBottom: 2, letterSpacing: 0.3 },
  input: {
    borderWidth: 1.5, borderColor: C.border, borderRadius: 4,
    backgroundColor: C.inputBg, paddingHorizontal: 10, paddingVertical: 8,
    fontSize: 13, color: C.text, marginBottom: 4,
  },

  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  summaryLabel: { fontSize: 12, fontWeight: '800', color: C.muted, letterSpacing: 0.8 },
  summaryValue: { fontSize: 14, fontWeight: '700', color: C.text },
  estimatedLabel: { fontSize: 13, fontWeight: '900', color: C.text, letterSpacing: 0.8 },
  estimatedValue: { fontSize: 16, fontWeight: '900', color: C.deep },

  checkoutBtn: {
    backgroundColor: C.deep,
    borderRadius: 4,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
    shadowColor: C.deep,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4,
  },
  checkoutTxt: { color: C.white, fontWeight: '900', fontSize: 14, letterSpacing: 1.5 },
  helpTxt: { fontSize: 11, color: C.muted, textAlign: 'center', marginTop: 4 },

  // Payment dropdown
  dropdownButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: C.border,
    borderRadius: 4,
    backgroundColor: C.inputBg,
    paddingHorizontal: 10,
    paddingVertical: 10,
    marginBottom: 4,
  },
  dropdownText: {
    fontSize: 13,
    color: C.text,
    fontWeight: '600',
  },
  dropdownArrow: {
    fontSize: 10,
    color: C.muted,
    fontWeight: '700',
  },
  dropdownList: {
    borderWidth: 1.5,
    borderColor: C.border,
    borderRadius: 4,
    backgroundColor: C.white,
    marginTop: -4,
    marginBottom: 4,
    maxHeight: 200,
  },
  dropdownItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  dropdownItemSelected: {
    backgroundColor: '#fff8e1',
  },
  dropdownItemText: {
    fontSize: 13,
    color: C.text,
    fontWeight: '600',
  },
  dropdownItemTextSelected: {
    color: C.deep,
    fontWeight: '800',
  },
  checkmark: {
    fontSize: 14,
    color: C.deep,
    fontWeight: '900',
  },
});
