import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { login } from '../api/endpoints';
import { setSession } from '../api/session';
import Notice from '../components/Notice';

// Login (F2). The service checks the password and returns a session token;
// the app sends it as "Authorization: Bearer <token>" on every later request.
export default function LoginScreen({ onLoggedIn, onRegister }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [state, setState] = useState('idle'); // idle | sending | error
  const [error, setError] = useState(null);

  async function submit() {
    if (!email.trim() || !password) {
      setError({ kind: 'validation', message: 'Enter your email and password.' });
      setState('error');
      return;
    }
    setState('sending');
    setError(null);
    try {
      const res = await login(email.trim(), password);
      setSession({ token: res.token, expiresAt: res.expiresAt, email: email.trim().toLowerCase() });
      setPassword('');
      setState('idle');
      onLoggedIn({ email: email.trim().toLowerCase(), expiresAt: res.expiresAt });
    } catch (err) {
      setError(err);
      setState('error');
    }
  }

  return (
    <View style={styles.page}>
      <Text style={styles.heading}>Log in</Text>
      <Text style={styles.muted}>Simulated money, no real funds.</Text>

      <TextInput
        style={styles.input}
        value={email}
        onChangeText={setEmail}
        placeholder="Email"
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        editable={state !== 'sending'}
      />
      <TextInput
        style={styles.input}
        value={password}
        onChangeText={setPassword}
        placeholder="Password"
        secureTextEntry
        editable={state !== 'sending'}
        onSubmitEditing={submit}
      />

      <Pressable style={[styles.button, state === 'sending' ? styles.buttonBusy : null]} onPress={submit} disabled={state === 'sending'}>
        {state === 'sending' ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Log in</Text>}
      </Pressable>

      {state === 'error' && error ? (
        <Notice
          tone={error.kind === 'network' || error.kind === 'timeout' ? 'warning' : 'error'}
          title={error.kind === 'auth' ? 'Wrong email or password' : error.kind === 'validation' ? 'Check the form' : 'Could not log in'}
        >
          {error.message}
        </Notice>
      ) : null}

      <Pressable onPress={onRegister} hitSlop={8} style={{ marginTop: 24 }}>
        <Text style={styles.link}>No account yet? Create one</Text>
      </Pressable>

      <Text style={[styles.muted, { marginTop: 16 }]}>Demo account: test@exchangeator.local / test1234</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20 },
  heading: { fontSize: 24, fontWeight: '700' },
  muted: { color: '#666', marginTop: 4 },
  input: { marginTop: 16, borderWidth: 1, borderColor: '#bbb', borderRadius: 8, padding: 12, fontSize: 17 },
  button: { marginTop: 20, backgroundColor: '#1f5fa8', borderRadius: 8, padding: 14, alignItems: 'center' },
  buttonBusy: { backgroundColor: '#7a9cc4' },
  buttonText: { color: '#fff', fontWeight: '600', fontSize: 16 },
  link: { color: '#1f5fa8', fontSize: 15 },
});
