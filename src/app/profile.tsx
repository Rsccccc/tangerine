import { Button } from '@/components/ui/Button';
import { BorderRadius, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { pickAndEncodeImage } from '@/lib/imageUtils';
import { supabase } from '@/lib/supabase';
import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Animated,
    Image, KeyboardAvoidingView,
    Modal, Platform, Pressable, ScrollView,
    StyleSheet, Text, TextInput, View
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const C = {
  bg: '#fffec5', amber: '#fdb352', deep: '#e8830a',
  text: '#2C2000', muted: '#7A6A40', white: '#ffffff',
  border: '#f0dc6e', card: '#ffffff',
};

function roleColor(role: string) {
  if (role === 'owner') return '#7C3AED';
  if (role === 'admin') return '#059669';
  return C.amber;
}
function roleLabel(role: string) {
  if (role === 'owner') return 'Owner';
  if (role === 'admin') return 'Admin';
  return 'Customer';
}

export default function ProfileScreen() {
  const { user, logout, updateAvatar, refreshUser } = useAuth();
  const insets = useSafeAreaInsets();
  const [uploading, setUploading] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [settingUsername,    setSettingUsername]    = useState('');
  const [settingName,        setSettingName]        = useState('');
  const [settingEmail,       setSettingEmail]       = useState('');
  const [settingPhone,       setSettingPhone]       = useState('');
  const [settingAddress,     setSettingAddress]     = useState('');
  const [settingCurrentPass, setSettingCurrentPass] = useState('');
  const [settingPass,        setSettingPass]        = useState('');
  const [saving,             setSaving]             = useState(false);
  const [saveMsg,            setSaveMsg]            = useState<string | null>(null);

  const slideAnim = useRef(new Animated.Value(600)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (showSettings) {
      // Reset values before animating in
      slideAnim.setValue(600);
      fadeAnim.setValue(0);
      
      // Animate in
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.spring(slideAnim, {
          toValue: 0,
          damping: 20,
          stiffness: 90,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [showSettings, slideAnim, fadeAnim]);

  const openSettings = () => {
    setSettingUsername(user?.username ?? '');
    setSettingName(user?.display_name ?? '');
    setSettingEmail(user?.email ?? '');
    setSettingPhone(user?.phone ?? '');
    setSettingAddress(user?.address ?? '');
    setSettingCurrentPass('');
    setSettingPass('');
    setSaveMsg(null);
    setShowSettings(true);
  };

  const closeSettings = () => {
    // Animate out
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 150,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 600,
        duration: 150,
        useNativeDriver: true,
      }),
    ]).start(() => {
      // Close modal after animation completes
      setShowSettings(false);
    });
  };

  const handleSaveSettings = async () => {
    if (!user) return;
    if (!settingUsername.trim()) { setSaveMsg('Username cannot be empty.'); return; }
    if (!settingName.trim()) { setSaveMsg('Display name cannot be empty.'); return; }
    if (settingPass && !settingCurrentPass) {
      setSaveMsg('Enter your current password to set a new one.');
      return;
    }
    setSaving(true);
    setSaveMsg(null);

    // If changing password, verify current password via existing fn_authenticate
    if (settingPass) {
      const { data: authCheck } = await supabase.rpc('fn_authenticate', {
        p_identifier: user.username,
        p_password:   settingCurrentPass,
      });
      if (!authCheck?.[0]?.id) {
        setSaveMsg('Incorrect current password.');
        setSaving(false);
        return;
      }
    }

    // Update profile (7-param version with phone and address)
    const { error } = await supabase.rpc('fn_update_profile', {
      p_user_id:      user.id,
      p_username:     settingUsername.trim(),
      p_display_name: settingName.trim(),
      p_email:        settingEmail.trim(),
      p_phone:        settingPhone.trim() || null,
      p_address:      settingAddress.trim() || null,
      p_new_password: settingPass || null,
    });
    setSaving(false);
    if (error) {
      setSaveMsg('Error: ' + error.message);
    } else {
      await refreshUser();
      setSaveMsg('Saved successfully!');
      setTimeout(() => closeSettings(), 800);
    }
  };

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  const handleChangePhoto = async () => {
    setUploading(true);
    const base64 = await pickAndEncodeImage();
    if (!base64) { setUploading(false); return; }
    const { error } = await updateAvatar(base64);
    setUploading(false);
    // eslint-disable-next-line no-alert
    if (error) window.alert('Error: ' + error);
  };

  if (!user) {
    return (
      <View style={[S.root, S.center, { paddingTop: insets.top }]}>
        <View style={[S.avatarCircle, { backgroundColor: C.amber }]}>
          <Text style={S.avatarInitial}>?</Text>
        </View>
        <Text style={S.emptyTitle}>Not Signed In</Text>
        <Text style={S.emptySub}>Sign in to view your profile</Text>
        <Pressable onPress={() => router.push('/login')} style={S.signInBtn}>
          <Text style={S.signInTxt}>Sign In</Text>
        </Pressable>
      </View>
    );
  }

  const rc = roleColor(user.role);
  const rl = roleLabel(user.role);

  return (
    <>
    <ScrollView
      style={{ flex: 1, backgroundColor: C.bg }}
      contentContainerStyle={[S.scroll, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 40 }]}>

      {/* ── Back button ─────────────────────────────────────── */}
      <Pressable onPress={() => router.replace('/')} style={S.backBtn}>
        <Text style={S.backTxt}>‹ Back</Text>
      </Pressable>

      {/* ── Hero card ───────────────────────────────────────── */}
      <View style={S.hero}>
        {/* Avatar with tap-to-change */}
        <Pressable onPress={handleChangePhoto} style={S.avatarWrap} disabled={uploading}>
          {user.avatar_url ? (
            <Image source={{ uri: user.avatar_url }} style={S.avatarImg} resizeMode="cover" />
          ) : (
            <View style={[S.avatarCircle, { backgroundColor: rc }]}>
              <Text style={S.avatarInitial}>{user.display_name?.[0]?.toUpperCase() ?? 'U'}</Text>
            </View>
          )}
          {/* Overlay */}
          <View style={S.avatarOverlay}>
            {uploading
              ? <ActivityIndicator color={C.white} size="small" />
              : <Text style={S.avatarOverlayTxt}>Change</Text>}
          </View>
        </Pressable>

        <Text style={S.displayName}>{user.display_name}</Text>
        <Text style={S.username}>@{user.username}</Text>
        {user.email && <Text style={S.email}>{user.email}</Text>}

        <View style={[S.roleBadge, { backgroundColor: rc + '20', borderColor: rc }]}>
          <Text style={[S.roleText, { color: rc }]}>{rl}</Text>
        </View>
      </View>

      {/* ── Account section ─────────────────────────────────── */}
      <View style={S.section}>
        <Text style={S.sectionTitle}>Account</Text>
        <MenuItem label="My Orders"    onPress={() => router.push('/orders')} />
        <MenuItem label="Account Settings" onPress={openSettings} />
        <MenuItem label="Wishlist"     onPress={() => router.push('/wishlist')} />

        {(user.role === 'admin' || user.role === 'owner') && (
          <>
            <View style={S.divider} />
            <MenuItem label="Admin Dashboard" onPress={() => router.push('/admin')} accent={rc} />
          </>
        )}
      </View>

      {/* ── Support section ─────────────────────────────────── */}
      <View style={S.section}>
        <Text style={S.sectionTitle}>Support</Text>
        <MenuItem label="Contact Us"    onPress={() => {}} />
        <MenuItem label="Help & FAQ"    onPress={() => {}} />
        <MenuItem label="Terms of Service" onPress={() => {}} />
      </View>

      <Button
        title="Sign Out"
        variant="danger"
        onPress={handleLogout}
        fullWidth
        style={{ marginTop: Spacing.two }}
      />
    </ScrollView>

    {/* ── Settings modal ───────────────────────────────────────────── */}
    <Modal
      visible={showSettings}
      transparent
      animationType="none"
      onRequestClose={closeSettings}
    >
      <Animated.View style={[S.backdrop, { opacity: fadeAnim }]}>
        <Pressable style={{ flex: 1 }} onPress={closeSettings} />
      </Animated.View>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={S.sheetContainer}
        pointerEvents="box-none"
      >
        <Animated.View style={[S.sheet, { transform: [{ translateY: slideAnim }] }]}>
        {/* Header */}
        <View style={S.sheetHeader}>
          <Text style={S.sheetTitle}>Settings</Text>
          <Pressable onPress={closeSettings}>
            <Text style={S.sheetClose}>Done</Text>
          </Pressable>
        </View>

        {/* Fields */}
        <View style={S.sheetBody}>
          <Text style={S.fieldLabel}>Username</Text>
          <TextInput
            style={S.fieldInput}
            value={settingUsername}
            onChangeText={setSettingUsername}
            placeholder="Your username"
            placeholderTextColor={C.muted}
            autoCapitalize="none"
            autoCorrect={false}
          />

          <Text style={S.fieldLabel}>Full Name</Text>
          <TextInput
            style={S.fieldInput}
            value={settingName}
            onChangeText={setSettingName}
            placeholder="Your full name"
            placeholderTextColor={C.muted}
            autoCapitalize="words"
          />

          <Text style={S.fieldLabel}>Email</Text>
          <TextInput
            style={S.fieldInput}
            value={settingEmail}
            onChangeText={setSettingEmail}
            placeholder="your@email.com"
            placeholderTextColor={C.muted}
            keyboardType="email-address"
            autoCapitalize="none"
          />

          <Text style={S.fieldLabel}>Phone Number</Text>
          <TextInput
            style={S.fieldInput}
            value={settingPhone}
            onChangeText={setSettingPhone}
            placeholder="Your phone number"
            placeholderTextColor={C.muted}
            keyboardType="phone-pad"
          />

          <Text style={S.fieldLabel}>Address</Text>
          <TextInput
            style={[S.fieldInput, { minHeight: 60 }]}
            value={settingAddress}
            onChangeText={setSettingAddress}
            placeholder="Your delivery address"
            placeholderTextColor={C.muted}
            multiline
            numberOfLines={3}
            textAlignVertical="top"
          />

          <Text style={S.fieldLabel}>Current Password</Text>
          <TextInput
            style={S.fieldInput}
            value={settingCurrentPass}
            onChangeText={setSettingCurrentPass}
            placeholder="Required to change password"
            placeholderTextColor={C.muted}
            secureTextEntry
          />

          <Text style={S.fieldLabel}>New Password</Text>
          <TextInput
            style={S.fieldInput}
            value={settingPass}
            onChangeText={setSettingPass}
            placeholder="Leave blank to keep current"
            placeholderTextColor={C.muted}
            secureTextEntry
          />

          {saveMsg && (
            <Text style={[
              S.saveMsg,
              { color: saveMsg.startsWith('Saved') ? C.deep : '#C62828' }
            ]}>
              {saveMsg}
            </Text>
          )}

          <Pressable
            style={[S.saveBtn, saving && { opacity: 0.7 }]}
            onPress={handleSaveSettings}
            disabled={saving}
          >
            {saving
              ? <ActivityIndicator color={C.white} />
              : <Text style={S.saveBtnTxt}>Save Changes</Text>}
          </Pressable>
        </View>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
    </>
  );
}

