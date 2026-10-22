import React, { useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Button } from '../components/Button';
import { useAuth } from '../context/AuthContext';
import { requestOtp } from '../api/rider';
import { ApiError } from '../api/client';
import { colors, radius, spacing, typography } from '../theme/theme';

type Step = 'phone' | 'otp';

export default function LoginScreen() {
  const { loginWithOtp, logout } = useAuth();
  const [step, setStep] = useState<Step>('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(false);
  // Only ever set outside production, when there's no real SMS provider —
  // see AuthService.requestOtp. Lets dev/staging logins work without
  // anyone having to go find the API server's own console window.
  const [devCode, setDevCode] = useState<string | null>(null);

  const handleRequestOtp = async () => {
    setError(null);
    if (!/^[6-9]\d{9}$/.test(phone)) {
      setError('Enter a valid 10-digit mobile number');
      return;
    }
    setLoading(true);
    try {
      const res = await requestOtp(phone);
      setStep('otp');
      setCooldown(true);
      setTimeout(() => setCooldown(false), 30000);
      if (res.devCode) {
        setDevCode(res.devCode);
        setCode(res.devCode);
      } else {
        setDevCode(null);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async () => {
    setError(null);
    if (code.length !== 6) {
      setError('Enter the 6-digit code');
      return;
    }
    setLoading(true);
    try {
      const user = await loginWithOtp(phone, code);
      if (user.role !== 'RIDER') {
        setError(
          'This account is not registered as a delivery rider yet. Ask an admin to add you as a rider, then log in again.',
        );
        await logout();
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Image
            source={require('../../assets/brand/logo.png')}
            style={styles.logo}
            resizeMode="contain"
          />
          <Text style={styles.subtitle}>Rider App</Text>
        </View>

        {step === 'phone' ? (
          <View style={styles.form}>
            <Text style={typography.h3}>Log in with your phone</Text>
            <Text style={styles.helper}>
              We'll send a one-time code to verify it's you.
            </Text>
            <View style={styles.phoneRow}>
              <Text style={styles.prefix}>+91</Text>
              <TextInput
                style={styles.input}
                placeholder="10-digit mobile number"
                keyboardType="number-pad"
                maxLength={10}
                value={phone}
                onChangeText={(t) => setPhone(t.replace(/[^0-9]/g, ''))}
              />
            </View>
            {error && <Text style={styles.error}>{error}</Text>}
            <Button title="Send OTP" onPress={handleRequestOtp} loading={loading} />
          </View>
        ) : (
          <View style={styles.form}>
            <Text style={typography.h3}>Enter the code</Text>
            <Text style={styles.helper}>Sent to +91 {phone}.</Text>
            {devCode && (
              <Text style={styles.devCodeNote}>
                No SMS service connected yet — your code ({devCode}) has been filled in below.
              </Text>
            )}
            <TextInput
              style={styles.otpInput}
              placeholder="6-digit code"
              keyboardType="number-pad"
              maxLength={6}
              value={code}
              onChangeText={(t) => setCode(t.replace(/[^0-9]/g, ''))}
            />
            {error && <Text style={styles.error}>{error}</Text>}
            <Button title="Verify & Continue" onPress={handleVerify} loading={loading} />
            <Button
              title={cooldown ? 'Resend available in 30s' : 'Resend OTP'}
              variant="outline"
              disabled={cooldown}
              onPress={handleRequestOtp}
              style={{ marginTop: spacing.sm }}
            />
            <Button
              title="Change number"
              variant="outline"
              onPress={() => {
                setStep('phone');
                setCode('');
                setError(null);
                setDevCode(null);
              }}
              style={{ marginTop: spacing.sm }}
            />
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.bg },
  container: { flexGrow: 1, padding: spacing.lg, justifyContent: 'center' },
  header: { alignItems: 'center', marginBottom: spacing.xl },
  logo: { width: 180, height: 90, marginBottom: spacing.md },
  subtitle: { ...typography.body, color: colors.textMuted, marginTop: 4 },
  form: { gap: spacing.md },
  helper: { ...typography.small, marginBottom: spacing.sm },
  devCodeNote: {
    ...typography.small,
    color: colors.primaryDark,
    backgroundColor: colors.primaryLight,
    borderRadius: radius.sm,
    padding: spacing.sm,
    marginBottom: spacing.sm,
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
  },
  prefix: { ...typography.bodyBold, marginRight: spacing.sm },
  input: { flex: 1, paddingVertical: 14, fontSize: 18 },
  otpInput: {
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: 14,
    fontSize: 22,
    letterSpacing: 8,
    textAlign: 'center',
  },
  error: { color: colors.danger, fontWeight: '600' },
});
