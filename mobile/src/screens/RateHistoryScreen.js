import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { getRateHistory } from '../api/endpoints';
import { RatesProblem, StaleRates, when } from '../components/RateNotice';

const RANGES = [7, 30, 90];

// Historical rates of one currency (F6): GET /rates/{code}/history?days=N.
// Newest first, with the lowest and highest "we sell" rate of the range.
export default function RateHistoryScreen({ code, onBack }) {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [state, setState] = useState('loading');
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setState((s) => (s === 'ready' ? 'refreshing' : 'loading'));
    setError(null);
    try {
      setData(await getRateHistory(code, days));
      setState('ready');
    } catch (err) {
      setData(null);
      setError(err);
      setState('error');
    }
  }, [code, days]);

  useEffect(() => {
    load();
  }, [load]);

  const points = data ? [...data.points].reverse() : [];
  const asks = points.map((p) => Number(p.ask));
  const low = asks.length ? Math.min(...asks).toFixed(4) : null;
  const high = asks.length ? Math.max(...asks).toFixed(4) : null;

  return (
    <ScrollView
      contentContainerStyle={styles.page}
      refreshControl={<RefreshControl refreshing={state === 'refreshing'} onRefresh={load} />}
    >
      <Pressable onPress={onBack} hitSlop={8}>
        <Text style={styles.back}>‹ Rates</Text>
      </Pressable>
      <Text style={styles.heading}>{`${code} history`}</Text>
      <Text style={styles.muted}>NBP table C, business days only.</Text>

      <View style={styles.chips}>
        {RANGES.map((d) => (
          <Pressable key={d} style={[styles.chip, d === days ? styles.chipOn : null]} onPress={() => setDays(d)}>
            <Text style={[styles.chipText, d === days ? styles.chipTextOn : null]}>{`${d} days`}</Text>
          </Pressable>
        ))}
      </View>

      {state === 'loading' ? <ActivityIndicator style={{ marginTop: 32 }} size="large" /> : null}

      {data && data.stale ? <StaleRates fetchedAt={data.fetchedAt} /> : null}

      {data ? (
        <View style={styles.card}>
          <Text style={styles.muted}>{`${data.from} – ${data.to}: ${points.length} NBP tables`}</Text>
          {low ? <Text style={styles.muted}>{`We sell: lowest ${low}, highest ${high}`}</Text> : null}
          <Text style={styles.muted}>{`${data.stale ? 'Saved by the server' : 'Fetched from NBP by the server'}: ${when(data.fetchedAt)}`}</Text>
          <View style={[styles.row, { marginTop: 8 }]}>
            <Text style={[styles.cell, styles.head]}>Date</Text>
            <Text style={[styles.num, styles.head]}>We buy</Text>
            <Text style={[styles.num, styles.head]}>We sell</Text>
          </View>
          {points.length === 0 ? <Text style={styles.muted}>No NBP table was published in this period.</Text> : null}
          {points.map((p) => (
            <View key={p.date} style={styles.row}>
              <Text style={styles.cell}>{p.date}</Text>
              <Text style={styles.num}>{p.bid}</Text>
              <Text style={styles.num}>{p.ask}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {state === 'error' ? (
        <>
          <RatesProblem error={error} what="rate history" />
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
  back: { color: '#1f5fa8', fontSize: 16, marginBottom: 8 },
  heading: { fontSize: 24, fontWeight: '700' },
  muted: { color: '#666', marginTop: 4 },
  chips: { flexDirection: 'row', marginTop: 12 },
  chip: { borderWidth: 1, borderColor: '#1f5fa8', borderRadius: 16, paddingVertical: 6, paddingHorizontal: 14, marginRight: 8 },
  chipOn: { backgroundColor: '#1f5fa8' },
  chipText: { color: '#1f5fa8' },
  chipTextOn: { color: '#fff', fontWeight: '600' },
  card: { marginTop: 16, borderWidth: 1, borderColor: '#ddd', borderRadius: 10, padding: 16 },
  row: { flexDirection: 'row', paddingVertical: 6 },
  cell: { flex: 1, fontVariant: ['tabular-nums'] },
  head: { color: '#666', fontWeight: '600' },
  num: { flex: 1, textAlign: 'right', fontVariant: ['tabular-nums'] },
  button: { marginTop: 12, backgroundColor: '#1f5fa8', borderRadius: 8, padding: 12, alignItems: 'center' },
  buttonText: { color: '#fff', fontWeight: '600' },
});
