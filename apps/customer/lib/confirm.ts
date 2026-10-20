import { Alert, Platform } from 'react-native';

// React Native's Alert.alert has no real implementation on react-native-web:
// it silently no-ops instead of showing any kind of dialog, which means a
// destructive action gated behind an Alert.alert confirmation (e.g. "are you
// sure you want to delete this?") can never actually run in the web preview
// -- the confirm button's onPress is simply never invoked. Route web through
// window.confirm instead so these flows work in both targets.
export function confirmAction(
  title: string,
  message: string,
  confirmLabel: string,
  onConfirm: () => void,
) {
  if (Platform.OS === 'web') {
    if (typeof window !== 'undefined' && window.confirm(`${title}\n\n${message}`)) {
      onConfirm();
    }
    return;
  }
  Alert.alert(title, message, [
    { text: 'Cancel', style: 'cancel' },
    { text: confirmLabel, style: 'destructive', onPress: onConfirm },
  ]);
}
