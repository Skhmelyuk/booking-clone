import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLocale } from '../../locale';
import api from '../../services/api';
export default function Footer() {
  const { t } = useLocale();
  const [status, setStatus] = useState('...');
  useEffect(() => {
    const ping = () =>
      api
        .get('/health/')
        .then(() => setStatus('Online'))
        .catch(() => setStatus('Offline'));
    ping();
    const timer = setInterval(ping, 30000);
    return () => clearInterval(timer);
  }, []);
  return (
    <footer className="shell line justify-between">
      <Link className="brand" to="/">
        <img width="94" height="31" src="/homiq/brand.webp" alt="HOMIQ" />
      </Link>
      <span>{t('Training demo · sample exchange rates · no real charges')}</span>
      <Link to="/messages">{t('Messages')}</Link>
      <span className="api-status">API: {status}</span>
    </footer>
  );
}
