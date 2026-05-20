import { BorderRadius, Spacing } from '@/constants/theme';
import { setItem } from '@/lib/storage';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useRef, useState } from 'react';
import {
    Dimensions,
    FlatList,
    Image,
    Pressable,
    StyleSheet,
    Text,
    View,
    ViewToken
} from 'react-native';

const ONBOARDING_KEY = '@tangerine_onboarding_completed';const { width: SCREEN_WIDTH } = Dimensions.get('window');

const C = {
  bg: '#fffec5',
  amber: '#fdb352',
  deep: '#e8830a',
  text: '#2C2000',
  muted: '#7A6A40',
  white: '#ffffff',
};

interface OnboardingSlide {
  id: string;
  image: any;
  title: string;
  description: string;
}

const slides: OnboardingSlide[] = [
  {
    id: '1',
    image: require('@/assets/images/onboarding1.png'),
    title: 'Shopping with Discounts!',
    description: 'Enjoy amazing deals and affordable furniture pieces to style your home without overspending.',
  },
  {
    id: '2',
    image: require('@/assets/images/onboarding2.png'),
    title: 'Easy And Secure Payment!',
    description: 'Experience smooth checkout and secure payment options for fast and worry-free shopping.',
  },
  {
    id: '3',
    image: require('@/assets/images/onboarding3.png'),
    title: 'Fast Delivery Service!',
    description: 'Get your furniture delivered quickly and safely right to your doorstep with reliable delivery service.',
  },
];

export default function OnboardingScreen() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const flatListRef = useRef<FlatList>(null);

  const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    if (viewableItems.length > 0) {
      setCurrentIndex(viewableItems[0].index || 0);
    }
  }).current;

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 50,
  }).current;

  const handleNext = () => {
    if (currentIndex < slides.length - 1) {
      flatListRef.current?.scrollToIndex({ index: currentIndex + 1 });
    } else {
      handleGetStarted();
    }
  };

  const handleSkip = () => {
    handleGetStarted();
  };

  const handleGetStarted = async () => {
    // Mark onboarding as completed
    await setItem(ONBOARDING_KEY, 'true');
    // Navigate to home
    router.replace('/');
  };

  const renderSlide = ({ item }: { item: OnboardingSlide }) => (
    <View style={styles.slide}>
      <View style={styles.imageContainer}>
        <Image source={item.image} style={styles.image} resizeMode="contain" />
      </View>
      <View style={styles.content}>
        <Text style={styles.title}>{item.title}</Text>
        <Text style={styles.description}>{item.description}</Text>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <FlatList
        ref={flatListRef}
        data={slides}
        renderItem={renderSlide}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(item) => item.id}
        onViewableItemsChanged={onViewableItemsChanged}
        viewabilityConfig={viewabilityConfig}
        bounces={false}
      />

      {/* Pagination Dots */}
      <View style={styles.pagination}>
        {slides.map((_, index) => (
          <View
            key={index}
            style={[
              styles.dot,
              {
                backgroundColor: index === currentIndex ? C.amber : C.muted + '40',
                width: index === currentIndex ? 24 : 8,
              },
            ]}
          />
        ))}
      </View>

      {/* Bottom Actions */}
      <View style={styles.footer}>
        {currentIndex < slides.length - 1 ? (
          <>
            <Pressable onPress={handleSkip} style={styles.skipBtn}>
              <Text style={styles.skipText}>Skip</Text>
            </Pressable>
            <Pressable onPress={handleNext} style={{ borderRadius: BorderRadius.full, overflow: 'hidden' }}>
              <LinearGradient
                colors={[C.amber, C.deep]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.nextBtn}>
                <Text style={styles.nextText}>Next</Text>
              </LinearGradient>
            </Pressable>
          </>
        ) : (
          <Pressable onPress={handleGetStarted} style={{ flex: 1, borderRadius: BorderRadius.full, overflow: 'hidden' }}>
            <LinearGradient
              colors={[C.amber, C.deep]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.getStartedBtn}>
              <Text style={styles.getStartedText}>Get Started</Text>
            </LinearGradient>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: C.bg,
  },
  slide: {
    width: SCREEN_WIDTH,
    flex: 1,
    paddingTop: Spacing.six,
  },
  imageContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
  },
  image: {
    width: SCREEN_WIDTH * 0.8,
    height: SCREEN_WIDTH * 0.8,
    maxHeight: 400,
  },
  content: {
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.four,
  },
  title: {
    fontSize: 28,
    fontWeight: '900',
    color: C.text,
    textAlign: 'center',
    marginBottom: Spacing.two,
    letterSpacing: -0.5,
  },
  description: {
    fontSize: 15,
    color: C.muted,
    textAlign: 'center',
    lineHeight: 22,
    paddingHorizontal: Spacing.two,
  },
  pagination: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    paddingVertical: Spacing.three,
  },
  dot: {
    height: 8,
    borderRadius: 4,
  },
  footer: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.four,
    gap: Spacing.two,
  },
  skipBtn: {
    flex: 1,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: BorderRadius.full,
    borderWidth: 2,
    borderColor: C.amber,
  },
  skipText: {
    fontSize: 16,
    fontWeight: '700',
    color: C.amber,
  },
  nextBtn: {
    flex: 1,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nextText: {
    fontSize: 16,
    fontWeight: '700',
    color: C.white,
  },
  getStartedBtn: {
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  getStartedText: {
    fontSize: 16,
    fontWeight: '700',
    color: C.white,
  },
});
