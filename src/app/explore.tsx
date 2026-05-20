import { BorderRadius } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { supabase } from '@/lib/supabase';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
    ActivityIndicator, Animated,
    FlatList,
    Pressable, RefreshControl,
    ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const LOGO = require('@/assets/images/Tangerine_Logo.png');
const SALE_BG = require('@/assets/images/background_sale.jpg');
const SALE_BG2 = require('@/assets/images/background_sale2.jpg');
const SALE_BG3 = require('@/assets/images/background_sale3.jpg');

const BANNER_IMAGES = [SALE_BG, SALE_BG2, SALE_BG3];

const C = {
  bg: '#fffec5', amber: '#fdb352', deep: '#e8830a',
  text: '#2C2000', muted: '#7A6A40',
  white: '#ffffff', border: '#f0dc6e',
  card: '#ffffff', sidebar: '#fffdf0', input: '#fffff5',
};

const CATS = ['All','Sales','Living Room','Bedroom','Dining Room','Office','Outdoor','Storage','Decor'];

const PROMOS = [
  { bg: '#fff3d8', title: 'Up to 30% Off',  sub: 'On all sofas & chairs',    accent: C.deep },
  { bg: '#fff8e8', title: 'New Arrivals',    sub: 'Bedroom collection 2025',   accent: C.amber },
  { bg: '#fff0cc', title: 'Free Shipping',   sub: 'Orders above ₱5,000',       accent: '#c07000' },
];

const SORTS = [
  { key: 'newest',     label: 'Newest' },
  { key: 'price_asc',  label: 'Price ↑' },
  { key: 'price_desc', label: 'Price ↓' },
  { key: 'name',       label: 'A–Z' },
] as const;

interface Product {
  id: string; name: string; category: string;
  base_price: number; image_url?: string | null;
  discount_percent?: number | null; is_active: boolean;
  description?: string | null;
  product_variants?: { 
    id: string; 
    variant_name: string;
    price_override?: number | null;
    image_url?: string | null; 
    discount_percent?: number | null; 
    inventory?: { quantity: number; status: string }[] 
  }[];
}

interface VariantItem {
  key: string;
  productId: string;
  variantId: string;
  name: string;
  variantName: string;
  price: number;
  discount: number;
  image: string | null;
  stock: number;
  category: string;
}

function flattenVariants(products: Product[]): VariantItem[] {
  return products.flatMap(p =>
    (p.product_variants ?? []).map(v => ({
      key: `${p.id}_${v.id}`,
      productId: p.id,
      variantId: v.id,
      name: p.name,
      variantName: v.variant_name,
      price: v.price_override ?? p.base_price,
      discount: v.discount_percent ?? p.discount_percent ?? 0,
      image: v.image_url ?? p.image_url ?? null,
      stock: v.inventory?.[0]?.quantity ?? 0,
      category: p.category,
    }))
  );
}

function getMaxDiscount(p: Product): number {
  let max = 0;
  for (const v of p.product_variants ?? []) {
    if (v.discount_percent && v.discount_percent > max) max = v.discount_percent;
  }
  if (max === 0 && p.discount_percent && p.discount_percent > 0) max = p.discount_percent;
  return max;
}

