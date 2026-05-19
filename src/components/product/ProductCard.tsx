import React from 'react';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { Colors, BorderRadius, Spacing } from '@/constants/theme';
import { StockBadge } from '@/components/inventory/StockBadge';

interface ProductCardProps {
  id: string;
  name: string;
  category: string;
  basePrice: number;
  imageUrl?: string | null;
  lowestStock?: number;
  stockStatus?: 'in_stock' | 'low_stock' | 'out_of_stock' | 'pre_order';
  discountPercent?: number | null;
  onPress: () => void;
}

export function ProductCard({
  name, category, basePrice, imageUrl, lowestStock,
  stockStatus = 'in_stock', discountPercent, onPress,
}: ProductCardProps) {
  const scheme = useColorScheme() ?? 'light';
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const discountedPrice = discountPercent ? basePrice * (1 - discountPercent / 100) : null;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.card, shadowColor: colors.shadow, opacity: pressed ? 0.93 : 1 },
      ]}>
      {/* Image section — overflow hidden only here, not on the whole card */}
      <View style={styles.imageWrap}>
        <Image
          source={imageUrl ? { uri: imageUrl } : require('@/assets/images/react-logo.png')}
          style={styles.image}
          contentFit="cover"
        />
        {stockStatus === 'out_of_stock' && (
          <View style={styles.outOfStockOverlay}>
            <Text style={styles.outOfStockText}>Out of Stock</Text>
          </View>
        )}
      </View>

      {/* Info section — badge lives here, safe from overflow:hidden */}
      <View style={styles.info}>
        <Text style={{ color: 'red', fontSize: 10 }}>dp={String(discountPercent ?? 'none')}</Text>
        {discountPercent ? (
          <View style={styles.discountBadge}>
            <Text style={styles.discountText}>-{discountPercent}% OFF</Text>
          </View>
        ) : null}
        <Text style={[styles.category, { color: colors.primary }]}>{category}</Text>
        <Text style={[styles.name, { color: colors.text }]} numberOfLines={2}>{name}</Text>
        <View style={styles.footer}>
          <View>
            {discountedPrice ? (
              <View>
                <Text style={[styles.originalPrice, { color: colors.textSecondary }]}>
                  ${basePrice.toFixed(2)}
                </Text>
                <Text style={[styles.price, { color: colors.primary }]}>
                  ${discountedPrice.toFixed(2)}
                </Text>
              </View>
            ) : (
              <Text style={[styles.price, { color: colors.primary }]}>${basePrice.toFixed(2)}</Text>
            )}
          </View>
          <StockBadge status={stockStatus} size="sm" />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 4,
    flex: 1,
    margin: 4,
  },
  imageWrap: {
    width: '100%',
    aspectRatio: 1,
    position: 'relative',
    overflow: 'hidden',
  },
  image: { width: '100%', height: '100%' },
  outOfStockOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center', justifyContent: 'center',
  },
  outOfStockText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  info: { padding: Spacing.two },
  discountBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#FF6B35',
    borderRadius: BorderRadius.full,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginBottom: 4,
  },
  discountText: { color: '#fff', fontSize: 11, fontWeight: '800' },
  category: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8 },
  name: { fontSize: 13, fontWeight: '700', marginTop: 3, lineHeight: 18 },
  footer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 6 },
  price: { fontSize: 15, fontWeight: '800' },
  originalPrice: { fontSize: 11, textDecorationLine: 'line-through' },
});
