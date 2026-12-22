import { useLocale } from '../../locale';
export default function Footer() {
  const { t } = useLocale();
  return (
    <footer className="mt-10 bg-slate-900 text-slate-200">
      <div className="wrap line justify-between text-sm">
        <strong>Booking 3D</strong>
        <span>{t('Training demo · sample exchange rates · no real charges')}</span>
      </div>
    </footer>
  );
}