function MenuItem({ label, onPress, accent }: { label: string; onPress: () => void; accent?: string }) {
  return (
    <Pressable onPress={onPress}
      style={({ pressed }) => [S.menuItem, pressed && { backgroundColor: '#fff8d0' }]}>
      <Text style={[S.menuLabel, accent ? { color: accent } : {}]}>{label}</Text>
      <Text style={{ color: C.muted, fontSize: 18 }}>›</Text>
    </Pressable>
  );
}

const S = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  center: { alignItems: 'center', justifyContent: 'center', flex: 1 },
  scroll: { padding: Spacing.three, gap: Spacing.two },

  backBtn: { alignSelf: 'flex-start', marginBottom: 4 },
  backTxt: { fontSize: 16, fontWeight: '700', color: C.deep },

  // Hero
  hero: {
    backgroundColor: C.card, borderRadius: BorderRadius.xl,
    padding: Spacing.four, alignItems: 'center', gap: 8,
    borderWidth: 1, borderColor: C.border,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07, shadowRadius: 8, elevation: 3,
  },

  // Avatar
  avatarWrap: { width: 100, height: 100, borderRadius: 50, overflow: 'hidden', position: 'relative' },
  avatarImg: { width: 100, height: 100 },
  avatarCircle: {
    width: 100, height: 100, borderRadius: 50,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarInitial: { fontSize: 42, color: C.white, fontWeight: '800' },
  avatarOverlay: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: 'rgba(0,0,0,0.45)', paddingVertical: 4,
    alignItems: 'center',
  },
  avatarOverlayTxt: { color: C.white, fontSize: 11, fontWeight: '700' },

  displayName: { fontSize: 22, fontWeight: '800', color: C.text, marginTop: 4 },
  username: { fontSize: 14, color: C.muted },
  email: { fontSize: 13, color: C.muted },
  roleBadge: {
    borderRadius: BorderRadius.full, borderWidth: 1.5,
    paddingHorizontal: 14, paddingVertical: 4, marginTop: 4,
  },
  roleText: { fontSize: 13, fontWeight: '700' },

  // Sections
  section: {
    backgroundColor: C.card, borderRadius: BorderRadius.lg,
    borderWidth: 1, borderColor: C.border, overflow: 'hidden',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05, shadowRadius: 6, elevation: 2,
  },
  sectionTitle: {
    fontSize: 11, fontWeight: '700', textTransform: 'uppercase',
    letterSpacing: 1, color: C.muted,
    paddingHorizontal: Spacing.three, paddingTop: 12, paddingBottom: 4,
  },
  menuItem: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: Spacing.three, paddingVertical: 14,
  },
  menuLabel: { fontSize: 15, fontWeight: '500', color: C.text },
  divider: { height: 1, backgroundColor: C.border, marginHorizontal: Spacing.three },

  // Empty / not signed in
  emptyTitle: { fontSize: 22, fontWeight: '800', color: C.text, marginTop: 16 },
  emptySub: { fontSize: 14, color: C.muted, marginTop: 4, marginBottom: 20 },
  signInBtn: {
    backgroundColor: C.amber, borderRadius: BorderRadius.full,
    paddingHorizontal: 32, paddingVertical: 12,
  },
  signInTxt: { color: C.white, fontWeight: '800', fontSize: 15 },

  // ── Settings modal ────────────────────────────────────────────────────────
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  sheetContainer: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: C.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: 'hidden',
    maxHeight: '85%',
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: C.amber,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  sheetTitle: { fontSize: 16, fontWeight: '900', color: C.white, letterSpacing: 0.5 },
  sheetClose: { fontSize: 14, fontWeight: '700', color: C.white },
  sheetBody: {
    padding: 20, gap: 6,
    paddingBottom: 32,
  },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: C.muted, textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 8 },
  fieldInput: {
    borderWidth: 1.5, borderColor: C.border, borderRadius: BorderRadius.md,
    paddingHorizontal: 14, paddingVertical: 10,
    fontSize: 15, color: C.text, backgroundColor: '#fffff5',
  },
  saveMsg: { fontSize: 13, fontWeight: '600', textAlign: 'center', marginTop: 4 },
  saveBtn: {
    backgroundColor: C.deep, borderRadius: BorderRadius.full,
    paddingVertical: 14, alignItems: 'center', marginTop: 12,
  },
  saveBtnTxt: { color: C.white, fontWeight: '800', fontSize: 15 },
});
