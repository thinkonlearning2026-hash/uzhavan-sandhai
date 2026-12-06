import React from 'react';
import { View, Text, Pressable } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, radius, spacing, createStyles } from '../constants/theme';

interface Props {
  children: React.ReactNode;
}
interface State {
  hasError: boolean;
}

// Catches render crashes anywhere below it in the tree. Without this, a
// crash in production either shows nothing (a blank white screen) or,
// worse, whatever raw error output the platform defaults to. In dev,
// Expo's own LogBox still takes over first (by design — that's the
// developer-facing tool), but this is what a real user sees in a real
// production build if something genuinely breaks: a plain apology and a
// reload button, never the error's own message or stack.
export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: unknown, info: unknown) {
    // Logged for developers only — never rendered.
    console.error('Unhandled error caught by ErrorBoundary', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.wrap}>
          <View style={styles.iconCircle}>
            <Ionicons name="alert-circle-outline" size={32} color={colors.danger} />
          </View>
          <Text style={styles.title}>Something went wrong</Text>
          <Text style={styles.message}>
            Please restart the app. If this keeps happening, let us know.
          </Text>
          <Pressable style={styles.retryBtn} onPress={() => this.setState({ hasError: false })}>
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      );
    }
    return this.props.children;
  }
}

const styles = createStyles(() => ({
  wrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing(8),
    gap: spacing(3),
    backgroundColor: colors.bg,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 18, fontWeight: '800', color: colors.text },
  message: { color: colors.textMuted, fontSize: 14, textAlign: 'center', maxWidth: 280 },
  retryBtn: {
    marginTop: spacing(2),
    paddingHorizontal: spacing(6),
    paddingVertical: spacing(3),
    backgroundColor: colors.primary,
    borderRadius: radius.pill,
  },
  retryText: { color: '#fff', fontWeight: '700', fontSize: 15 },
}));
