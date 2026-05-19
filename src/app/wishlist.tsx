import React from 'react';
import {
  Pressable, ScrollView, StyleSheet, Text,
  useWindowDimensions, View,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useWishlist, WishlistItem } from '@/context/WishlistContext';
import { BorderRadius, Spacing } from '@/constants/theme';

const C = {
  bg:     '#fffec5',
  amber:  '#fdb352',
  deep:   '#e8830a',
  text:   '#1a1200',
  muted:  '#7A6A40',
  white:  '#ffffff',
  border: '#f0dc6e',
  card:   '#ffffff',
};

// ── Desktop grid card ─────────────────────────────────────────────────────────
function DesktopCard({ item, onRemove }: { item: WishlistItem; onRemove: () => void }) {
  return (
    <Pressable
      style={S.desktopCard}
      onPress={() => router.push({ pathname: `/product/${item.productId}` as any, params: { variantId: item.variantId } })}
    >
      <View style={S.desktopImgBox}>
        {item.imageUrl
          ? <Image source={{ uri: item.imageUrl }} style={S.desktopImg} contentFit="cover" />
          : <View style={[S.desktopImg, { backgroundColor: '#ecdfa0' }]} />}
      </View>
      <View style={S.desktopInfo}>
        <Text style={S.category} numberOfLines={1}>{item.category}</Text>
        <Text style={S.name} numberOfLines={2}>{item.productName}</Text>
        {item.variantName && item.variantName !== 'Default' && (
          <Text style={S.variant}>{item.variantName}</Text>
        )}
        <Text style={S.price}>&#8369;{item.basePrice.toLocaleString()}</Text>
      </View>
      <View style={S.desktopActions}>
        <Pressable
          style={S.viewBtn}
          onPress={() => router.push({ pathname: `/product/${item.productId}` as any, params: { variantId: item.variantId } })}
        >
          <Text style={S.viewBtnTxt}>View Product</Text>
        </Pressable>
        <Pressable style={S.removeBtn} onPress={onRemove}>
          <Text style={S.removeBtnTxt}>Remove</Text>
        </Pressable>
      </View>
    </Pressable>
  );
}

// ── Mobile row card ───────────────────────────────────────────────────────────
function MobileCard({ item, onRemove }: { item: WishlistItem; onRemove: () => void }) {
  return (
    <Pressable
      style={S.mobileCard}
      onPress={() => router.push({ pathname: `/product/${item.productId}` as any, params: { variantId: item.variantId } })}
    >
      {item.imageUrl
        ? <Image source={{ uri: item.imageUrl }} style={S.mobileImg} contentFit="cover" />
        : <View style={[S.mobileImg, { backgroundColor: '#ecdfa0' }]} />}
      <View style={S.mobileInfo}>
        <Text style={S.category} numberOfLines={1}>{item.category}</Text>
        <Text style={S.name} numberOfLines={2}>{item.productName}</Text>
        {item.variantName && item.variantName !== 'Default' && (
          <Text style={S.variant}>{item.variantName}</Text>
        )}
        <Text style={S.price}>&#8369;{item.basePrice.toLocaleString()}</Text>
      </View>
      <View style={S.mobileActions}>
        <Pressable
          style={S.viewBtn}
          onPress={() => router.push({ pathname: `/product/${item.productId}` as any, params: { variantId: item.variantId } })}
        >
          <Text style={S.viewBtnTxt}>View</Text>
        </Pressable>
        <Pressable style={S.removeBtn} onPress={onRemove}>
          <Text style={S.removeBtnTxt}>Remove</Text>
        </Pressable>
      </View>
    </Pressable>
  );
}

