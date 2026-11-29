import { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Platform, Pressable, StatusBar as RNStatusBar, StyleSheet, Text, View } from 'react-native';
import LoginScreen from './src/screens/LoginScreen';
import RegisterScreen from './src/screens/RegisterScreen';
import WalletScreen from './src/screens/WalletScreen';
import FundScreen from './src/screens/FundScreen';
import RatesScreen from './src/screens/RatesScreen';
import { logout } from './src/api/endpoints';
import { clearSession, setOnExpired } from './src/api/session';
import Notice from './src/components/Notice';

const TABS = [
  { key: 'wallet', label: 'Wallet' },
  { key: 'fund', label: 'Add PLN' },
  { key: 'rates', label: 'Rates' },
];

export default function App() {
  // Logged-in user ({ email, expiresAt }) or null: then only the login screen is shown.
  const [user, setUser] = useState(null);
  const [expired, setExpired] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [tab, setTab] = useState('wallet');
  // Last wallet confirmed by the service, shared by both screens.
  const [wallet, setWallet] = useState(null);

  useEffect(() => {
    // The service answered 401: the token is missing or expired.
    setOnExpired(() => {
      setUser(null);
      setWallet(null);
      setExpired(true);
    });
  }, []);

  function onLoggedIn(u) {
    setExpired(false);
    setRegistering(false);
    setTab('wallet');
    setUser(u);
  }

  async function onLogout() {
    try {
      await logout();
    } catch {
      // the token is forgotten on the device anyway
    }
    clearSession();
    setUser(null);
    setWallet(null);
  }

  return (
    <View style={styles.app}>
      <View style={styles.header}>
        <Text style={styles.title}>Exchangeator</Text>
        {user ? (
          <Pressable onPress={onLogout} hitSlop={8}>
            <Text style={styles.logout}>{`${user.email} · Log out`}</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.body}>
        {!user ? (
          <>
            {expired && !registering ? (
              <View style={{ paddingHorizontal: 20 }}>
                <Notice tone="warning" title="Session ended">Please log in again.</Notice>
              </View>
            ) : null}
            {registering ? (
              <RegisterScreen onLoggedIn={onLoggedIn} onBack={() => setRegistering(false)} />
            ) : (
              <LoginScreen onLoggedIn={onLoggedIn} onRegister={() => setRegistering(true)} />
            )}
          </>
        ) : tab === 'wallet' ? (
          <WalletScreen wallet={wallet} onWallet={setWallet} />
        ) : tab === 'fund' ? (
          <FundScreen onWallet={setWallet} />
        ) : (
          <RatesScreen />
        )}
      </View>

      {user ? (
        <View style={styles.tabs}>
          {TABS.map((t) => (
            <Pressable key={t.key} style={styles.tab} onPress={() => setTab(t.key)}>
              <Text style={[styles.tabText, tab === t.key ? styles.tabActive : null]}>{t.label}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      <StatusBar style="dark" />
    </View>
  );
}

const styles = StyleSheet.create({
  app: { flex: 1, backgroundColor: '#fff' },
  header: {
    paddingTop: Platform.OS === 'android' ? (RNStatusBar.currentHeight || 24) + 12 : 56,
    paddingBottom: 12,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: { fontSize: 18, fontWeight: '700', color: '#1f5fa8' },
  logout: { color: '#1f5fa8', fontSize: 13 },
  body: { flex: 1 },
  tabs: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: '#eee', paddingBottom: 24 },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 14 },
  tabText: { color: '#777', fontSize: 15 },
  tabActive: { color: '#1f5fa8', fontWeight: '700' },
});
