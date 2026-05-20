import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, useColorScheme, View } from 'react-native';

import { Colors } from '@/constants/theme';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { CartProvider } from '@/context/CartContext';
import { WishlistProvider } from '@/context/WishlistContext';
import { getItem } from '@/lib/storage';

const ONBOARDING_KEY = '@tangerine_onboarding_completed';

function AppNavigator() {
  const { loading } = useAuth();
  const scheme = useColorScheme() ?? 'light';
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const router = useRouter();
  
  const [onboardingChecked, setOnboardingChecked] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);

  useEffect(() => {
    checkOnboarding();
  }, []);

  const checkOnboarding = async () => {
    // Temporarily enable on web for testing
    // TODO: Change back to Platform.OS === 'web' to disable on web
    if (false) { // Changed from Platform.OS === 'web'
      setOnboardingChecked(true);
      return;
    }

    try {
      const completed = await getItem(ONBOARDING_KEY);
      if (!completed) {
        setShowOnboarding(true);
        router.replace('/onboarding');
      }
    } catch (error) {
      console.error('Error checking onboarding:', error);
    } finally {
      setOnboardingChecked(true);
    }
  };

  if (loading || !onboardingChecked) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator color="#fdb352" size="large" />
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      {/* Onboarding screen (mobile only) */}
      <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
      
      {/* Root redirect – just passes through to (tabs) */}
      <Stack.Screen name="index" />

      {/* Tab navigator – the actual app shell */}
      <Stack.Screen name="(tabs)" />

      {/* Auth screens – slide up as modals */}
      <Stack.Screen
        name="login"
        options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
      />
      <Stack.Screen
        name="register"
        options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
      />

      {/* Other screens */}
      <Stack.Screen name="product/[id]" />
      <Stack.Screen name="checkout" />
      <Stack.Screen name="wishlist" />
      <Stack.Screen name="orders" />
      <Stack.Screen name="admin" />
    </Stack>
  );
}

export default function RootLayout() {
  const scheme = useColorScheme();
  return (
    <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
      <AuthProvider>
        <CartProvider>
          <WishlistProvider>
            <AppNavigator />
          </WishlistProvider>
        </CartProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fffec5',
  },
});
