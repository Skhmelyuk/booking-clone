import { SearchX } from 'lucide-react';
import { useLocale } from '../../locale';
export default function EmptyState({
  error,
  retry,
  text,
}: {
  error?: boolean;
  retry?: () => void;
  text?: string;
}) {
  const { t } = useLocale();
  return (
    <section role="status" className="panel text-center text-slate-600">
      <SearchX className="mx-auto mb-3" />
      {text || t(error ? 'Could not load data' : 'Nothing here yet')}
      {retry && (
        <button className="link ml-3" onClick={retry}>
          {t('Retry')}
        </button>
      )}
    </section>
  );
}
