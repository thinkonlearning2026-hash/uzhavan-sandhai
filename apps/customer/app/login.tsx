import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,

  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Image,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useAuth } from '../lib/auth-context';
import { ApiError } from '../lib/api';
import { colors, radius, shadow, createStyles, useTheme } from '../constants/theme';

const PHONE_REGEX = /^[6-9]\d{9}$/;

export default function LoginScreen() {
  useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  const { requestOtp, verifyOtp } = useAuth();
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  // Only ever set outside production, when there's no real SMS provider —
  // see AuthService.requestOtp.
  const [devCode, setDevCode] = useState<string | null>(null);

  // The server allows one code every 30 seconds.
  const [wait, setWait] = useState(0);
  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const sendOtp = async () => {
    setError('');
    if (!PHONE_REGEX.test(phone)) {
      setError('Enter a valid 10-digit Indian mobile number (starts 6-9).');
      return;
    }
    setLoading(true);
    try {
      const { devCode: dc } = await requestOtp(phone);
      setStep('otp');
      setWait(30);
      if (dc) {
        setDevCode(dc);
        setCode(dc);
      } else {
        setDevCode(null);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send OTP. Try again.');
    } finally {
      setLoading(false);
    }
  };

  const confirmOtp = async () => {
    setError('');
    if (code.length !== 6) {
      setError('Enter the 6-digit code.');
      return;
    }
    setLoading(true);
    try {
      await verifyOtp(phone, code);
      if (returnTo) {
        router.replace(returnTo as any);
      } else if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/(tabs)');
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Invalid code. Try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={[styles.wrap, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 24 }]}>
        <Pressable
          style={styles.closeBtn}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
        >
          <Ionicons name="close" size={22} color={colors.text} />
        </Pressable>

        <Image
          source={require('../assets/brand/logo.png')}
          style={styles.logo}
          resizeMode="contain"
        />
        <Text style={styles.tagline}>Groceries delivered in 10 minutes</Text>

        <View style={styles.card}>
          {step === 'phone' ? (
            <>
              <Text style={styles.label}>Enter your mobile number</Text>
              <View style={styles.inputRow}>
                <Text style={styles.prefix}>+91</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="number-pad"
                  maxLength={10}
                  placeholder="98765 43210"
                  placeholderTextColor={colors.textMuted}
                  value={phone}
                  onChangeText={(t) => setPhone(t.replace(/\D/g, ''))}
                />
              </View>
              {!!error && <Text style={styles.error}>{error}</Text>}
              <Pressable style={styles.cta} onPress={sendOtp} disabled={loading}>
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.ctaText}>Send OTP</Text>
                )}
              </Pressable>
            </>
          ) : (
            <>
              <Text style={styles.label}>Enter the OTP sent to +91 {phone}</Text>
              {devCode && (
                <Text style={styles.hint}>
                  No SMS service connected yet — your code ({devCode}) has been filled in below.
                </Text>
              )}
              <TextInput
                style={styles.otpInput}
                keyboardType="number-pad"
                maxLength={6}
                placeholder="••••••"
                placeholderTextColor={colors.textMuted}
                value={code}
                onChangeText={(t) => setCode(t.replace(/\D/g, ''))}
              />
              {!!error && <Text style={styles.error}>{error}</Text>}
              <Pressable style={styles.cta} onPress={confirmOtp} disabled={loading}>
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.ctaText}>Verify &amp; Continue</Text>
                )}
              </Pressable>
              <Pressable onPress={sendOtp} disabled={wait > 0 || loading} style={{ marginTop: 14 }}>
                <Text style={[styles.changeNumber, wait > 0 && { opacity: 0.5 }]}>
                  {wait > 0 ? `Resend code in ${wait}s` : 'Resend code'}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setCode('');
                  setError('');
                  setStep('phone');
                  setDevCode(null);
                }}
                style={{ marginTop: 14 }}
              >
                <Text style={styles.changeNumber}>Change number</Text>
              </Pressable>
            </>
          )}
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = createStyles(() => ({
  wrap: { flex: 1, padding: 24, paddingTop: 40 },
  closeBtn: { alignSelf: 'flex-end' },
  logo: { width: 160, height: 80, marginTop: 20, alignSelf: 'center' },
  brand: { fontSize: 26, fontWeight: '800', color: colors.onPrimaryLight },
  tagline: { color: colors.textMuted, marginTop: 6, marginBottom: 30 },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, padding: 20, ...shadow },
  label: { fontWeight: '700', color: colors.text, marginBottom: 12 },
  hint: { color: colors.textMuted, fontSize: 12, marginBottom: 14 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    height: 50,
  },
  prefix: { fontWeight: '700', color: colors.text, marginRight: 8 },
  input: { flex: 1, fontSize: 16, color: colors.text },
  otpInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    height: 50,
    fontSize: 20,
    letterSpacing: 8,
    color: colors.text,
  },
  error: { color: colors.danger, marginTop: 10, fontSize: 12 },
  cta: {
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
  },
  ctaText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  changeNumber: { color: colors.primaryText, textAlign: 'center', fontWeight: '600' },
}));
