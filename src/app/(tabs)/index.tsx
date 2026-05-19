import { BorderRadius } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { supabase } from '@/lib/supabase';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
    ActivityIndicator, Image,
    Pressable, RefreshControl, ScrollView,
    StyleSheet, Text, TextInput, View, useWindowDimensions
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const LOGO    = require('@/assets/images/Tangerine_Logo.png');
const SALE_BG = require('@/assets/images/background_sale.jpg');

// ─── Brand palette ────────────────────────────────────────────────────────────
const C = {
  bg:       '#fff8e1',      // warm cream background
  amber:    '#ff8c42',      // vibrant orange
  deep:     '#e8830a',
  dark:     '#2C2000',
  muted:    '#7A6A40',
  white:    '#ffffff',
  border:   '#f0dc6e',
  card:     '#ffffff',
  sidebar:  '#fff9e6',      // light cream sidebar
  input:    '#fffff5',
  navBg:    '#ff8c42',      // orange navbar
  cardBg:   '#ffede0',      // peachy card background
};

const CATS = ['All','Living Room','Bedroom','Dining Room','Office','Outdoor','Storage','Decor'];

const PROMOS = [
  { bg: '#fff3d8', title: 'Up to 30% Off',  sub: 'On all sofas & chairs',    accent: C.deep },
  { bg: '#fff8e8', title: 'New Arrivals',    sub: 'Bedroom collection 2025',   accent: C.amber },
  { bg: '#fff0cc', title: 'Free Shipping',   sub: 'Orders above ₱5,000',       accent: '#c07000' },
];

interface RawProduct {
  id: string; name: string; category: string;
  base_price: number; discount_percent?: number | null;
  description?: string | null; is_active: boolean;
  product_variants: {
    id: string; variant_name: string;
    price_override?: number | null;
    discount_percent?: number | null;
    image_url?: string | null;
    inventory?: { quantity: number }[];
  }[];
}

// Flat card item — one per variant
interface VariantItem {
  key: string;          // unique: productId + variantId
  productId: string;
  variantId: string;
  name: string;         // product name
  variantName: string;
  price: number;        // variant price_override ?? base_price
  discount: number;     // product discount_percent
  image: string | null;
  stock: number;
  category: string;
  description: string | null;
}

function flattenVariants(products: RawProduct[]): VariantItem[] {
  return products.flatMap(p =>
    p.product_variants.map(v => ({
      key: `${p.id}_${v.id}`,
      productId: p.id,
      variantId: v.id,
      name: p.name,
      variantName: v.variant_name,
      price: v.price_override ?? p.base_price,
      discount: v.discount_percent ?? p.discount_percent ?? 0,
      image: v.image_url ?? null,
      stock: v.inventory?.[0]?.quantity ?? 0,
      category: p.category,
      description: p.description ?? null,
    }))
  );
}

function bestProductCards(products: RawProduct[]): VariantItem[] {
  return products.map(p => {
    const variants = p.product_variants;
    if (!variants.length) return null;
    const scored = variants.map(v => ({
      v, discount: v.discount_percent || 0,
      stock: v.inventory?.[0]?.quantity ?? 0,
    }));
    let best = scored.sort((a, b) =>
      b.discount - a.discount || (b.stock > 0 ? 1 : 0) - (a.stock > 0 ? 1 : 0)
    )[0];
    
    if (best.discount === 0 && p.discount_percent && p.discount_percent > 0) {
      best.discount = p.discount_percent;
    }
    return {
      key: p.id, productId: p.id, variantId: best.v.id, name: p.name,
      variantName: best.v.variant_name,
      price: best.v.price_override ?? p.base_price,
      discount: best.discount, image: best.v.image_url ?? null,
      stock: best.stock, category: p.category, description: p.description ?? null,
    } as VariantItem;
  }).filter(Boolean) as VariantItem[];
}

