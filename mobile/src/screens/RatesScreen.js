import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { getRates } from '../api/endpoints';
import { RatesProblem, StaleRates, when } from '../components/RateNotice';
import RateHistoryScreen from './RateHistoryScreen';

// Current exchange rates (F5). The app never calls NBP itself:
// the service fetches NBP table C, caches it and answers GET /rates.
// Tapping a currency opens its history (F6).
export default function RatesScreen() {
  const [rates, setRates] = useState(null);
  const [state, setState] = useState('loading');
  const [error, setError] = useState(null);
  const [historyOf, setHistoryOf] = useState(null);

  const load = useCallback(async () => {
    setState((s) => (s === 'ready' ? 'refreshing' : 'loading'));
    setError(null);
    try {
      setRates(await getRates());
      setState('ready');
    } catch (err) {
      setRates(null);
      setError(err);
      setState('error');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (historyOf) return <RateHistoryScreen code={historyOf} onBack={() => setHistoryOf(null)} />;

  return (
    <ScrollView
      contentContainerStyle={styles.page}
      refreshControl={<RefreshControl refreshing={state === 'refreshing'} onRefresh={load} />}
    >
      <Text style={styles.heading}>Rates</Text>
      <Text style={styles.muted}>National Bank of Poland, table C (PLN per unit). Tap a currency for its history.</Text>

      {state === 'loading' ? <ActivityIndicator style={{ marginTop: 32 }} size="large" /> : null}

      {rates ? (
        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={[styles.cell, styles.head]}>Currency</Text>
            <Text style={[styles.num, styles.head]}>We buy</Text>
            <Text style={[styles.num, styles.head]}>We sell</Text>
          </View>
          {rates.rates.map((r) => (
            <Pressable key={r.code} style={styles.row} onPress={() => setHistoryOf(r.code)}>
              <Text style={[styles.cell, styles.code]}>{`${r.code} ›`}</Text>
              <Text style={styles.num}>{r.bid}</Text>
              <Text style={styles.num}>{r.ask}</Text>
            </Pressable>
          ))}
          <Text style={styles.muted}>{`Table ${rates.table}, effective ${rates.effectiveDate}`}</Text>
          <Text style={styles.muted}>
            {`${rates.stale ? 'Saved by the server' : rates.source === 'fixture' ? 'Loaded by the server from the saved NBP answer (test substitute)' : 'Fetched from NBP by the server'}: ${when(rates.fetchedAt)}`}
          </Text>
        </View>
      ) : null}

      {rates && rates.stale ? <StaleRates fetchedAt={rates.fetchedAt} /> : null}

      {state === 'error' ? (
        <>
          <RatesProblem error={error} />
          <Pressable style={styles.button} onPress={load}>
            <Text style={styles.buttonText}>Try again</Text>
          </Pressable>
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: 20 },
  heading: { fontSize: 24, fontWeight: '700' },
  muted: { color: '#666', marginTop: 4 },
  card: { marginTop: 16, borderWidth: 1, borderColor: '#ddd', borderRadius: 10, padding: 16 },
  row: { flexDirection: 'row', paddingVertical: 8 },
  cell: { flex: 1 },
  head: { color: '#666', fontWeight: '600' },
  code: { fontSize: 18, fontWeight: '600', color: '#1f5fa8' },
  num: { flex: 1, textAlign: 'right', fontSize: 18, fontVariant: ['tabular-nums'] },
  button: { marginTop: 12, backgroundColor: '#1f5fa8', borderRadius: 8, padding: 12, alignItems: 'center' },
  buttonText: { color: '#fff', fontWeight: '600' },
});