// ── Screen ────────────────────────────────────────────────────────────────────
export default function WishlistScreen() {
  const { items, removeItem } = useWishlist();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;

  return (
    <View style={S.root}>
      {/* Header */}
      <LinearGradient
        colors={[C.amber, C.deep]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={[S.header, { paddingTop: insets.top + 8 }]}
      >
        <Pressable onPress={() => router.replace('/profile')}>
          <Text style={S.backTxt}>← Back</Text>
        </Pressable>
        <Text style={S.headerTitle}>Wishlist</Text>
        <View style={{ width: 48 }} />
      </LinearGradient>

      {items.length === 0 ? (
        <View style={S.empty}>
          <Text style={S.emptyTitle}>Your wishlist is empty</Text>
          <Text style={S.emptySub}>Save products you love to find them later</Text>
          <Pressable style={S.shopBtn} onPress={() => router.replace('/')}>
            <Text style={S.shopBtnTxt}>Browse Products</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={[
            S.list,
            { paddingBottom: insets.bottom + 32 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <Text style={S.countLabel}>
            {items.length} saved item{items.length !== 1 ? 's' : ''}
          </Text>

          {isDesktop ? (
            <View style={S.gridDesktop}>
              {items.map((item) => (
                <DesktopCard
                  key={item.variantId}
                  item={item}
                  onRemove={() => removeItem(item.variantId)}
                />
              ))}
            </View>
          ) : (
            <View style={S.gridMobile}>
              {items.map((item) => (
                <MobileCard
                  key={item.variantId}
                  item={item}
                  onRemove={() => removeItem(item.variantId)}
                />
              ))}
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const S = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },

  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, paddingBottom: 14,
  },
  backTxt:     { fontSize: 15, fontWeight: '700', color: C.white },
  headerTitle: { fontSize: 16, fontWeight: '900', color: C.white, letterSpacing: 1.2 },

  empty: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    padding: Spacing.six, gap: 10,
  },
  emptyTitle: { fontSize: 20, fontWeight: '800', color: C.text, textAlign: 'center' },
  emptySub:   { fontSize: 14, color: C.muted, textAlign: 'center' },
  shopBtn: {
    marginTop: 16, backgroundColor: C.amber,
    borderRadius: BorderRadius.full, paddingHorizontal: 28, paddingVertical: 12,
  },
  shopBtnTxt: { color: C.white, fontWeight: '800', fontSize: 15 },

  list:      { padding: 20, gap: 16 },
  gridDesktop: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  gridMobile:  { gap: 12 },

  countLabel: {
    fontSize: 12, fontWeight: '700', color: C.muted,
    textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8,
  },

  // Shared text styles
  category: { fontSize: 11, fontWeight: '600', color: C.muted, textTransform: 'uppercase', letterSpacing: 0.5 },
  name:     { fontSize: 14, fontWeight: '800', color: C.text, lineHeight: 20 },
  variant:  { fontSize: 11, fontWeight: '700', color: C.deep },
  price:    { fontSize: 15, fontWeight: '900', color: C.deep },

  // Shared button styles
  viewBtn: {
    backgroundColor: C.deep, borderRadius: BorderRadius.md,
    paddingHorizontal: 14, paddingVertical: 9,
    alignItems: 'center',
  },
  viewBtnTxt:   { color: C.white, fontWeight: '800', fontSize: 12 },
  removeBtn:    { paddingVertical: 4, alignItems: 'center' },
  removeBtnTxt: { fontSize: 11, fontWeight: '700', color: C.muted, textDecorationLine: 'underline' },

  // ── Desktop card ─────────────────────────────────────────────────────────────
  desktopCard: {
    width: 210,
    backgroundColor: C.card,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: C.border,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 6,
    elevation: 3,
  },
  desktopImgBox: { width: '100%', height: 180, backgroundColor: '#ecdfa0' },
  desktopImg:    { width: '100%', height: '100%' },
  desktopInfo:   { padding: 12, gap: 4 },
  desktopActions: {
    paddingHorizontal: 12, paddingBottom: 12,
    paddingTop: 4, gap: 6,
  },

  // ── Mobile card ──────────────────────────────────────────────────────────────
  mobileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.card,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: C.border,
    padding: 12,
    gap: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  mobileImg: {
    width: 80, height: 80,
    borderRadius: BorderRadius.md,
    backgroundColor: '#ecdfa0',
  },
  mobileInfo:    { flex: 1, gap: 4 },
  mobileActions: { gap: 8, alignItems: 'center', minWidth: 68 },
});
