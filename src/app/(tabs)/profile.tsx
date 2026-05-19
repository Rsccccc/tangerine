import { Button } from '@/components/ui/Button';
import { BorderRadius, Colors, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function ProfileScreen() {
  const { user, logout } = useAuth();
  const scheme = useColorScheme() ?? 'light';
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const insets = useSafeAreaInsets();

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  if (!user) {
    return (
      <View style={[styles.root, styles.centered, { backgroundColor: colors.background, paddingTop: insets.top }]}>
        <Text style={[styles.title, { color: colors.text }]}>Not Signed In</Text>
        <Button title="Sign In" onPress={() => router.push('/login')} style={{ marginTop: Spacing.two }} />
      </View>
    );
  }

  const roleColor = user.role === 'owner' ? '#7C3AED' : user.role === 'admin' ? '#059669' : colors.primary;
  const roleLabel = user.role === 'owner' ? 'Owner' : user.role === 'admin' ? 'Admin' : 'Customer';

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40 }]}>
      {/* Avatar */}
      <View style={[styles.hero, { backgroundColor: colors.card }]}>
        <View style={[styles.avatar, { backgroundColor: roleColor }]}>
          <Text style={styles.avatarText}>{user.username?.[0]?.toUpperCase() ?? 'U'}</Text>
        </View>
        <Text style={[styles.displayName, { color: colors.text }]}>{user.username}</Text>
        <Text style={[styles.username, { color: colors.textSecondary }]}>@{user.username}</Text>
        <View style={[styles.roleBadge, { backgroundColor: roleColor + '20', borderColor: roleColor }]}>
          <Text style={[styles.roleText, { color: roleColor }]}>{roleLabel}</Text>
        </View>
      </View>

      {/* Actions */}
      <View style={[styles.section, { backgroundColor: colors.card, shadowColor: colors.shadow }]}>
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>Account</Text>

        <MenuItem label="My Orders" onPress={() => router.push('/orders')} colors={colors} />
        <MenuItem label="Account Settings" onPress={() => router.push('/profile')} colors={colors} />
        <MenuItem label="Wishlist" onPress={() => router.push('/wishlist')} colors={colors} />

        {(user.role === 'admin' || user.role === 'owner') && (
          <>
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <MenuItem
              label="Admin Dashboard"
              onPress={() => router.push('/admin')}
              colors={colors}
              accent={roleColor}
            />
          </>
        )}
      </View>

      <View style={[styles.section, { backgroundColor: colors.card, shadowColor: colors.shadow }]}>
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>Support</Text>
        <MenuItem label="Contact Us" onPress={() => { }} colors={colors} />
        <MenuItem label="Help & FAQ" onPress={() => { }} colors={colors} />
        <MenuItem label="Terms of Service" onPress={() => { }} colors={colors} />
      </View>

      <Button
        title="Sign Out"
        variant="danger"
        onPress={handleLogout}
        fullWidth
        style={{ marginHorizontal: Spacing.three, marginTop: Spacing.two }}
      />
    </ScrollView>
  );
}

function MenuItem({
  label, onPress, colors, accent,
}: { label: string; onPress: () => void; colors: any; accent?: string }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.menuItem, { backgroundColor: pressed ? colors.backgroundElement : 'transparent' }]}>
      <Text style={[styles.menuLabel, { color: accent ?? colors.text }]}>{label}</Text>
      <Text style={{ color: colors.textSecondary }}>›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  centered: { alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: Spacing.three, gap: Spacing.two },
  hero: { borderRadius: BorderRadius.xl, padding: Spacing.four, alignItems: 'center', gap: 8 },
  avatar: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 36, color: '#fff', fontWeight: '800' },
  displayName: { fontSize: 22, fontWeight: '800' },
  username: { fontSize: 14 },
  roleBadge: { borderRadius: BorderRadius.full, borderWidth: 1.5, paddingHorizontal: 12, paddingVertical: 4 },
  roleText: { fontSize: 13, fontWeight: '700' },
  title: { fontSize: 22, fontWeight: '800', marginTop: Spacing.two },
  section: {
    borderRadius: BorderRadius.lg,
    shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 8, elevation: 2,
    overflow: 'hidden',
  },
  sectionTitle: { fontSize: 12, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.8, paddingHorizontal: Spacing.three, paddingTop: Spacing.two },
  menuItem: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: Spacing.three, paddingVertical: 14,
  },
  menuLabel: { fontSize: 15, fontWeight: '500' },
  divider: { height: 1, marginHorizontal: Spacing.three },
});
