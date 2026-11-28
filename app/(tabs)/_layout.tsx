import { Tabs } from 'expo-router';
import { View, ActivityIndicator, Text, StyleSheet } from 'react-native';
import { useMatch } from '@/hooks/useMatch';
import { AuthScreen } from '@/components/feature/AuthScreen';
import { SettingsScreen } from '@/components/feature/SettingsScreen';
import { MatchTabBar } from '@/components/layout/MatchTabBar';
import { theme as t } from '@/constants/theme';
export default function TabLayout() {
  const { ready, user } = useMatch();
  if (!ready) return <View style={s.loading}><ActivityIndicator color={t.colors.primary} size="large" /><Text style={s.text}>بنجهّز الملعب...</Text></View>;
  if (!user) return <AuthScreen />;
  if (user.mustChange) return <SettingsScreen required />;
  return <Tabs tabBar={props => <MatchTabBar {...props} />} screenOptions={{ headerShown: false, tabBarActiveTintColor: t.colors.primary, tabBarInactiveTintColor: t.colors.subtle }}><Tabs.Screen name="index" options={{ title: 'المباراة' }} /><Tabs.Screen name="players" options={{ title: 'اللاعبون' }} /><Tabs.Screen name="admin" options={{ title: 'الإدارة', href: user.admin ? undefined : null }} /><Tabs.Screen name="settings" options={{ title: 'حسابي' }} /></Tabs>;
}
const s = StyleSheet.create({ loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: t.spacing.md, backgroundColor: t.colors.background }, text: { color: t.colors.primary, fontSize: t.font.body } });
