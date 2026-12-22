import { lazy, Suspense, useState, type FormEvent } from 'react';
import {
  Building2,
  House,
  Hotel,
  BedDouble,
  DoorOpen,
  Check,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react';
import type { LocationDTO, AmenityDTO, PropertyDetailDTO } from '../../services/propertiesApi';
import { useLocale } from '../../locale';
const LocationPicker = lazy(() => import('./LocationPicker'));
const kinds = { APARTMENT: Building2, HOTEL: Hotel, VILLA: House, STUDIO: DoorOpen, HOSTEL: BedDouble };
const steps = ['Property details', 'Location', 'Amenities', 'Confirm details'];
const numbers = [
  'price_per_night',
  'cleaning_fee',
  'max_guests',
  'bedrooms_count',
  'bathrooms_count',
] as const;
type Props = {
  active?: PropertyDetailDTO;
  locations: LocationDTO[];
  amenities: AmenityDTO[];
  pending: boolean;
  submit: (payload: Record<string, unknown>) => void;
};
export default function ListingForm({ active, locations, amenities, pending, submit }: Props) {
  const { t } = useLocale();
  const [step, go] = useState(0);
  const [kind, setKind] = useState(active?.property_type || 'APARTMENT');
  const [location, setLocation] = useState(active?.location.id || locations[0]?.id);
  const [lat, setLat] = useState(String(active?.latitude ?? '')),
    [lng, setLng] = useState(String(active?.longitude ?? ''));
  const [summary, review] = useState<FormData>();
  const city = locations.find((l) => l.id === location);
  const point: [number, number] = [
    Number(lat || city?.latitude || 48),
    Number(lng || city?.longitude || 25),
  ];
  const move = (n: number) => {
    go(n);
    window.scrollTo(0, 0);
  };
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    for (const el of form.querySelectorAll<HTMLInputElement>('input,select,textarea')) {
      if (!el.checkValidity()) {
        const section = el.closest<HTMLElement>('[data-step]');
        if (section && Number(section.dataset.step) > step && !active) continue;
        if (section && !active) move(Number(section.dataset.step));
        requestAnimationFrame(() => el.reportValidity());
        return;
      }
    }
    const data = new FormData(form);
    if (!active && step < 3) {
      review(data);
      move(step + 1);
      return;
    }
    const payload = {
      ...Object.fromEntries(data),
      amenity_ids: data.getAll('amenity'),
      is_active: data.has('is_active'),
      latitude: lat || null,
      longitude: lng || null,
      property_type: kind,
    };
    Reflect.deleteProperty(payload, 'amenity');
    submit(payload);
  };
  return (
    <form noValidate className="fields listing" onSubmit={onSubmit}>
      {!active && (
        <ol className="steps">
          {steps.map((label, i) => (
            <li
              key={label}
              aria-current={step === i ? 'step' : undefined}
              className={i < step ? 'done' : ''}
            >
              <button type="button" disabled={i >= step} onClick={() => move(i)}>
                <span>{i < step ? <Check size={17} /> : i + 1}</span>
                {t(label)}
              </button>
            </li>
          ))}
        </ol>
      )}
      <section data-step={0} hidden={!active && step !== 0} className="panel">
        <h2>{t('Property details')}</h2>
        <div className="listing-grid">
          <label>
            {t('Name')}
            <input name="title" defaultValue={active?.title} required pattern=".*\S.*" />
          </label>
          {numbers.slice(0, 2).map((key, i) => (
            <label key={key}>
              {t(key)} (UAH)
              <input
                name={key}
                required
                type="number"
                step=".01"
                min={i ? 0 : 0.01}
                defaultValue={active?.[key] ?? (i ? 0 : 1800)}
              />
            </label>
          ))}
        </div>
        <fieldset>
          <legend>{t('Property type')}</legend>
          <div className="kinds">
            {Object.entries(kinds).map(([v, Icon]) => (
              <button type="button" key={v} aria-pressed={v === kind} onClick={() => setKind(v)}>
                <Icon size={30} />
                {t(v)}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="listing-grid">
          {numbers.slice(2).map((key, i) => (
            <label key={key}>
              {t(key)}
              <input
                name={key}
                type="number"
                min={i ? 0 : 1}
                required
                defaultValue={active?.[key] ?? (i ? 1 : 2)}
              />
            </label>
          ))}
        </div>
      </section>
      <section data-step={1} hidden={!active && step !== 1} className="panel">
        <h2>{t('Location')}</h2>
        <div className={active ? 'fields' : 'location-layout'}>
          {(active || step === 1) && (
            <Suspense fallback={<div className="pin-map" />}>
              <LocationPicker
                locations={locations}
                point={point}
                onPick={(a, b, id) => {
                  setLat(a.toFixed(6));
                  setLng(b.toFixed(6));
                  if (id) setLocation(id);
                }}
              />
            </Suspense>
          )}
          <div className="fields">
            <label>
              {t('City')}
              <select
                required
                name="location_id"
                value={location}
                onChange={(e) => {
                  setLocation(e.target.value);
                  setLat('');
                  setLng('');
                }}
              >
                {locations.map((c) => (
                  <option value={c.id} key={c.id}>
                    {t(c.city)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t('Address')}
              <input name="address" required defaultValue={active?.address} />
            </label>
            <p className="sub">{t('Select location')}</p>
            <div className="grid sm:grid-cols-2 gap-3">
              <label>
                {t('latitude')}
                <input
                  type="number"
                  min={-90}
                  max={90}
                  value={lat}
                  step=".000001"
                  onChange={(e) => setLat(e.target.value)}
                />
              </label>
              <label>
                {t('longitude')}
                <input
                  type="number"
                  min={-180}
                  max={180}
                  value={lng}
                  step=".000001"
                  onChange={(e) => setLng(e.target.value)}
                />
              </label>
            </div>
          </div>
        </div>
      </section>
      <section data-step={2} hidden={!active && step !== 2} className="panel">
        <h2>{t('Amenities')}</h2>
        <div className="amenity-grid">
          {amenities.map((a) => (
            <label className="!flex-row items-center" key={a.id}>
              <input
                type="checkbox"
                name="amenity"
                value={a.id}
                defaultChecked={active?.amenities.some((x) => x.id === a.id)}
              />
              {t(a.name)}
            </label>
          ))}
        </div>
        <div className="grid sm:grid-cols-2 gap-5">
          <label>
            {t('Description')}
            <textarea required name="description" defaultValue={active?.description} />
          </label>
          <label>
            {t('House rules')}
            <textarea name="house_rules" defaultValue={active?.house_rules} />
          </label>
        </div>
        <label className="!flex-row items-center">
          <input name="is_active" type="checkbox" defaultChecked={active?.is_active ?? true} />
          {t('Active')}
        </label>
      </section>
      {!active && step === 3 && summary && (
        <section className="panel review-listing">
          <h2>{t('Confirm details')}</h2>
          <h3 className="font-bold text-xl">{String(summary.get('title'))}</h3>
          <p>
            {t(kind)} · {t(city?.city || '')}, {String(summary.get('address'))}
          </p>
          {numbers.map((k, i) => (
            <p className="line justify-between" key={k}>
              {t(k)}
              <strong>
                {String(summary.get(k))}
                {i < 2 ? ' UAH' : ''}
              </strong>
            </p>
          ))}
          <p>
            {amenities
              .filter((a) => summary.getAll('amenity').includes(a.id))
              .map((a) => t(a.name))
              .join(' · ')}
          </p>
          <p>{String(summary.get('description'))}</p>
          <p className="notice">{t('Edit media after saving')}</p>
        </section>
      )}
      <div className="line justify-center mt-3">
        {!active && step > 0 && (
          <button type="button" className="outline-btn" onClick={() => move(step - 1)}>
            <ArrowLeft size={17} />
            {t('Back')}
          </button>
        )}
        <button className="btn" disabled={pending}>
          {active || step === 3 ? (
            t('Submit for review')
          ) : (
            <>
              {t('Next')}
              <ArrowRight size={17} />
            </>
          )}
        </button>
      </div>
    </form>
  );
}
