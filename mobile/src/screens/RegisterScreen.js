import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { login, register } from '../api/endpoints';
import { setSession } from '../api/session';
import Notice from '../components/Notice';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Registration (F1). The service creates the user and four empty simulated
// wallets; the app then logs in with the same credentials (F2).
// The checks here only help the user; the service validates again and decides.
export default function RegisterScreen({ onLoggedIn, onBack }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [state, setState] = useState('idle'); // idle | sending | error
  const [error, setError] = useState(null);

  async function submit() {
    const mail = email.trim().toLowerCase();
    let problem = null;
    if (!EMAIL.test(mail)) problem = 'Enter a valid email address.';
    else if (password.length < 8) problem = 'The password must have at least 8 characters.';
    else if (password !== repeat) problem = 'The passwords do not match.';
    if (problem) {
      setError({ kind: 'validation', message: problem });
      setState('error');
      return;
    }
    setState('sending');
    setError(null);
    try {
      await register(mail, password);
      const res = await login(mail, password);
      setSession({ token: res.token, expiresAt: res.expiresAt, email: mail });
      onLoggedIn({ email: mail, expiresAt: res.expiresAt, isNew: true });
    } catch (err) {
      setError(err);
      setState('error');
    }
  }

  const sending = state === 'sending';
  const title =
    error && error.code === 'EMAIL_TAKEN'
      ? 'Email already registered'
      : error && error.kind === 'validation'
        ? 'Check the form'
        : 'Could not create the account';

  return (
    <View style={styles.page}>
      <Text style={styles.heading}>Create account</Text>
      <Text style={styles.muted}>Your wallet starts empty; all money in the app is simulated.</Text>

      <TextInput style={styles.input} value={email} onChangeText={setEmail} placeholder="Email" autoCapitalize="none" autoComplete="email" keyboardType="email-address" editable={!sending} />
      <TextInput style={styles.input} value={password} onChangeText={setPassword} placeholder="Password (at least 8 characters)" secureTextEntry editable={!sending} />
      <TextInput style={styles.input} value={repeat} onChangeText={setRepeat} placeholder="Repeat password" secureTextEntry editable={!sending} onSubmitEditing={submit} />

      <Pressable style={[styles.button, sending ? styles.buttonBusy : null]} onPress={submit} disabled={sending}>
        {sending ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Create account</Text>}
      </Pressable>

      {state === 'error' && error ? (
        <Notice tone={error.kind === 'network' || error.kind === 'timeout' ? 'warning' : 'error'} title={title}>
          {error.kind === 'network' || error.kind === 'timeout'
            ? `${error.message} The account may not have been created; try logging in or tap again.`
            : error.message}
        </Notice>
      ) : null}

      <Pressable onPress={onBack} hitSlop={8} style={{ marginTop: 24 }}>
        <Text style={styles.link}>I already have an account – log in</Text>
      </Pressable>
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
