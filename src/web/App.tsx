import { useEffect, useState } from 'react';

const messages = {
  checking: 'Connecting to the local server…',
  ready: 'Local server is running.',
  unreachable: 'Cannot reach the local server. Start it with "npm run dev", then reload this page.',
};

export function App() {
  const [server, setServer] = useState<keyof typeof messages>('checking');

  useEffect(() => {
    fetch('/api/health')
      .then((response) => setServer(response.ok ? 'ready' : 'unreachable'))
      .catch(() => setServer('unreachable'));
  }, []);

  return (
    <main>
      <h1>Voyage Eye</h1>
      <p role="status">{messages[server]}</p>
    </main>
  );
}
