import React from 'react';
import { View, Text, Pressable, useColorScheme } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Slot, useRouter, usePathname } from 'expo-router';
import { BorderRadius } from '@/constants/theme';

// Exact same palette as explore.tsx (hard‑coded for simplicity)
const C = {
  bg: '#fffec5', amber: '#fdb352', deep: '#e8830a',
  text: '#2C2000', muted: '#7A6A40', white: '#ffffff',
  border: '#f0dc6e', card: '#ffffff', sidebar: '#fffdf0', input: '#fffff5',
};

const NAV_ITEMS = [
  { label: 'Dashboard',   route: '/admin' },
  { label: 'Products',    route: '/admin/products' },
  { label: 'Users',       route: '/admin/users' },
];

export default function AdminLayout() {
  const scheme = useColorScheme() ?? 'light';
  // Keep for possible future use of theme colors
  const router = useRouter();
  const pathname = usePathname();

  return (
    <View style={{ flex: 1, flexDirection: 'row' }}>
      {/* Persistent Sidebar */}
      <View style={{ width: 180, backgroundColor: C.sidebar, borderRightWidth: 1, borderRightColor: C.border, paddingTop: 12, paddingBottom: 20 }}>
        <LinearGradient colors={[C.amber, C.deep]} style={{ marginHorizontal: 12, marginBottom: 12, borderRadius: BorderRadius.lg, padding: 14 }}>
          <Text style={{ color: C.white, fontSize: 18, fontWeight: '900', letterSpacing: 0.5 }}>Tangerine</Text>
          <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 11, fontWeight: '600', marginTop: 2 }}>Admin</Text>
        </LinearGradient>
        {NAV_ITEMS.map(item => {
          const active = pathname === item.route || (item.route !== '/admin' && pathname.startsWith(item.route));
          return (
            <Pressable
              key={item.route}
              onPress={() => router.push(item.route as any)}
              style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderLeftWidth: 3, borderLeftColor: active ? C.deep : 'transparent', backgroundColor: active ? '#fff5d0' : 'transparent' }}
            >
              <Text style={{ flex: 1, fontSize: 13, fontWeight: active ? '700' : '500', color: active ? C.deep : C.text }}>{item.label}</Text>
              <Text style={{ fontSize: 16, color: C.deep }}>{'›'}</Text>
            </Pressable>
          );
        })}

        {/* Spacer */}
        <View style={{ flex: 1 }} />

        {/* Back button */}
        <Pressable
          onPress={() => router.push('/profile' as any)}
          style={{ flexDirection: 'row', alignItems: 'center', marginHorizontal: 12, marginBottom: 8, paddingVertical: 10, paddingHorizontal: 14, backgroundColor: C.border, borderRadius: BorderRadius.lg }}
        >
          <Text style={{ fontSize: 15, marginRight: 8, color: C.deep }}>{'‹'}</Text>
          <Text style={{ fontSize: 13, fontWeight: '700', color: C.deep }}>Back to Profile</Text>
        </Pressable>
      </View>

      {/* Main content area – nested admin routes */}
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <Slot />
      </View>
    </View>
  );
}