function GridCard({ p, colW, onPress }: { p: Product; colW: number; onPress(): void }) {
  const img = p.product_variants?.[0]?.image_url ?? p.image_url;
  const disc = getMaxDiscount(p);
  const discPrice = disc > 0 ? Math.round(p.base_price * (1 - disc / 100)) : null;

  return (
    <Pressable onPress={onPress} style={[GC.card, { width: colW }]}>
      <View style={{ position: 'relative' }}>
        <View style={[GC.img, { height: colW }]}>
          {img
            ? <Image source={{ uri: img }} style={GC.imgFill} resizeMode="cover" />
            : <View style={GC.imgEmpty} />}
        </View>
        {disc > 0 && (
          <View style={GC.badge}>
            <Text style={GC.badgeTxt}>-{disc}%{`\n`}OFF</Text>
          </View>
        )}
      </View>
      <View style={GC.info}>
        <Text style={GC.name} numberOfLines={2}>{p.name}</Text>
        <Text style={GC.cat}>{p.category}</Text>
        {p.description ? (
          <Text style={GC.desc} numberOfLines={2}>{p.description}</Text>
        ) : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={GC.price}>₱{(discPrice ?? p.base_price).toLocaleString()}</Text>
          {discPrice && <Text style={GC.orig}>₱{p.base_price.toLocaleString()}</Text>}
        </View>
      </View>
    </Pressable>
  );
}
const GC = StyleSheet.create({
  card: {
    backgroundColor: C.card, borderRadius: BorderRadius.lg, overflow: 'hidden',
    borderWidth: 1, borderColor: C.border,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 6, elevation: 3,
  },
  img: { backgroundColor: '#ecdfa0', overflow: 'hidden' },
  imgFill: { width: '100%', height: '100%' },
  imgEmpty: { flex: 1, backgroundColor: '#ecdfa0' },
  badge: {
    position: 'absolute', top: 0, right: 0,
    backgroundColor: '#D32F2F',
    paddingHorizontal: 7, paddingVertical: 5,
    borderBottomLeftRadius: 6,
    minWidth: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeTxt: { color: C.white, fontSize: 10, fontWeight: '900', textAlign: 'center', lineHeight: 13 },
  info: { padding: 10 },
  name: { fontSize: 13, fontWeight: '700', color: C.text, marginBottom: 2, lineHeight: 17 },
  cat: { fontSize: 10, color: C.muted, marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.4 },
  desc: { fontSize: 11, color: C.muted, lineHeight: 15, marginBottom: 6 },
  price: { fontSize: 14, fontWeight: '800', color: C.deep },
  orig: { fontSize: 11, color: C.muted, textDecorationLine: 'line-through' },
});

// ─── Deal card ────────────────────────────────────────────────────────────────
function DealCard({ v, cardW, onPress }: { v: VariantItem; cardW: number; onPress(): void }) {
  const discPrice = Math.round(v.price * (1 - v.discount / 100));
  return (
    <Pressable onPress={onPress} style={[DC.card, { width: cardW }]}>
      <View style={DC.img}>
        {v.image
          ? <Image source={{ uri: v.image }} style={DC.imgFill} contentFit="cover" />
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
  name: { fontSize: 12, fontWeight: '600', color: C.text, marginBottom: 4, lineHeight: 16 },
  price: { fontSize: 14, fontWeight: '800', color: C.deep },
  orig: { fontSize: 11, color: C.muted, textDecorationLine: 'line-through', marginTop: 1 },
});

export default function ExploreScreen() {
  const { user }      = useAuth();
  const { itemCount } = useCart();
  const insets        = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();

  const isDesktop = width >= 768;
  const SIDEBAR_W = 150;
  const mainW     = isDesktop ? width - SIDEBAR_W : width;
  const PAD       = 14;
  const COLS      = isDesktop ? 4 : 2;
  const GAP       = 12;
  const colW      = (mainW - PAD * 2 - GAP * (COLS - 1)) / COLS;
  const dealW     = isDesktop ? 190 : 148;

  const [products,   setProducts]   = useState<Product[]>([]);
  const [loading,    setLoading]    = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search,     setSearch]     = useState('');
  const [cat,        setCat]        = useState('All');
  const [sort, setSort] = useState<'newest' | 'price_asc' | 'price_desc' | 'name'>('newest');
  
  // Banner rotation state
  const [currentBannerIndex, setCurrentBannerIndex] = useState(0);
  const fadeAnim = useState(() => new Animated.Value(1))[0];

  // Auto-rotate banner every 5 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      // Fade out
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 1000,
        useNativeDriver: true,
      }).start(() => {
        // Change image
        setCurrentBannerIndex((prev) => (prev + 1) % BANNER_IMAGES.length);
        // Fade in
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }).start();
      });
    }, 6000);

    return () => clearInterval(interval);
  }, [fadeAnim]);

  const fetchData = useCallback(async () => {
    const { data } = await supabase
      .from('products')
      .select('id,name,category,base_price,image_url,discount_percent,is_active,description,product_variants(id,variant_name,price_override,image_url,discount_percent,inventory(quantity,status))')
      .eq('is_active', true)
      .order('created_at', { ascending: false });
    if (data) setProducts(data as Product[]);
    setLoading(false); setRefreshing(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const allVariants = flattenVariants(products);
  const deals = allVariants.filter(v => v.discount > 0);

  const filtered = products
    .filter(p => {
      const ms = p.name.toLowerCase().includes(search.toLowerCase());
      let mc = true;
      
      if (cat === 'Sales') {
        // Show only products with discounts
        mc = getMaxDiscount(p) > 0;
      } else if (cat !== 'All') {
        mc = p.category === cat;
      }
      
      return ms && mc;
    })
    .sort((a, b) => {
      if (sort === 'price_asc')  return a.base_price - b.base_price;
      if (sort === 'price_desc') return b.base_price - a.base_price;
      if (sort === 'name')       return a.name.localeCompare(b.name);
      return 0; // newest = default query order
    });

  // Shared navbar (same as home)
  const Navbar = (
    <LinearGradient
      colors={[C.amber, C.deep]}
      start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
      style={[S.navbar, { paddingTop: insets.top + 6 }]}>
      <Image source={LOGO} style={S.logo} resizeMode="contain" />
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
              <Text style={{ color: '#7a5820', paddingHorizontal: 8 }}>✕</Text>
            </Pressable>
          )}
        </View>
      </View>
      <View style={S.navRight}>
        <Pressable onPress={() => {
          if (!user) {
            router.push('/login');
          } else {
            router.push('/cart');
          }
        }} style={S.navCartBtn}>
          <Text style={S.navCartTxt}>Cart{itemCount > 0 ? ` (${itemCount})` : ''}</Text>
        </Pressable>
        {!user ? (
          <Pressable onPress={() => router.push('/login')} style={S.navSignBtn}>
            <Text style={S.navSignTxt}>Sign In</Text>
          </Pressable>
        ) : (
          <Pressable onPress={() => router.push('/profile')} style={S.navAvatar}>
            {user.avatar_url ? (
              <Image
                source={{ uri: user.avatar_url }}
                style={S.navAvatarImg}
                contentFit="cover"
              />
            ) : (
              <Text style={S.navAvatarTxt}>{user.username?.[0]?.toUpperCase() || 'U'}</Text>
            )}
          </Pressable>
        )}
      </View>
    </LinearGradient>
  );

  // Desktop sidebar
  const Sidebar = (
    <View style={[S.sidebar, { minHeight: Math.max(height - 70, 600) }]}>
      <Text style={S.sideHead}>CATEGORIES</Text>
      {CATS.map(c => (
        <Pressable key={c} onPress={() => setCat(c)}
          style={[S.sideItem, cat === c && S.sideActive]}>
          <Text style={[S.sideLabel, cat === c && S.sideLabelOn]}>{c}</Text>
          <Text style={[S.sideCaret, cat === c && { color: C.deep }]}>›</Text>
        </Pressable>
      ))}
    </View>
  );

  const Content = (
    <View style={{ width: mainW }}>
      {/* Filter bar */}
      <View style={S.filterBar}>
        {/* Mobile category chips */}
        {!isDesktop && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false}
            style={{ marginBottom: 8 }}>
            {CATS.map(c => (
              <Pressable key={c} onPress={() => setCat(c)}
                style={[S.chip, cat === c && S.chipOn]}>
                <Text style={[S.chipTxt, cat === c && S.chipTxtOn]}>{c}</Text>
              </Pressable>
            ))}
          </ScrollView>
        )}

        {/* Sort + count - only show when not on "All" */}
        {cat !== 'All' && (
          <View style={S.sortRow}>
            <Text style={S.resultCount}>{filtered.length} items</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {SORTS.map(s => (
                <Pressable key={s.key} onPress={() => setSort(s.key)}
                  style={[S.sortChip, sort === s.key && S.sortChipOn]}>
                  <Text style={[S.sortTxt, sort === s.key && S.sortTxtOn]}>{s.label}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        )}
      </View>

      {/* Show carousel view when "All" is selected, grid view for specific categories */}
      {cat === 'All' ? (
        <>
          {/* Hero Banner */}
          <View style={{ padding: PAD, paddingTop: 16 }}>
            <View style={{ height: isDesktop ? 280 : 200, borderRadius: BorderRadius.lg, overflow: 'hidden' }}>
              <Animated.View style={{ width: '100%', height: '100%', opacity: fadeAnim }}>
                <Image
                  source={BANNER_IMAGES[currentBannerIndex]}
                  style={{ width: '100%', height: '100%' }}
                  contentFit="cover"
                />
              </Animated.View>
              <View style={S.heroOverlay}>
                <Text style={S.heroEye}>LIMITED TIME OFFER</Text>
                <Text style={[S.heroTitle, isDesktop && { fontSize: 32 }]}>
                  MORE DEALS INSIDE{'\n'}UP TO 50% OFF
                </Text>
                <Pressable onPress={() => setCat('Sales')} style={S.heroBtn}>
                  <Text style={S.heroBtnTxt}>Shop Now</Text>
                </Pressable>
              </View>
            </View>
          </View>

          {/* Sub-promos */}
          <View style={{ paddingHorizontal: PAD }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 10, paddingBottom: 2 }}>
              {PROMOS.map((p, i) => (
                <View key={i}
                  style={[S.promoBanner, { backgroundColor: p.bg },
                    isDesktop
                      ? { width: (mainW - PAD * 2 - 20) / 3 }
                      : { width: 160 }]}>
                  <Text style={[S.promoTitle, { color: p.accent }]}>{p.title}</Text>
                  <Text style={S.promoSub}>{p.sub}</Text>
                </View>
              ))}
            </ScrollView>
          </View>

          {/* Deals of the Day */}
          <View style={{ paddingHorizontal: PAD, paddingTop: 20 }}>
            <View style={S.secRow}>
              <Text style={[S.secTitle, { fontWeight: '600' }]}>Deals of the Day</Text>
              <Pressable onPress={() => setCat('Sales')}>
                <Text style={S.seeAll}>See All</Text>
              </Pressable>
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingVertical: 12 }}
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
          </View>

          {/* All Products Section Header */}
          <View style={{ paddingHorizontal: PAD, paddingTop: 8 }}>
            <View style={S.secRow}>
              <Text style={[S.secTitle, { color: '#d35400', fontSize: 20, fontWeight: '900' }]}>All Products</Text>
            </View>
          </View>

          {/* Category Sections */}
          {loading ? (
            <View style={S.center}>
              <ActivityIndicator color={C.amber} size="large" />
            </View>
          ) : (
            <View style={{ paddingHorizontal: PAD }}>
              {CATS.filter(c => c !== 'All' && c !== 'Sales').map(category => {
                const categoryProducts = allVariants.filter(v => v.category === category);
                if (categoryProducts.length === 0) return null;
                
                return (
                  <View key={category} style={{ marginBottom: 20 }}>
                    <View style={S.secRow}>
                      <Text style={[S.secTitle, { fontWeight: '600' }]}>{category}</Text>
                      <Pressable onPress={() => { setCat(category); }}>
                        <Text style={S.seeAll}>See All</Text>
                      </Pressable>
                    </View>

                    <ScrollView horizontal showsHorizontalScrollIndicator={false}
                      contentContainerStyle={{ paddingVertical: 6 }}>
                      {categoryProducts.map(v => (
                        <DealCard key={v.key} v={v} cardW={dealW}
                          onPress={() => router.push({ pathname: `/product/${v.productId}` as any, params: { variantId: v.variantId } })} />
                      ))}
                    </ScrollView>
                  </View>
                );
              })}
            </View>
          )}
        </>
      ) : (
        /* Grid view for specific category */
        <>
          <View style={{ paddingHorizontal: PAD, paddingTop: 16 }}>
            <Pressable onPress={() => setCat('All')} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
              <Text style={{ fontSize: 16, color: C.deep, fontWeight: '600' }}>← Back to All</Text>
            </Pressable>
            <Text style={S.secTitle}>{cat === 'Sales' ? 'Sale Items' : cat}</Text>
            <Text style={{ fontSize: 12, color: C.muted, marginTop: 4, marginBottom: 16 }}>{filtered.length} items</Text>
          </View>

          {loading ? (
            <View style={S.center}>
              <ActivityIndicator color={C.amber} size="large" />
            </View>
          ) : filtered.length === 0 ? (
            <View style={S.empty}>
              <Text style={S.emptyTitle}>No products found</Text>
              <Text style={S.emptySub}>{search ? 'Try a different search' : 'Check back soon'}</Text>
            </View>
          ) : (
            <FlatList
              data={filtered}
              keyExtractor={p => p.id}
              numColumns={COLS}
              key={`cols-${COLS}`}
              scrollEnabled={false}
              contentContainerStyle={{ padding: PAD, gap: GAP }}
              columnWrapperStyle={COLS > 1 ? { gap: GAP } : undefined}
              renderItem={({ item: p }) => (
                <GridCard p={p} colW={colW}
                  onPress={() => router.push(`/product/${p.id}`)} />
              )}
            />
          )}
        </>
      )}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      {Navbar}
      <View style={{ flex: 1, flexDirection: isDesktop ? 'row' : 'column' }}>
        {isDesktop && Sidebar}
        <ScrollView
          style={{ flex: 1 }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing}
              onRefresh={() => { setRefreshing(true); fetchData(); }}
              tintColor={C.amber} />
          }
        >
          {Content}
          <View style={{ height: 40 }} />
        </ScrollView>
      </View>
    </View>
  );
}

