import Notice from './Notice';

function when(iso) {
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** External data is old: the service could not reach NBP and answered from its database. */
export function StaleRates({ fetchedAt }) {
  return (
    <Notice tone="warning" title="Rates may be out of date">
      {`The server could not reach the National Bank of Poland. Showing rates the server saved on ${when(fetchedAt)}.`}
    </Notice>
  );
}

/** External data is missing (503 RATE_UNAVAILABLE) or the service itself cannot be reached. */
export function RatesProblem({ error, what = 'rates' }) {
  if (error.code === 'RATE_UNAVAILABLE') {
    return (
      <Notice tone="error" title={`Exchange ${what} unavailable`}>
        {`The National Bank of Poland cannot be reached right now and the server has no saved ${what} for this request. Nothing is shown rather than guessing. Try again later.`}
      </Notice>
    );
  }
  return (
    <Notice tone={error.kind === 'network' || error.kind === 'timeout' ? 'warning' : 'error'} title={`Could not load the ${what}`}>
      {error.message}
    </Notice>
  );
}

export { when };
