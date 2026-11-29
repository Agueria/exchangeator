import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { getRates } from '../api/endpoints';
import Notice from '../components/Notice';

function timeOf(iso) {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

// Current exchange rates (F5). The app never calls NBP itself:
// the service fetches NBP table C, caches it and answers GET /rates.
export default function RatesScreen() {
  const [rates, setRates] = useState(null);
  const [state, setState] = useState('loading');
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setState((s) => (s === 'ready' ? 'refreshing' : 'loading'));
    setError(null);
    try {
      setRates(await getRates());
      setState('ready');
    } catch (err) {
      setError(err);
      setState('error');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <ScrollView
      contentContainerStyle={styles.page}
      refreshControl={<RefreshControl refreshing={state === 'refreshing'} onRefresh={load} />}
    >
      <Text style={styles.heading}>Rates</Text>
      <Text style={styles.muted}>National Bank of Poland, table C (PLN per unit).</Text>

      {state === 'loading' ? <ActivityIndicator style={{ marginTop: 32 }} size="large" /> : null}

      {rates ? (
        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={[styles.cell, styles.head]}>Currency</Text>
            <Text style={[styles.num, styles.head]}>We buy</Text>
            <Text style={[styles.num, styles.head]}>We sell</Text>
          </View>
          {rates.rates.map((r) => (
            <View key={r.code} style={styles.row}>
              <Text style={[styles.cell, styles.code]}>{r.code}</Text>
              <Text style={styles.num}>{r.bid}</Text>
              <Text style={styles.num}>{r.ask}</Text>
            </View>
          ))}
          <Text style={styles.muted}>{`Table ${rates.table}, effective ${rates.effectiveDate}`}</Text>
          <Text style={styles.muted}>{`Fetched from NBP by the server at ${timeOf(rates.fetchedAt)}`}</Text>
        </View>
      ) : null}

      {rates && rates.stale ? (
        <Notice tone="warning" title="Rates may be out of date">
          {`NBP could not be reached. Showing the table the server fetched at ${rates.fetchedAt}.`}
        </Notice>
      ) : null}

      {state === 'error' ? (
        <>
          <Notice tone={error.kind === 'network' || error.kind === 'timeout' ? 'warning' : 'error'} title="Could not load the rates">
            {error.message}
          </Notice>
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
  code: { fontSize: 18, fontWeight: '600' },
  num: { flex: 1, textAlign: 'right', fontSize: 18, fontVariant: ['tabular-nums'] },
  button: { marginTop: 12, backgroundColor: '#1f5fa8', borderRadius: 8, padding: 12, alignItems: 'center' },
  buttonText: { color: '#fff', fontWeight: '600' },
});