// ─── Deal card ────────────────────────────────────────────────────────────────
function DealCard({ v, cardW, onPress }: { v: VariantItem; cardW: number; onPress(): void }) {
  const discPrice = Math.round(v.price * (1 - v.discount / 100));
  return (
    <Pressable onPress={onPress} style={[DC.card, { width: cardW }]}>
      <View style={DC.img}>
        {v.image
          ? <Image source={{ uri: v.image }} style={DC.imgFill} resizeMode="cover" />
          : <View style={DC.imgEmpty} />}
        {v.discount > 0 && (
          <View style={DC.badge}><Text style={DC.badgeTxt}>-{v.discount}% OFF</Text></View>
        )}
      </View>
      <View style={DC.info}>
        <Text style={DC.name} numberOfLines={1}>{v.name}</Text>
        {v.variantName !== 'Default' && (
          <Text style={{ fontSize: 10, color: C.muted, marginBottom: 2 }}>{v.variantName}</Text>
        )}
        <Text style={DC.price}>₱{discPrice.toLocaleString()}</Text>
        {v.discount > 0 && <Text style={DC.orig}>₱{v.price.toLocaleString()}</Text>}
      </View>
    </Pressable>
  );
}
const DC = StyleSheet.create({
  card: {
    backgroundColor: C.card, borderRadius: BorderRadius.md,
    marginRight: 12, overflow: 'hidden',
    borderWidth: 1, borderColor: C.border,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07, shadowRadius: 6, elevation: 3,
  },
  img: { height: 130, backgroundColor: '#ecdfa0', position: 'relative' },
  imgFill: { width: '100%', height: '100%' },
  imgEmpty: { flex: 1, backgroundColor: '#ecdfa0' },
  badge: {
    position: 'absolute', top: 8, left: 8,
    backgroundColor: '#ff3b30', borderRadius: 4,
    paddingHorizontal: 6, paddingVertical: 2,
    zIndex: 999,
  },
  badgeTxt: { color: C.white, fontSize: 10, fontWeight: '800' },
  info: { padding: 10 },
  name: { fontSize: 12, fontWeight: '600', color: C.dark, marginBottom: 4, lineHeight: 16 },
  price: { fontSize: 14, fontWeight: '800', color: C.deep },
  orig: { fontSize: 11, color: C.muted, textDecorationLine: 'line-through', marginTop: 1 },
});

// ─── Grid card ────────────────────────────────────────────────────────────────
function GridCard({ v, colW, onPress }: { v: VariantItem; colW: number; onPress(): void }) {
  const discPrice = v.discount > 0 ? Math.round(v.price * (1 - v.discount / 100)) : null;
  return (
    <Pressable onPress={onPress} style={[GC.card, { width: colW }]}>
      <View style={[GC.img, { height: colW * 0.85 }]}>
        {v.image
          ? <Image source={{ uri: v.image }} style={GC.imgFill} resizeMode="cover" />
          : <View style={GC.imgEmpty} />}
        {v.discount > 0 && (
          <View style={GC.badge}>
            <Text style={GC.badgeTxt}>{v.discount}%{'\n'}OFF</Text>
          </View>
        )}
        <Pressable style={GC.addBtn}>
          <Text style={GC.addBtnTxt}>+</Text>
        </Pressable>
      </View>
      <View style={GC.info}>
        <Text style={GC.name} numberOfLines={2}>{v.name}</Text>
        {v.variantName !== 'Default' && (
          <Text style={GC.variant} numberOfLines={1}>{v.variantName}</Text>
        )}
        <View style={GC.priceRow}>
          <Text style={GC.price}>₱{(discPrice ?? v.price).toLocaleString()}</Text>
          {discPrice && <Text style={GC.origPrice}>₱{v.price.toLocaleString()}</Text>}
        </View>
      </View>
    </Pressable>
  );
}
const GC = StyleSheet.create({
  card: {
    backgroundColor: C.cardBg, borderRadius: BorderRadius.md, overflow: 'hidden',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1, shadowRadius: 6, elevation: 3,
    marginBottom: 16,
  },
  img: { backgroundColor: 'linear-gradient(135deg, #ff9a56 0%, #ff6b35 100%)', position: 'relative' },
  imgFill: { width: '100%', height: '100%' },
  imgEmpty: { flex: 1, backgroundColor: '#ff9a56' },
  badge: {
    position: 'absolute', top: 8, right: 8,
    backgroundColor: '#ff3b30', borderRadius: 6,
    paddingHorizontal: 8, paddingVertical: 6,
    zIndex: 999,
    minWidth: 45,
    alignItems: 'center',
  },
  badgeTxt: { color: C.white, fontSize: 11, fontWeight: '900', textAlign: 'center', lineHeight: 13 },
  addBtn: {
    position: 'absolute', bottom: 8, right: 8,
    backgroundColor: 'rgba(255,255,255,0.95)',
    width: 32, height: 32, borderRadius: 16,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15, shadowRadius: 4, elevation: 3,
  },
  addBtnTxt: { color: '#ff6b35', fontSize: 20, fontWeight: '700', marginTop: -2 },
  info: { padding: 12, backgroundColor: C.white },
  name: { fontSize: 13, fontWeight: '600', color: C.dark, marginBottom: 4, lineHeight: 17 },
  variant: { fontSize: 11, color: C.muted, marginBottom: 6 },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  price: { fontSize: 15, fontWeight: '800', color: '#ff6b35' },
  origPrice: { fontSize: 12, color: C.muted, textDecorationLine: 'line-through' },
});

