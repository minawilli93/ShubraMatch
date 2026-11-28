import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { View, StyleSheet, I18nManager } from 'react-native';
import { AlertProvider } from '@/template';
import { MatchProvider } from '@/contexts/MatchContext';
import { theme } from '@/constants/theme';

// Layout is explicitly mirrored to remain consistent on Arabic and English devices.
I18nManager.allowRTL(false);
export default function RootLayout() {
  return <AlertProvider><SafeAreaProvider><MatchProvider><View style={styles.root}><StatusBar style="dark" /><Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.background } }} /></View></MatchProvider></SafeAreaProvider></AlertProvider>;
}
const styles = StyleSheet.create({ root: { flex: 1, direction: 'ltr', backgroundColor: theme.colors.background } });
