import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, Pressable,
  ScrollView, StyleSheet, Text, View, useWindowDimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '@/lib/supabase';
import { useCart } from '@/context/CartContext';
import { useWishlist } from '@/context/WishlistContext';
import { useAuth } from '@/context/AuthContext';
import { BorderRadius, Spacing } from '@/constants/theme';

// ── Brand palette ─────────────────────────────────────────────────────────────
const C = {
  bg: '#fffec5', amber: '#fdb352', deep: '#e8830a',
  text: '#1a1200', muted: '#7A6A40', white: '#ffffff',
  border: '#f0dc6e', card: '#ffffff',
  danger: '#DC2626', green: '#059669',
};

// ── Types ─────────────────────────────────────────────────────────────────────
interface Variant {
  id: string;
  variant_name: string;
  price_override?: number | null;
  discount_percent?: number | null;
  image_url?: string | null;
  inventory?: { quantity: number; status: string }[];
}

interface ProductDetail {
  id: string;
  name: string;
  description?: string | null;
  category: string;
  base_price: number;
  discount_percent?: number | null;
  image_url?: string | null;
  product_variants: Variant[];
}

// ── Screen ────────────────────────────────────────────────────────────────────
export default function ProductDetailScreen() {
  const { id, variantId } = useLocalSearchParams<{ id: string; variantId?: string }>();
  const { user }         = useAuth();
  const { addItem, items } = useCart();
  const { isWishlisted, toggleItem } = useWishlist();
  const insets           = useSafeAreaInsets();
  const { width }        = useWindowDimensions();
  const isDesktop        = width >= 768;
  const cardWidth        = width - 300;
  const hPad             = isDesktop ? Math.max(0, (width - cardWidth) / 2) : 0;


  const [product, setProduct]               = useState<ProductDetail | null>(null);
  const [selectedVariant, setSelectedVariant] = useState<Variant | null>(null);
  const [heroImg, setHeroImg]               = useState<string | null>(null);
  const [qty, setQty]                       = useState(1);
  const [loading, setLoading]               = useState(true);
  const [addedFeedback, setAddedFeedback]   = useState(false);

  const fetchProduct = useCallback(async () => {
    // 1. Fetch product + variants (no nested inventory — do that separately)
    const { data, error } = await supabase
      .from('products')
      .select(`
        id, name, description, category, base_price, image_url, discount_percent,
        product_variants (
          id, variant_name, price_override, discount_percent, image_url
        )
      `)
      .eq('id', id)
      .single();

    if (error) console.error('[PRODUCT] fetch error:', error.message);

    if (data) {
      const p = data as Omit<ProductDetail, 'product_variants'> & {
        product_variants: Omit<Variant, 'inventory'>[];
      };

      // 2. Fetch inventory separately for all variants
      const variantIds = p.product_variants.map(v => v.id);
      const { data: invRows, error: invErr } = await supabase
        .from('inventory')
        .select('variant_id, quantity, status')
        .in('variant_id', variantIds);

      if (invErr) console.error('[PRODUCT] inventory fetch error:', invErr.message);
      console.log('[PRODUCT] inventory rows:', invRows);

      // 3. Merge inventory into variants
      const variantsWithInv: Variant[] = p.product_variants.map(v => ({
        ...v,
        inventory: invRows
          ? invRows.filter(i => i.variant_id === v.id)
          : [],
      }));

      const full: ProductDetail = { ...(p as any), product_variants: variantsWithInv };
      console.log('[PRODUCT] variants with inv:',
        variantsWithInv.map(v => `${v.variant_name}(qty:${v.inventory?.[0]?.quantity ?? 'none'})`)
      );

      setProduct(full);

      // 4. Pre-select the variant from the card, or first in-stock, or first
      const target =
        (variantId ? variantsWithInv.find(v => v.id === variantId) : null)
        ?? variantsWithInv.find(v => (v.inventory?.[0]?.quantity ?? 0) > 0)
        ?? variantsWithInv[0]
        ?? null;
      setSelectedVariant(target);
      setHeroImg(target?.image_url ?? (p as any).image_url ?? null);
    }
    setLoading(false);
  }, [id]);

  useEffect(() => { fetchProduct(); }, [fetchProduct]);

  if (loading) {
    return (
      <View style={S.center}>
        <ActivityIndicator size="large" color={C.amber} />
      </View>
    );
  }

  if (!product) {
    return (
      <View style={S.center}>
        <Text style={{ color: C.muted, fontSize: 16 }}>Product not found</Text>
        <Pressable onPress={() => router.replace('/')} style={S.goHome}>
          <Text style={S.goHomeTxt}>Go Home</Text>
        </Pressable>
      </View>
    );
  }

  // Derived values — use quantity as source of truth, not status string
  const inv          = selectedVariant?.inventory?.[0];
  const maxStock     = inv?.quantity ?? 0;
  const isOOS        = maxStock === 0;   // quantity 0 = out of stock
  const price        = selectedVariant?.price_override ?? product.base_price;
  const disc         = selectedVariant?.discount_percent ?? product.discount_percent ?? 0;
  const discPrice    = disc > 0 ? Math.round(price * (1 - disc / 100)) : null;
  const origPrice    = discPrice ? price : null;
  const cartItem     = items.find(i => i.variantId === selectedVariant?.id);

  // Build gallery from variants (each thumbnail → a variant)
  // If a variant has no image, fall back to product image
  const gallery = product.product_variants.map(v => ({
    variant: v,
    img: v.image_url ?? product.image_url,
  }));
  // If product has its own image and it's not already the first variant's image, prepend it
  // (only relevant if product image differs from first variant)

  const handleAddToCart = () => {
    if (!user) { router.push('/login'); return; }
    if (!selectedVariant || isOOS) return;
    addItem({
      variantId:   selectedVariant.id,
      productId:   product.id,
      productName: product.name,
      variantName: selectedVariant.variant_name,
      unitPrice:   price,
      imageUrl:    selectedVariant.image_url ?? product.image_url,
      maxStock,
    });
    // Add multiple times if qty > 1
    for (let i = 1; i < qty; i++) {
      addItem({
        variantId:   selectedVariant.id,
        productId:   product.id,
        productName: product.name,
        variantName: selectedVariant.variant_name,
        unitPrice:   price,
        imageUrl:    selectedVariant.image_url ?? product.image_url,
        maxStock,
      });
    }
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 2000);
  };

  // ── Info panel (shared between desktop and mobile layouts) ─────────────────
  const InfoPanel = (
    <View style={S.infoPanel}>

      {/* Category */}
      <Text style={S.catLabel}>{product.category}</Text>

      {/* Name + selected variant name */}
      <Text style={S.productName}>{product.name}</Text>
      <View style={S.variantNameRow}>
        {selectedVariant && selectedVariant.variant_name !== 'Default' && (
          <>
            <Text style={S.variantNameLabel}>Variant: </Text>
            <Text style={S.variantNameVal}>{selectedVariant.variant_name}</Text>
          </>
        )}
      </View>

      {/* Description */}
      {product.description ? (
        <Text style={S.description}>{product.description}</Text>
      ) : null}

      {/* Price row */}
      <View style={S.priceRow}>
        <Text style={S.price}>₱{(discPrice ?? price).toLocaleString()}</Text>
        {disc > 0 && (
          <View style={S.discBadge}>
            <Text style={S.discTxt}>{disc}% OFF</Text>
          </View>
        )}
      </View>
      <Text style={S.origPrice}>
        {origPrice ? `₱${origPrice.toLocaleString()}` : ' '}
      </Text>

      {/* Stock status */}
      <View style={S.stockRow}>
        <View style={[S.stockDot, { backgroundColor: isOOS ? C.danger : C.green }]} />
        <Text style={[S.stockTxt, { color: isOOS ? C.danger : C.green }]}>
          {isOOS ? 'Out of Stock' : `In Stock (${maxStock} available)`}
        </Text>
        {cartItem && (
          <Text style={S.inCartNote}> · {cartItem.quantity} in cart</Text>
        )}
      </View>

      {/* Variants — always show chips, hide only pure-Default products */}
      {product.product_variants.length > 0 &&
       !(product.product_variants.length === 1 && product.product_variants[0].variant_name === 'Default') && (
        <View style={S.varSection}>
          <Text style={S.varLabel}>Variants</Text>
          <View style={S.varRow}>
            {product.product_variants.map(v => {
              const vInv     = v.inventory?.[0];
              const vQty     = vInv?.quantity ?? 0;
              const vOOS     = vQty === 0;
              const selected = selectedVariant?.id === v.id;
              return (
                <Pressable key={v.id}
                  onPress={() => {
                    setSelectedVariant(v);
                    if (v.image_url) setHeroImg(v.image_url);
                    setQty(1);
                  }}
                  style={[
                    S.varChip,
                    selected && S.varChipOn,
                    vOOS && { opacity: 0.45 },
                  ]}>
                  <Text style={[S.varChipTxt, selected && S.varChipTxtOn]}>
                    {v.variant_name}
                  </Text>
                  <Text style={[S.varChipStock, vOOS && { color: C.danger }]}>
                    {vOOS ? 'Out of stock' : `${vQty} left`}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

      {/* Quantity + Add to Cart */}
      {!isOOS && (
        <View style={S.actionRow}>
          {/* Quantity stepper */}
          <View style={S.stepper}>
            <Pressable style={S.stepBtn}
              onPress={() => setQty(q => Math.max(1, q - 1))}>
              <Text style={S.stepTxt}>−</Text>
            </Pressable>
            <Text style={S.stepNum}>{qty}</Text>
            <Pressable style={S.stepBtn}
              onPress={() => setQty(q => Math.min(maxStock, q + 1))}>
              <Text style={S.stepTxt}>+</Text>
            </Pressable>
          </View>

          {/* Add to cart */}
          <Pressable style={[S.cartBtn, addedFeedback && { backgroundColor: C.green }]}
            onPress={handleAddToCart}>
            <Text style={S.cartBtnTxt}>
              {addedFeedback ? 'Added!' : 'Add to Cart'}
            </Text>
          </Pressable>
        </View>
      )}

      {isOOS && (
        <View style={S.oosBox}>
          <Text style={S.oosTxt}>This item is currently out of stock.</Text>
        </View>
      )}

      {/* Wishlist toggle */}
      <Pressable
        style={[S.wishlistBtn, isWishlisted(selectedVariant?.id ?? product.id) && S.wishlistBtnOn]}
        onPress={() => {
          if (!user) { router.push('/login'); return; }
          if (!selectedVariant) return;
          toggleItem({
            variantId:   selectedVariant.id,
            variantName: selectedVariant.variant_name,
            productId:   product.id,
            productName: product.name,
            category:    product.category,
            basePrice:   product.base_price,
            imageUrl:    heroImg ?? product.image_url,
          });
        }}
      >
        <Text style={[S.wishlistBtnTxt, isWishlisted(selectedVariant?.id ?? product.id) && S.wishlistBtnTxtOn]}>
          {isWishlisted(selectedVariant?.id ?? product.id) ? '♥  Saved to Wishlist' : '♡  Save to Wishlist'}
        </Text>
      </Pressable>
    </View>
  );

  return (
    <ScrollView
      style={S.root}
      contentContainerStyle={[S.scroll, {
        paddingTop: insets.top + 16,
        paddingBottom: insets.bottom + 40,
        paddingHorizontal: hPad,
      }]}>

      {isDesktop ? (
        <View style={{ width: '100%', gap: 16 }}>
          <Pressable onPress={() => router.replace('/')} style={S.backBtn}>
            <Text style={S.backTxt}>← Back</Text>
          </Pressable>
          <View style={S.card}>
            <View style={S.imgCol}>
              <View style={S.heroBox}>
                <Image
                  source={heroImg ? { uri: heroImg } : require('@/assets/images/react-logo.png')}
                  style={S.heroImg}
                  contentFit="cover"
                />
              </View>
              {gallery.length >= 1 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false}
                  contentContainerStyle={S.thumbStrip}>
                  {gallery.map(({ variant: v, img }, i) => {
                    const isActive = selectedVariant?.id === v.id;
                    return (
                      <Pressable key={v.id ?? i}
                        onPress={() => { setSelectedVariant(v); if (img) setHeroImg(img); setQty(1); }}
                        style={[S.thumb, isActive && S.thumbActive]}>
                        {img
                          ? <Image source={{ uri: img }} style={S.thumbImg} contentFit="cover" />
                          : <View style={[S.thumbImg, { backgroundColor: '#ecdfa0' }]} />}
                        <Text style={[S.thumbLabel, isActive && S.thumbLabelOn]} numberOfLines={1}>
                          {v.variant_name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              )}
            </View>
            <View style={S.infoCol}>
              {InfoPanel}
            </View>
          </View>
        </View>
      ) : (
        <View style={S.mobileWrap}>
          <Pressable onPress={() => router.replace('/')} style={S.backBtn}>
            <Text style={S.backTxt}>← Back</Text>
          </Pressable>
          <View style={[S.heroBox, { width: width - 32, height: width - 32, alignSelf: 'center' }]}>
            <Image
              source={heroImg ? { uri: heroImg } : require('@/assets/images/react-logo.png')}
              style={S.heroImg}
              contentFit="cover"
            />
          </View>
          {gallery.length >= 1 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}
              contentContainerStyle={S.thumbStrip}>
              {gallery.map(({ variant: v, img }, i) => {
                const isActive = selectedVariant?.id === v.id;
                return (
                  <Pressable key={v.id ?? i}
                    onPress={() => { setSelectedVariant(v); if (img) setHeroImg(img); setQty(1); }}
                    style={[S.thumb, isActive && S.thumbActive]}>
                    {img
                      ? <Image source={{ uri: img }} style={S.thumbImg} contentFit="cover" />
                      : <View style={[S.thumbImg, { backgroundColor: '#ecdfa0' }]} />}
                    <Text style={[S.thumbLabel, isActive && S.thumbLabelOn]} numberOfLines={1}>
                      {v.variant_name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}
          {InfoPanel}
        </View>
      )}
    </ScrollView>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────
const S = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  scroll: { flexGrow: 1, justifyContent: 'center' },

  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg },
  goHome: { marginTop: 16, backgroundColor: C.amber, borderRadius: BorderRadius.full, paddingHorizontal: 24, paddingVertical: 10 },
  goHomeTxt: { color: C.white, fontWeight: '700' },

  // Centered outer wrapper for desktop
  centerWrap: {
    width: '100%',
    maxWidth: 920,
    marginHorizontal: 'auto' as any,
    gap: 16,
    paddingHorizontal: 24,
  },
  // Back link row (desktop only, above the card)
  backBtn: { alignSelf: 'flex-start' },
  backTxt: { fontSize: 14, fontWeight: '700', color: C.deep },

  // ── Desktop: centered card ──────────────────────────────────────────────────
  card: {
    flexDirection: 'row',
    width: '100%',
    backgroundColor: '#ffffff',
    borderRadius: 20,
    overflow: 'hidden',
    shadowColor: '#c09000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
    elevation: 8,
    borderWidth: 1,
    borderColor: '#f0dc6e',
  },
  imgCol: {
    flex: 0.85,
    padding: 24,
    gap: 16,
    backgroundColor: '#fffde8',
    borderRightWidth: 1,
    borderRightColor: '#f0dc6e',
  },
  infoCol: {
    flex: 1.2,
    padding: 32,
    justifyContent: 'center',
  },

  // ── Mobile layout ───────────────────────────────────────────────────────────
  mobileWrap: { width: '100%', padding: 16, gap: 16 },

  // Hero image — fixed square, smaller
  heroBox: {
    width: 520,
    height: 520,
    alignSelf: 'center',
    borderRadius: BorderRadius.xl,
    overflow: 'hidden',
    backgroundColor: '#ecdfa0',
    borderWidth: 1.5,
    borderColor: C.border,
  },
  heroImg: { width: '100%', height: '100%' },

  // Thumbnail strip
  thumbStrip: { gap: 10, paddingVertical: 4 },
  thumb: {
    width: 96, alignItems: 'center', gap: 6,
    borderWidth: 2, borderColor: 'transparent',
    borderRadius: BorderRadius.md, padding: 3,
  },
  thumbActive: { borderColor: C.deep },
  thumbImg: { width: 84, height: 84, borderRadius: BorderRadius.sm },
  thumbLabel: { fontSize: 11, color: C.muted, fontWeight: '600', textAlign: 'center' },
  thumbLabelOn: { color: C.deep, fontWeight: '800' },

  // ── Info panel ──────────────────────────────────────────────────────────────
  infoPanel: { gap: 16 },

  catLabel: {
    fontSize: 13, fontWeight: '800', color: C.deep,
    textTransform: 'uppercase', letterSpacing: 1.5,
    minHeight: 20,
  },
  productName: { fontSize: 34, fontWeight: '900', color: C.text, lineHeight: 42 },

  variantNameRow: { flexDirection: 'row', alignItems: 'center', minHeight: 28 },
  variantNameLabel: { fontSize: 15, color: C.muted, fontWeight: '600' },
  variantNameVal: { fontSize: 15, color: C.deep, fontWeight: '800' },

  description: { fontSize: 15, color: C.muted, lineHeight: 24, minHeight: 48 },
  varPriceNote: { fontSize: 12, color: C.muted, fontStyle: 'italic' },

  // Price — fixed heights prevent layout shift on variant change
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54 },
  price: { fontSize: 38, fontWeight: '900', color: C.text },
  discBadge: {
    backgroundColor: C.amber, borderRadius: BorderRadius.full,
    paddingHorizontal: 14, paddingVertical: 5,
  },
  discTxt: { color: C.white, fontWeight: '800', fontSize: 14 },
  origPrice: { fontSize: 15, color: C.muted, textDecorationLine: 'line-through', minHeight: 22 },

  // Stock — fixed height prevents OOS/InStock swap from shifting layout
  stockRow: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 28 },
  stockDot: { width: 9, height: 9, borderRadius: 5 },
  stockTxt: { fontSize: 14, fontWeight: '600' },
  inCartNote: { fontSize: 14, color: C.muted },

  // Variant chips
  varSection: { gap: 10 },
  varLabel: { fontSize: 12, fontWeight: '800', color: C.muted, textTransform: 'uppercase', letterSpacing: 1 },
  varRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, minHeight: 48 },
  varChip: {
    borderWidth: 1.5, borderColor: C.border, borderRadius: BorderRadius.full,
    paddingHorizontal: 16, paddingVertical: 8, backgroundColor: '#fffff5',
    alignItems: 'center',
  },
  varChipOn: { borderColor: C.deep, backgroundColor: C.deep + '18' },
  varChipTxt: { fontSize: 13, fontWeight: '600', color: C.muted },
  varChipTxtOn: { color: C.deep },
  varChipStock: { fontSize: 11, color: C.muted, fontWeight: '600', marginTop: 2 },

  divider: { height: 1, backgroundColor: C.border, marginVertical: 4 },

  // Add to cart row
  actionRow: { flexDirection: 'row', gap: 12, alignItems: 'center', minHeight: 52 },
  stepper: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1.5, borderColor: C.border, borderRadius: BorderRadius.full,
    overflow: 'hidden',
  },
  stepBtn: {
    width: 44, height: 44, alignItems: 'center', justifyContent: 'center',
    backgroundColor: C.card,
  },
  stepTxt: { fontSize: 22, fontWeight: '700', color: C.deep },
  stepNum: {
    minWidth: 40, textAlign: 'center',
    fontSize: 16, fontWeight: '700', color: C.text,
  },
  cartBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, height: 52, borderRadius: BorderRadius.full,
    backgroundColor: C.amber,
    shadowColor: C.amber, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35, shadowRadius: 8, elevation: 5,
  },
  cartIco: { fontSize: 18 },
  cartBtnTxt: { color: C.white, fontWeight: '900', fontSize: 16 },

  // OOS box — same minHeight as actionRow so layout stays stable
  oosBox: {
    minHeight: 52, justifyContent: 'center',
    backgroundColor: '#fde8e8', borderRadius: BorderRadius.lg,
    borderWidth: 1, borderColor: '#f9c3c3',
    paddingHorizontal: 20, paddingVertical: 14,
  },
  oosTxt: { color: C.danger, fontWeight: '700', fontSize: 14 },

  // Wishlist button
  wishlistBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 48,
    borderRadius: BorderRadius.full,
    borderWidth: 1.5,
    borderColor: C.border,
    backgroundColor: '#fffff5',
    marginTop: 4,
  },
  wishlistBtnOn: {
    borderColor: '#e8830a',
    backgroundColor: '#fff3e0',
  },
  wishlistBtnTxt: {
    fontSize: 15,
    fontWeight: '700',
    color: C.muted,
    letterSpacing: 0.3,
  },
  wishlistBtnTxtOn: {
    color: '#e8830a',
  },
});
