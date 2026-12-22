import i18n from 'i18next';
import { initReactI18next, useTranslation } from 'react-i18next';
import { createContext, useState, useContext, useEffect, type ReactNode } from 'react';
import uk from './locales/uk.json';
import en from './locales/en.json';
i18n
  .use(initReactI18next)
  .init({
    resources: { uk: { translation: uk }, en: { translation: en } },
    lng: localStorage.getItem('lang') || 'uk',
    fallbackLng: 'en',
    keySeparator: false,
    interpolation: { escapeValue: false },
  });
const rates = { UAH: 1, EUR: 46, USD: 42 };
type Currency = keyof typeof rates;
const CurrencyContext = createContext({ unit: 'UAH' as Currency, change: (_v: Currency) => {} });
export function CurrencyProvider({ children }: { children: ReactNode }) {
  const saved = localStorage.getItem('unit') as Currency;
  const [unit, set] = useState<Currency>(Object.keys(rates).includes(saved) ? saved : 'UAH');
  return (
    <CurrencyContext.Provider
      value={{
        unit,
        change: (v) => {
          set(v);
          localStorage.setItem('unit', v);
        },
      }}
    >
      {children}
    </CurrencyContext.Provider>
  );
}
export function useLocale() {
  const { unit, change } = useContext(CurrencyContext);
  const { t, i18n } = useTranslation();
  const rate = rates[unit];
  const money = (price: number | string) =>
    new Intl.NumberFormat(i18n.language === 'uk' ? 'uk-UA' : 'en-US', {
      style: 'currency',
      currency: unit,
      maximumFractionDigits: 2,
      minimumFractionDigits: 0,
    }).format(Number(price) / rate);
  return { unit, change, t, i18n, rate, money };
}
export function useMeta(title: string, description = 'Booking 3D', image?: string | null) {
  useEffect(() => {
    document.title = title + ' · Booking 3D';
    for (const [name, value] of Object.entries({
      'og:title': document.title,
      'og:description': description,
      'og:image': image,
      'og:url': location.href,
    })) {
      let el = document.querySelector<HTMLMetaElement>('meta[property="' + name + '"]');
      if (!value) {
        el?.remove();
        continue;
      }
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute('property', name);
        document.head.appendChild(el);
      }
      el.content = value;
    }
  }, [title, description, image]);
}
