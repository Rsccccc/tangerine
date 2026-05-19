import { BorderRadius, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
    Alert, Dimensions, Image, KeyboardAvoidingView, Platform,
    Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';

const { width: SCREEN_W } = Dimensions.get('window');
const IS_WIDE = SCREEN_W >= 700;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const LOGO = require('@/assets/images/Tangerine_Logo.png');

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

export default function RegisterScreen() {
  const { register } = useAuth();

  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [focused, setFocused] = useState<string | null>(null);

  const handleRegister = async () => {
    if (!fullName.trim() || !username.trim() || !email.trim() || !password.trim() || !confirmPassword.trim()) {
      Alert.alert('Error', 'Please fill all fields');
      return;
    }
    if (!EMAIL_REGEX.test(email.trim())) {
      Alert.alert('Error', 'Please enter a valid email address');
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert('Error', 'Passwords do not match');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Error', 'Password must be at least 6 characters');
      return;
    }
    if (username.toLowerCase() === 'owner') {
      Alert.alert('Error', 'This username is reserved');
      return;
    }
    setLoading(true);
    const result = await register(username.trim(), email.trim(), password, fullName.trim());
    setLoading(false);
    console.log('[Register result]', JSON.stringify(result));
    if (result.error) {
      Alert.alert('Registration Failed', result.error);
    } else {
      router.replace('/');
    }
  };

  const iField = (f: string) => [
    styles.input,
    { borderColor: focused === f ? B.amber : B.inputBorder },
  ];

  // ── Form panel ─────────────────────────────────────────────
  const Form = (
    <View style={styles.formPanel}>
      {!IS_WIDE && (
        <View style={styles.mobileLogo}>
          <Image source={LOGO} style={styles.logoImg} resizeMode="contain" />
          <Text style={styles.mobileBrand}>Tangerine</Text>
        </View>
      )}

      <Text style={styles.formTitle}>Create Account</Text>

      {/* Full Name */}
      <View style={styles.field}>
        <Text style={styles.label}>Full Name</Text>
        <TextInput
          style={iField('fullname')}
          value={fullName}
          onChangeText={setFullName}
          placeholder="Enter your full name"
          placeholderTextColor="#c8b870"
          autoCapitalize="words"
          autoCorrect={false}
          onFocus={() => setFocused('fullname')}
          onBlur={() => setFocused(null)}
        />
      </View>

      {/* Username */}
      <View style={styles.field}>
        <Text style={styles.label}>Username</Text>
        <TextInput
          style={iField('username')}
          value={username}
          onChangeText={setUsername}
          placeholder="Choose a username"
          placeholderTextColor="#c8b870"
          autoCapitalize="none"
          autoCorrect={false}
          onFocus={() => setFocused('username')}
          onBlur={() => setFocused(null)}
        />
      </View>

      {/* Email */}
      <View style={styles.field}>
        <Text style={styles.label}>Email</Text>
        <TextInput
          style={iField('email')}
          value={email}
          onChangeText={setEmail}
          placeholder="you@example.com"
          placeholderTextColor="#c8b870"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          onFocus={() => setFocused('email')}
          onBlur={() => setFocused(null)}
        />
      </View>

      {/* Password */}
      <View style={styles.field}>
        <Text style={styles.label}>Password</Text>
        <TextInput
          style={iField('pw')}
          value={password}
          onChangeText={setPassword}
          placeholder="Min. 6 characters"
          placeholderTextColor="#c8b870"
          secureTextEntry
          onFocus={() => setFocused('pw')}
          onBlur={() => setFocused(null)}
        />
      </View>

      {/* Confirm Password */}
      <View style={styles.field}>
        <Text style={styles.label}>Confirm Password</Text>
        <TextInput
          style={iField('confirm')}
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          placeholder="Repeat your password"
          placeholderTextColor="#c8b870"
          secureTextEntry
          onSubmitEditing={handleRegister}
          onFocus={() => setFocused('confirm')}
          onBlur={() => setFocused(null)}
        />
      </View>

      <Pressable
        onPress={handleRegister}
        disabled={loading}
        style={({ pressed }) => [{ opacity: pressed ? 0.85 : 1, borderRadius: BorderRadius.md, overflow: 'hidden', marginTop: 8, marginBottom: 16 }]}>
        <LinearGradient colors={[B.amber, B.deepOrange]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.submitGrad}>
          <Text style={styles.submitText}>{loading ? 'Creating account…' : 'Sign Up'}</Text>
        </LinearGradient>
      </Pressable>

      <Pressable onPress={() => router.replace('/login')} style={{ alignItems: 'center', marginBottom: 8 }}>
        <Text style={styles.altText}>
          Already have an account? <Text style={{ color: B.amber, fontWeight: '700' }}>Sign in</Text>
        </Text>
      </Pressable>

      <Pressable onPress={() => router.replace('/')} style={{ alignItems: 'center' }}>
        <Text style={{ fontSize: 13, color: B.textMuted, fontWeight: '500' }}>← Continue browsing</Text>
      </Pressable>
    </View>
  );

  // ── Brand panel ─────────────────────────────────────────────
  const Brand = (
  <LinearGradient colors={[B.amber, B.deepOrange]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.brandPanel}>
      <Text style={styles.brandTitle}>Join{'\n'}Tangerine!</Text>
      <Text style={styles.brandBody}>
        Create your account and unlock the full Tangerine experience — track orders, save favourites, and get exclusive deals.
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
  cardWide: { flexDirection: 'row', minHeight: 560 },

  formPanel: { flex: 1, backgroundColor: B.white, padding: 36, justifyContent: 'center' },
  mobileLogo: { alignItems: 'center', marginBottom: 20 },
  logoImg: { width: 72, height: 72, marginBottom: 6 },
  mobileBrand: { fontSize: 22, fontWeight: '900', color: B.amber, letterSpacing: -0.5 },
  formTitle: { fontSize: 26, fontWeight: '800', color: B.text, marginBottom: 24, letterSpacing: -0.3 },

  field: { marginBottom: 14 },
  label: { fontSize: 13, fontWeight: '600', color: B.textMuted, marginBottom: 6 },
  input: {
    backgroundColor: B.inputBg, borderRadius: 10, borderWidth: 1.5,
    paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: B.text,
  },
  pwInput: { flex: 1, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: B.text },

  submitGrad: { paddingVertical: 14, alignItems: 'center' },
  submitText: { color: B.white, fontSize: 16, fontWeight: '700', letterSpacing: 0.3 },

  altText: { fontSize: 13, color: B.textMuted },

  topLogo: { width: 600, height: 240 },

  brandPanel: { flex: 1, padding: 36, justifyContent: 'center', minHeight: 260 },
  brandTitle: { fontSize: 36, fontWeight: '900', color: B.white, lineHeight: 44, marginBottom: 14, letterSpacing: -0.5 },
  brandBody: { fontSize: 14, color: 'rgba(255,255,255,0.88)', lineHeight: 22 },
});