// ─── Main ─────────────────────────────────────────────────────────────────────
export default function HomeScreen() {
  const { user }     = useAuth();
  const { itemCount }= useCart();
  const insets       = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();

  const isDesktop = width >= 768;
  const SIDEBAR_W = 150;
  const mainW     = isDesktop ? width - SIDEBAR_W : width;
  const PAD       = 14;
  const COLS      = isDesktop ? 4 : 2;
  const GAP       = 12;
  const colW      = (mainW - PAD * 2 - GAP * (COLS - 1)) / COLS;
  const dealW     = isDesktop ? 190 : 148;

  const [products,    setProducts]   = useState<RawProduct[]>([]);
  const [loading,     setLoading]    = useState(true);
  const [refreshing,  setRefreshing] = useState(false);
  const [search,      setSearch]     = useState('');
  const [cat,         setCat]        = useState('All');

  const fetchData = useCallback(async () => {
    const { data } = await supabase
      .from('products')
      .select(`
        id, name, category, base_price, discount_percent, is_active, description,
        product_variants ( id, variant_name, price_override, discount_percent, image_url, inventory ( quantity ) )
      `)
      .eq('is_active', true)
      .order('created_at', { ascending: false });
    if (data) setProducts(data as RawProduct[]);
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const allVariants   = flattenVariants(products);
  const deals         = allVariants.filter(v => v.discount > 0);
  const bestCards     = bestProductCards(products);
  const filtered      = bestCards.filter(v => {
    const ms = v.name.toLowerCase().includes(search.toLowerCase())
            || v.variantName.toLowerCase().includes(search.toLowerCase());
    const mc = cat === 'All' || v.category === cat;
    return ms && mc;
  });

  if (loading) {
    return (
      <View style={[S.center, { backgroundColor: C.bg }]}>
        <ActivityIndicator size="large" color={C.white} />
      </View>
    );
  }

  // ─── Navbar ──────────────────────────────────────────────────────────
  const Navbar = (
    <LinearGradient
      colors={[C.amber, C.deep]}
      start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
      style={[S.navbar, { paddingTop: insets.top + 6 }]}>
      {/* Logo */}
      <Image
        source={LOGO}
        style={S.logo}
        resizeMode="contain"
      />

      {/* Search — sits in a flex:1 wrapper so navRight is always far-right */}
      <View style={S.searchWrap}>
        <View style={S.search}>
          <Text style={S.searchIco}>⌕</Text>
          <TextInput
            style={S.searchIn}
            value={search}
            onChangeText={setSearch}
            placeholder="Search furniture..."
            placeholderTextColor="#a07830"
          />
          {search.length > 0 && (
            <Pressable onPress={() => setSearch('')}>
              <Text style={{ color: '#7a5820', paddingHorizontal: 8, fontSize: 13 }}>✕</Text>
            </Pressable>
          )}
        </View>
      </View>

      {/* Right actions */}
      <View style={S.navRight}>
        <Pressable onPress={() => router.push('/cart')} style={S.navCartBtn}>
          <Text style={S.navCartTxt}>Cart{itemCount > 0 ? ` (${itemCount})` : ''}</Text>
        </Pressable>
        {!user ? (
          <Pressable onPress={() => router.push('/login')} style={S.navSignBtn}>
            <Text style={S.navSignTxt}>Sign In</Text>
          </Pressable>
        ) : (
          <Pressable onPress={() => router.push('/profile')} style={S.navAvatar}>
            <Text style={S.navAvatarTxt}>{user.username?.[0]?.toUpperCase() ?? 'U'}</Text>
          </Pressable>
        )}
      </View>
    </LinearGradient>
  );

  // ─── Sidebar ─────────────────────────────────────────────────────────
  const Sidebar = (
    <View style={[S.sidebar, { minHeight: Math.max(height - 90, 700) }]}>
      <Text style={S.sideHead}>CATEGORIES</Text>
      {CATS.map(c => (
        <Pressable
          key={c}
          onPress={() => setCat(c)}
          style={[S.sideItem, cat === c && S.sideActive]}>
          <Text style={[S.sideLabel, cat === c && S.sideLabelOn]}>{c}</Text>
          {cat === c && <Text style={S.sideCaret}>›</Text>}
        </Pressable>
      ))}
    </View>
  );

  // ─── Main content ─────────────────────────────────────────────────────
  const Content = (
    <View style={{ width: mainW, padding: PAD, gap: 20 }}>

      {/* Mobile chips */}
      {!isDesktop && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 4 }}>
          {CATS.map(c => (
            <Pressable key={c} onPress={() => setCat(c)}
              style={[S.chip, cat === c && S.chipOn]}>
              <Text style={[S.chipTxt, cat === c && S.chipTxtOn]}>{c}</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}

      {/* Hero */}
      <ImageBackground
        source={SALE_BG}
        style={{ height: isDesktop ? 280 : 200, borderRadius: BorderRadius.lg, overflow: 'hidden' }}
        resizeMode="cover">
        <View style={S.heroOverlay}>
          <Text style={S.heroEye}>LIMITED TIME OFFER</Text>
          <Text style={[S.heroTitle, isDesktop && { fontSize: 32 }]}>
            MORE DEALS INSIDE{'\n'}UP TO 50% OFF
          </Text>
          <Pressable onPress={() => setCat('All')} style={S.heroBtn}>
            <Text style={S.heroBtnTxt}>Shop Now</Text>
          </Pressable>
        </View>
      </ImageBackground>

      {/* Sub-promos */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 10, paddingBottom: 2 }}>
        {PROMOS.map((p, i) => (
          <View key={i}
            style={[S.promoBanner,
              isDesktop
                ? { width: (mainW - PAD * 2 - 20) / 3 }
                : { width: 160 }]}>
            <Text style={[S.promoTitle, { color: p.accent }]}>{p.title}</Text>
            <Text style={S.promoSub}>{p.sub}</Text>
          </View>
        ))}
      </ScrollView>

      {/* Deals of the Day */}
      <View style={S.secRow}>
        <Text style={S.secTitle}>Deals of the Day</Text>
        <Pressable onPress={() => router.push('/explore')}>
          <Text style={S.seeAll}>See All</Text>
        </Pressable>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 6 }}
        style={{ marginBottom: 8 }}>
        {deals.length === 0 ? (
          <Text style={{ color: C.muted, fontSize: 13, paddingVertical: 24, paddingHorizontal: 4 }}>
            No deals right now — admins can add discounts to products
          </Text>
        ) : (
          deals.map(v => (
            <DealCard key={v.key} v={v} cardW={dealW}
              onPress={() => router.push({ pathname: `/product/${v.productId}` as any, params: { variantId: v.variantId } })} />
          ))
        )}
      </ScrollView>

      {/* Category Sections */}
      {CATS.filter(c => c !== 'All').map(category => {
        const categoryProducts = bestCards.filter(v => v.category === category);
        if (categoryProducts.length === 0) return null;
        
        return (
          <View key={category}>
            <View style={S.secRow}>
              <Text style={S.secTitle}>{category}</Text>
              <Pressable onPress={() => { setCat(category); router.push('/explore'); }}>
                <Text style={S.seeAll}>See All</Text>
              </Pressable>
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 6 }}
              style={{ marginBottom: 8 }}>
              {categoryProducts.map(v => (
                <DealCard key={v.key} v={v} cardW={dealW}
                  onPress={() => router.push({ pathname: `/product/${v.productId}` as any, params: { variantId: v.variantId } })} />
              ))}
            </ScrollView>
          </View>
        );
      })}
    </View>
  );

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.bg }}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl refreshing={refreshing}
          onRefresh={() => { setRefreshing(true); fetchData(); }}
          tintColor={C.amber} />
      }>
      {Navbar}
      {isDesktop ? (
        <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
          {Sidebar}
          {Content}
        </View>
      ) : Content}
      <View style={{ height: 60 }} />
    </ScrollView>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const S = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  navbar: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: 18, paddingBottom: 10,
  },
  logo: { width: 110, height: 36 },

  searchWrap: { flex: 1, alignItems: 'center' },
  search: {
    width: '100%', maxWidth: 560, flexDirection: 'row', alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: BorderRadius.full,
    height: 40, paddingHorizontal: 14,
  },
  searchIco: { fontSize: 16, color: C.muted, marginRight: 6 },
  searchIn: { flex: 1, fontSize: 13, color: C.dark },

  navRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  navCartBtn: {
    borderWidth: 2, borderColor: C.white,
    borderRadius: BorderRadius.full,
    paddingHorizontal: 12, paddingVertical: 6,
  },
  navCartTxt: { color: C.white, fontWeight: '700', fontSize: 12 },
  navSignBtn: {
    backgroundColor: C.white, borderRadius: BorderRadius.full,
    paddingHorizontal: 14, paddingVertical: 7,
  },
  navSignTxt: { color: C.deep, fontWeight: '800', fontSize: 12 },
  navAvatar: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: C.white, alignItems: 'center', justifyContent: 'center',
  },
  navAvatarTxt: { color: C.deep, fontWeight: '800', fontSize: 14 },

  sidebar: {
    width: 150, backgroundColor: C.sidebar,
    borderRightWidth: 1, borderRightColor: '#e8d5b7',
    paddingTop: 18, paddingBottom: 40,
  },
  sideHead: {
    fontSize: 10, fontWeight: '800', color: C.dark,
    textTransform: 'uppercase', letterSpacing: 1.2,
    paddingHorizontal: 16, marginBottom: 12,
  },
  sideItem: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12,
    borderLeftWidth: 0,
  },
  sideActive: { backgroundColor: 'transparent' },
  sideLabel: { flex: 1, fontSize: 13, color: C.dark, fontWeight: '500' },
  sideLabelOn: { color: C.dark, fontWeight: '700' },
  sideCaret: { fontSize: 16, color: C.dark, fontWeight: '700' },

  chip: {
    paddingHorizontal: 16, paddingVertical: 8,
    backgroundColor: C.white, borderRadius: BorderRadius.full,
    borderWidth: 1.5, borderColor: '#e8d5b7', marginRight: 8,
  },
  chipOn: { backgroundColor: C.amber, borderColor: C.amber },
  chipTxt: { fontSize: 13, fontWeight: '600', color: C.dark },
  chipTxtOn: { color: C.white, fontWeight: '700' },

  heroOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.42)',
    padding: 28, justifyContent: 'center',
  },
  heroEye: { fontSize: 11, color: 'rgba(255,255,255,0.75)', letterSpacing: 2, marginBottom: 8 },
  heroTitle: { fontSize: 24, fontWeight: '900', color: C.white, lineHeight: 32, marginBottom: 20 },
  heroBtn: {
    alignSelf: 'flex-start', backgroundColor: C.amber,
    borderRadius: BorderRadius.full, paddingHorizontal: 24, paddingVertical: 11,
  },
  heroBtnTxt: { color: C.white, fontWeight: '700', fontSize: 14 },

  promoBanner: {
    backgroundColor: C.white, borderRadius: BorderRadius.md,
    padding: 16, borderWidth: 1, borderColor: C.border,
  },
  promoTitle: { fontSize: 14, fontWeight: '800', marginBottom: 5 },
  promoSub: { fontSize: 12, color: C.muted, lineHeight: 16 },

  secRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  secTitle: { fontSize: 17, fontWeight: '800', color: C.dark },
  seeAll: { fontSize: 13, color: C.deep, fontWeight: '700', textDecorationLine: 'underline' },
  itemCount: { fontSize: 12, color: C.muted, marginTop: -14 },

  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  empty: { width: '100%', alignItems: 'center', paddingVertical: 60 },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: C.dark, marginBottom: 8 },
  emptySub: { fontSize: 14, color: C.muted, textAlign: 'center' },
});
