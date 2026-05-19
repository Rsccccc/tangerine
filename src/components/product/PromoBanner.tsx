import React, { useEffect, useRef } from 'react';
import { Animated, Dimensions, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BorderRadius, Colors, Spacing } from '@/constants/theme';
import { useColorScheme } from 'react-native';

interface Promotion {
  id: string;
  title: string;
  description?: string | null;
  discount_percent?: number | null;
  banner_color: string;
}

interface PromoBannerProps {
  promotions: Promotion[];
}

const { width } = Dimensions.get('window');
const CARD_WIDTH = Math.min(width - Spacing.three * 2, 500);

export function PromoBanner({ promotions }: PromoBannerProps) {
  const scheme = useColorScheme() ?? 'light';
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const scrollRef = useRef<ScrollView>(null);
  const [current, setCurrent] = React.useState(0);

  useEffect(() => {
    if (promotions.length <= 1) return;
    const interval = setInterval(() => {
      setCurrent((prev) => {
        const next = (prev + 1) % promotions.length;
        scrollRef.current?.scrollTo({ x: next * (CARD_WIDTH + 12), animated: true });
        return next;
      });
    }, 4000);
    return () => clearInterval(interval);
  }, [promotions.length]);

  if (!promotions.length) return null;

  return (
    <View style={styles.wrapper}>
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled={false}
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        snapToInterval={CARD_WIDTH + 12}
        contentContainerStyle={styles.scrollContent}>
        {promotions.map((promo) => (
          <Pressable
            key={promo.id}
            style={[styles.card, { backgroundColor: promo.banner_color, width: CARD_WIDTH }]}>
            {promo.discount_percent && (
              <View style={styles.discountCircle}>
                <Text style={styles.discountNum}>{promo.discount_percent}%</Text>
                <Text style={styles.discountOff}>OFF</Text>
              </View>
            )}
            <View style={styles.cardContent}>
              <Text style={styles.promoTitle}>{promo.title}</Text>
              {promo.description && (
                <Text style={styles.promoDesc} numberOfLines={2}>{promo.description}</Text>
              )}
              <View style={styles.shopBtn}>
                <Text style={styles.shopBtnText}>Shop Now →</Text>
              </View>
            </View>
            {/* Decorative circles */}
            <View style={[styles.deco1, { backgroundColor: 'rgba(255,255,255,0.15)' }]} />
            <View style={[styles.deco2, { backgroundColor: 'rgba(255,255,255,0.1)' }]} />
          </Pressable>
        ))}
      </ScrollView>
      {/* Dots */}
      {promotions.length > 1 && (
        <View style={styles.dots}>
          {promotions.map((_, i) => (
            <View
              key={i}
              style={[
                styles.dot,
                { backgroundColor: i === current ? '#fff' : 'rgba(255,255,255,0.4)', width: i === current ? 16 : 6 },
              ]}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { marginBottom: Spacing.three },
  scrollContent: { paddingHorizontal: Spacing.three, gap: 12 },
  card: {
    height: 160,
    borderRadius: BorderRadius.xl,
    padding: Spacing.three,
    overflow: 'hidden',
    flexDirection: 'row',
    alignItems: 'center',
  },
  discountCircle: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center', justifyContent: 'center',
    marginRight: Spacing.three,
  },
  discountNum: { color: '#fff', fontSize: 26, fontWeight: '900', lineHeight: 30 },
  discountOff: { color: '#fff', fontSize: 13, fontWeight: '800' },
  cardContent: { flex: 1 },
  promoTitle: { color: '#fff', fontSize: 18, fontWeight: '900', lineHeight: 24 },
  promoDesc: { color: 'rgba(255,255,255,0.85)', fontSize: 12, marginTop: 4, lineHeight: 17 },
  shopBtn: {
    marginTop: 10,
    backgroundColor: 'rgba(255,255,255,0.25)',
    alignSelf: 'flex-start',
    paddingHorizontal: 12, paddingVertical: 5,
    borderRadius: BorderRadius.full,
  },
  shopBtnText: { color: '#fff', fontWeight: '700', fontSize: 12 },
  deco1: { position: 'absolute', width: 120, height: 120, borderRadius: 60, top: -30, right: -20 },
  deco2: { position: 'absolute', width: 80, height: 80, borderRadius: 40, bottom: -20, right: 60 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 5, marginTop: 10 },
  dot: { height: 6, borderRadius: 3, backgroundColor: '#fff' },
});
