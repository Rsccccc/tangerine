import { Modal } from '@/components/ui/Modal';
import { BorderRadius, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
    Image, KeyboardAvoidingView, Platform,
    Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View
} from 'react-native';


const LOGO = require('@/assets/images/Tangerine_Logo.png');

// Brand palette
const B = {
  lemon:       '#fffec5',
  amber:       '#fdb352',
  amberDark:   '#e89535',
  deepOrange:  '#ff8c00',
  text:        '#2C2000',
  textMuted:   '#7A6A40',
  inputBg:     '#fffff5',
  inputBorder: '#f0dc6e',
  white:       '#ffffff',
};

export default function LoginScreen() {
  const { login } = useAuth();
  const { width: SCREEN_W } = useWindowDimensions();
  const IS_WIDE = SCREEN_W >= 700;

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [focused, setFocused] = useState<string | null>(null);
  
  // Error modal
  const [errorModal, setErrorModal] = useState<{ title: string; message: string } | null>(null);

  const handleLogin = async () => {
    if (!identifier.trim() || !password.trim()) {
      setErrorModal({ title: 'Error', message: 'Please enter your username/email and password' });
      return;
    }
    setLoading(true);
    const { error } = await login(identifier.trim(), password);
    setLoading(false);
    
    if (error) {
      console.log('[LoginScreen] Login error:', error);
      setErrorModal({ title: 'Login Failed', message: error });
    } else {
      router.replace('/');
    }
  };

  const iField = (f: string) => [
    styles.input,
    { borderColor: focused === f ? B.amber : B.inputBorder },
  ];

  // ── Form (left/bottom panel) ────────────────────────────────
  const Form = (
    <View style={styles.formPanel}>
      {/* Logo + brand (mobile only – wide shows it in side panel) */}
      {!IS_WIDE && (
        <View style={styles.mobileLogo}>
          <Image source={LOGO} style={styles.logoImg} resizeMode="contain" />
          <Text style={styles.mobileBrand}>Tangerine</Text>
        </View>
      )}

      <Text style={styles.formTitle}>Sign In</Text>

      <View style={styles.field}>
        <Text style={styles.label}>Username or Email</Text>
        <TextInput
          style={iField('id')}
          value={identifier}
          onChangeText={setIdentifier}
          placeholder="Enter your username or email"
          placeholderTextColor="#c8b870"
          autoCapitalize="none"
          autoCorrect={false}
          onFocus={() => setFocused('id')}
          onBlur={() => setFocused(null)}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Password</Text>
        <TextInput
          style={iField('pw')}
          value={password}
          onChangeText={setPassword}
          placeholder="Enter your password"
          placeholderTextColor="#c8b870"
          secureTextEntry
          onSubmitEditing={handleLogin}
          onFocus={() => setFocused('pw')}
          onBlur={() => setFocused(null)}
        />
      </View>

      <Pressable style={styles.forgotRow} disabled>
        <Text style={styles.forgotText}>
          Forgot your <Text style={{ color: B.amber, fontWeight: '700' }}>password?</Text>
        </Text>
      </Pressable>

      <Pressable
        onPress={handleLogin}
        disabled={loading}
        style={({ pressed }) => [{ opacity: pressed ? 0.85 : 1, borderRadius: BorderRadius.md, overflow: 'hidden', marginBottom: 18 }]}>
        <LinearGradient colors={[B.amber, B.deepOrange]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.loginBtnGrad}>
          <Text style={styles.loginBtnText}>{loading ? 'Signing in…' : 'Login'}</Text>
        </LinearGradient>
      </Pressable>

      <Pressable onPress={() => router.replace('/register')} style={{ alignItems: 'center', marginBottom: 8 }}>
        <Text style={styles.altText}>
          Don't have an account? <Text style={{ color: B.amber, fontWeight: '700' }}>Sign up</Text>
        </Text>
      </Pressable>

      <Pressable onPress={() => router.replace('/')} style={{ alignItems: 'center' }}>
        <Text style={{ fontSize: 13, color: B.textMuted, fontWeight: '500' }}>← Continue browsing</Text>
      </Pressable>
    </View>
  );

  // ── Brand panel (right/top panel) ───────────────────────────
  const Brand = (
  <LinearGradient colors={[B.amber, B.deepOrange]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.brandPanel}>
      <Text style={styles.brandTitle}>Welcome{'\n'}Back!</Text>
      <Text style={styles.brandBody}>
        Sign in to your Tangerine account and continue shopping our premium collection — delivered to your door.
      </Text>
    </LinearGradient>
  );

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Image source={LOGO} style={styles.topLogo} resizeMode="contain" />
        <View style={[styles.card, IS_WIDE && styles.cardWide]}>
          {IS_WIDE ? <>{Form}{Brand}</> : <>{Brand}{Form}</>}
        </View>
      </ScrollView>

      {/* Error Modal */}
      <Modal
        visible={!!errorModal}
        onClose={() => setErrorModal(null)}
        title={errorModal?.title || 'Error'}
        scrollable={false}>
        <View style={{ gap: 16 }}>
          <Text style={styles.errorMessage}>{errorModal?.message}</Text>
          <Pressable
            onPress={() => setErrorModal(null)}
            style={styles.errorBtn}>
            <Text style={styles.errorBtnText}>OK</Text>
          </Pressable>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: B.lemon },
  scroll: { flexGrow: 1, alignItems: 'center', justifyContent: 'flex-start', paddingHorizontal: Spacing.three, paddingBottom: Spacing.three, paddingTop: 0 },

  card: {
    width: '100%', maxWidth: 860,
    borderRadius: BorderRadius.xl, overflow: 'hidden',
    shadowColor: B.amber, shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.25, shadowRadius: 32, elevation: 16,
  },
  cardWide: { flexDirection: 'row', minHeight: 480 },

  // Form panel
  formPanel: { flex: 1, backgroundColor: B.white, padding: 36, justifyContent: 'center' },
  mobileLogo: { alignItems: 'center', marginBottom: 20 },
  logoImg: { width: 72, height: 72, marginBottom: 6 },
  mobileBrand: { fontSize: 22, fontWeight: '900', color: B.amber, letterSpacing: -0.5 },
  formTitle: { fontSize: 26, fontWeight: '800', color: B.text, marginBottom: 28, letterSpacing: -0.3 },

  field: { marginBottom: 16 },
  label: { fontSize: 13, fontWeight: '600', color: B.textMuted, marginBottom: 6 },
  input: {
    backgroundColor: B.inputBg, borderRadius: 10, borderWidth: 1.5,
    paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: B.text,
  },

  forgotRow: { alignSelf: 'flex-start', marginBottom: 24 },
  forgotText: { fontSize: 13, color: B.textMuted },

  loginBtnGrad: { paddingVertical: 14, alignItems: 'center' },
  loginBtnText: { color: B.white, fontSize: 16, fontWeight: '700', letterSpacing: 0.3 },

  altText: { fontSize: 13, color: B.textMuted },

  topLogo: { width: 600, height: 240 },

  // Brand panel
  brandPanel: { flex: 1, padding: 36, justifyContent: 'center', alignItems: 'flex-start', minHeight: 260 },
  brandTitle: { fontSize: 36, fontWeight: '900', color: B.white, lineHeight: 44, marginBottom: 14, letterSpacing: -0.5 },
  brandBody: { fontSize: 14, color: 'rgba(255,255,255,0.88)', lineHeight: 22 },

  // Error modal
  errorMessage: { fontSize: 14, color: B.text, lineHeight: 22, whiteSpace: 'pre-line' },
  errorBtn: {
    backgroundColor: B.amber,
    borderRadius: BorderRadius.full,
    paddingVertical: 12,
    alignItems: 'center',
  },
  errorBtnText: { fontSize: 14, fontWeight: '700', color: B.white },
});