const S = StyleSheet.create({
  navbar: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    paddingHorizontal: 18, paddingBottom: 10,
  },
  logo: { width: 110, height: 36 },
  searchWrap: { flex: 1, alignItems: 'center' },
  search: {
    width: '100%', maxWidth: 560, flexDirection: 'row', alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: BorderRadius.full, height: 40, paddingHorizontal: 14,
  },
  searchIco: { fontSize: 16, color: C.muted, marginRight: 6 },
  searchIn: { flex: 1, fontSize: 13, color: C.text },
  navRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  navCartBtn: {
    borderWidth: 2, borderColor: C.white,
    borderRadius: BorderRadius.full, paddingHorizontal: 12, paddingVertical: 6,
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
    overflow: 'hidden',
  },
  navAvatarImg: { width: 36, height: 36, borderRadius: 18 },
  navAvatarTxt: { color: C.deep, fontWeight: '800', fontSize: 14 },

  // Sidebar
  sidebar: {
    width: 150, backgroundColor: C.sidebar,
    borderRightWidth: 1, borderRightColor: C.border,
    paddingTop: 16,
  },
  sideHead: {
    fontSize: 10, fontWeight: '800', color: C.muted,
    textTransform: 'uppercase', letterSpacing: 1.2,
    paddingHorizontal: 16, marginBottom: 6,
  },
  sideItem: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 12,
    borderLeftWidth: 3, borderLeftColor: 'transparent',
  },
  sideActive: { borderLeftColor: C.deep, backgroundColor: '#fff5d0' },
  sideLabel: { flex: 1, fontSize: 13, color: C.text, fontWeight: '500' },
  sideLabelOn: { color: C.deep, fontWeight: '700' },
  sideCaret: { fontSize: 16, color: C.muted },

  // Filter bar
  filterBar: {
    backgroundColor: C.white, borderBottomWidth: 1, borderBottomColor: C.border,
    paddingHorizontal: 14, paddingTop: 10, paddingBottom: 8,
  },
  chip: {
    paddingHorizontal: 12, paddingVertical: 6, marginRight: 8,
    backgroundColor: C.bg, borderRadius: BorderRadius.full,
    borderWidth: 1.5, borderColor: C.border,
  },
  chipOn: { backgroundColor: C.amber, borderColor: C.deep },
  chipTxt: { fontSize: 12, fontWeight: '600', color: C.muted },
  chipTxtOn: { color: C.white },
  sortRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  resultCount: { fontSize: 12, color: C.muted, fontWeight: '600', minWidth: 60 },
  sortChip: {
    paddingHorizontal: 12, paddingVertical: 5, marginRight: 6,
    borderRadius: BorderRadius.full, borderWidth: 1.5, borderColor: C.border,
    backgroundColor: C.bg,
  },
  sortChipOn: { backgroundColor: C.amber, borderColor: C.deep },
  sortTxt: { fontSize: 12, fontWeight: '600', color: C.muted },
  sortTxtOn: { color: C.white },

  center: { padding: 60, alignItems: 'center' },
  empty: { alignItems: 'center', paddingVertical: 60 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: C.text, marginBottom: 6 },
  emptySub: { fontSize: 13, color: C.muted },

  promoBanner: {
    backgroundColor: C.white, borderRadius: BorderRadius.md,
    padding: 16, borderWidth: 1, borderColor: C.border,
  },
  promoTitle: { fontSize: 14, fontWeight: '800', marginBottom: 5 },
  promoSub: { fontSize: 12, color: C.muted, lineHeight: 16 },

  secRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  secTitle: { fontSize: 17, fontWeight: '800', color: C.text },
  seeAll: { fontSize: 13, color: C.deep, fontWeight: '700', textDecorationLine: 'underline' },

  heroOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.42)',
    padding: 28, justifyContent: 'center',
  },
  heroEye: { fontSize: 11, color: 'rgba(255,255,255,0.75)', letterSpacing: 2, marginBottom: 8 },
  heroTitle: { fontSize: 24, fontWeight: '900', color: C.white, lineHeight: 32, marginBottom: 20 },
  heroBtn: {
    alignSelf: 'flex-start', backgroundColor: C.amber,
    borderRadius: BorderRadius.full, paddingHorizontal: 24, paddingVertical: 11,
  },
  heroBtnTxt: { color: C.white, fontWeight: '700', fontSize: 14 },
});
