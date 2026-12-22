import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLocale, useMeta } from '../locale';
import { cabinetApi, type BookingRecordDTO } from '../services/cabinetApi';
import {
  propertiesApi,
  type AmenityDTO,
  type LocationDTO,
  type PropertyDetailDTO,
} from '../services/propertiesApi';
import api, { errorText } from '../services/api';
import EmptyState from '../components/common/EmptyState';
import { day } from '../components/home/SearchBar';
type Home = PropertyDetailDTO;
function Upload({ home, reload }: { home: Home; reload: () => void }) {
  const { t } = useLocale();
  const [mode, setMode] = useState('photo'),
    [file, pick] = useState<File>(),
    [error, say] = useState(''),
    [preview, show] = useState(''),
    [pending, busy] = useState(false);
  useEffect(() => {
    if (!file) {
      show('');
      return;
    }
    const url = URL.createObjectURL(file);
    show(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  return (
    <form
      className="panel fields"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!file) return;
        const form = e.currentTarget;
        const body = new FormData(form);
        busy(true);
        say('');
        try {
          if (mode === 'photo')
            await api.post('/properties/' + home.id + '/images/', body, {
              headers: { 'Content-Type': 'multipart/form-data' },
            });
          else {
            body.set('is_360_panorama', String(mode === '360'));
            body.set('display_order', String(home.images_3d.length));
            if (mode === '360' && body.get('target'))
              body.set(
                'hotspots',
                JSON.stringify([
                  {
                    pitch: -5,
                    yaw: 20,
                    label: String(body.get('target')),
                    target_room_type: body.get('target'),
                  },
                ]),
              );
            body.delete('target');
            await propertiesApi.upload3DRender(home.id, body);
          }
          form.reset();
          pick(undefined);
          say('Saved');
          reload();
        } catch (e) {
          say(errorText(e));
        } finally {
          busy(false);
        }
      }}
    >
      <h3 className="font-bold">{t('Photos and 3D')}</h3>
      <select
        aria-label={t('Format')}
        value={mode}
        onChange={(e) => {
          setMode(e.target.value);
          say('');
        }}
      >
        <option value="photo">{t('Photo')}</option>
        <option value="render">{t('3D render')}</option>
        <option value="360">360° · 2:1</option>
      </select>
      <input
        type="file"
        name="image"
        required
        accept="image/webp,image/png,image/jpeg"
        onChange={(e) => {
          const f = e.target.files?.[0];
          say('');
          if (f && f.size > 2097152) {
            say('Maximum size is 2 MB.');
            e.target.value = '';
            pick(undefined);
          } else pick(f);
        }}
      />
      {preview && <img className="max-h-36 object-contain" src={preview} alt={t('Preview')} />}
      {mode !== 'photo' && (
        <>
          <label>
            {t('Room')}
            <select name="room_type">
              {['LIVING_ROOM', 'BEDROOM', 'KITCHEN', 'BATHROOM', 'TERRACE'].map((r) => (
                <option key={r} value={r}>
                  {t(r)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t('View')}
            <input required name="camera_angle" defaultValue="01" />
          </label>
          <label>
            {t('Renderer')}
            <input name="render_engine" defaultValue="Corona" />
          </label>
          {mode === '360' && (
            <label>
              {t('Link to room')}
              <select name="target">
                <option value="">—</option>
                {Array.from(new Set(home.images_3d.map((i) => i.room_type))).map((r) => (
                  <option key={r} value={r}>
                    {t(r)}
                  </option>
                ))}
              </select>
            </label>
          )}
        </>
      )}
      {error && <p className="notice">{t(error)}</p>}
      <button disabled={pending || !file} className="btn">
        {t('Upload')}
      </button>
    </form>
  );
}
export default function OwnerCabinet() {
  const { user } = useAuth(),
    { t, money } = useLocale();
  useMeta(t('Host'));
  const [homes, list] = useState<Home[]>([]),
    [bookings, orders] = useState<BookingRecordDTO[]>([]),
    [amenities, options] = useState<AmenityDTO[]>([]),
    [locations, cities] = useState<LocationDTO[]>([]);
  const [revision, refresh] = useState(0),
    [error, say] = useState(''),
    [selected, select] = useState(''),
    [pending, busy] = useState(false);
  const reload = () => refresh((x) => x + 1);
  const active = homes.find((p) => p.id === selected);
  const allowed = user && (user.role === 'OWNER' || user.role === 'ADMIN');
  useEffect(() => {
    if (!allowed) return;
    let live = true;
    Promise.all([
      cabinetApi.getOwnerProperties(),
      cabinetApi.getOwnerBookings(),
      propertiesApi.getLocations(),
      propertiesApi.getAmenities(),
    ])
      .then(([a, b, c, d]) => {
        if (live) {
          list(a);
          orders(b);
          cities(c);
          options(d);
        }
      })
      .catch((e) => {
        if (live) say(errorText(e));
      });
    return () => {
      live = false;
    };
  }, [allowed, user?.id, revision]);
  const run = async (fn: () => Promise<unknown>) => {
    say('');
    busy(true);
    try {
      await fn();
      reload();
    } catch (e) {
      say(errorText(e));
    } finally {
      busy(false);
    }
  };
  const pick = (v: string) => {
    say('');
    select(v);
    window.scrollTo(0, 0);
  };
  if (!allowed)
    return (
      <div className="wrap">
        <p>{t('A host account is required')}</p>
        {!user && (
          <button className="btn mt-3" onClick={() => window.dispatchEvent(new Event('login'))}>
            {t('Sign in')}
          </button>
        )}
      </div>
    );
  return (
    <div className="wrap space-y-5">
      <div className="line justify-between">
        <h1 className="title">{t('Host')}</h1>
        <button className="btn" onClick={() => pick(selected ? '' : 'new')}>
          {t(selected ? 'Back' : 'Add property')}
        </button>
      </div>
      {error && (
        <p role="alert" className="notice">
          {t(error)}
        </p>
      )}
      {selected ? (
        <div className="flow">
          <form
            key={selected}
            className="panel fields"
            onSubmit={(e) => {
              e.preventDefault();
              const form = new FormData(e.currentTarget);
              const data = {
                ...Object.fromEntries(form),
                amenity_ids: form.getAll('amenity'),
                is_active: form.has('is_active'),
                latitude: form.get('latitude') || null,
                longitude: form.get('longitude') || null,
              };
              run(async () => {
                if (active) await api.patch('/owner/properties/' + active.id + '/', data);
                else await api.post('/owner/properties/', data);
                pick('');
              });
            }}
          >
            <label>
              {t('Name')}
              <input required name="title" defaultValue={active?.title} />
            </label>
            <label>
              {t('City')}
              <select required name="location_id" defaultValue={active?.location.id}>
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
            <div className="grid sm:grid-cols-2 gap-3">
              {(['latitude', 'longitude'] as const).map((k) => (
                <label key={k}>
                  {t(k)}
                  <input type="number" name={k} step=".000001" defaultValue={active?.[k] ?? ''} />
                </label>
              ))}
            </div>
            <label>
              {t('Property type')}
              <select name="property_type" defaultValue={active?.property_type}>
                {['APARTMENT', 'HOTEL', 'VILLA', 'STUDIO', 'HOSTEL'].map((x) => (
                  <option key={x} value={x}>
                    {t(x)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t('Description')}
              <textarea required name="description" defaultValue={active?.description} />
            </label>
            <label>
              {t('House rules')}
              <textarea name="house_rules" defaultValue={active?.house_rules} />
            </label>
            <div className="grid sm:grid-cols-2 gap-3">
              {(
                [
                  'price_per_night',
                  'cleaning_fee',
                  'max_guests',
                  'bedrooms_count',
                  'bathrooms_count',
                ] as const
              ).map((k, i) => (
                <label key={k}>
                  {t(k)} {i < 2 ? '(UAH)' : ''}
                  <input
                    name={k}
                    required
                    type="number"
                    step={i < 2 ? 0.01 : 1}
                    min={[0.01, 0, 1, 0, 0][i]}
                    defaultValue={active?.[k] ?? [1800, 0, 2, 1, 1][i]}
                  />
                </label>
              ))}
            </div>
            <div className="line">
              {amenities.map((a) => (
                <label className="!flex-row" key={a.id}>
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
            <label className="!flex-row">
              <input name="is_active" type="checkbox" defaultChecked={active?.is_active ?? true} />
              {t('Active')}
            </label>
            <button disabled={pending} className="btn">
              {t('Submit for review')}
            </button>
          </form>
          {active && (
            <div className="space-y-4">
              <form
                className="panel fields"
                onSubmit={(e) => {
                  e.preventDefault();
                  const f = new FormData(e.currentTarget);
                  run(() =>
                    api.post('/owner/properties/' + active.id + '/closures/', Object.fromEntries(f)),
                  );
                }}
              >
                <h3 className="font-bold">{t('Availability')}</h3>
                {['check_in', 'check_out'].map((k, i) => (
                  <label key={k}>
                    {t(i ? 'Check-out' : 'Check-in')}
                    <input type="date" name={k} required min={day(i)} />
                  </label>
                ))}
                <button className="btn" disabled={pending}>
                  {t('Block dates')}
                </button>
                {active.closures?.map((c) => (
                  <button
                    key={c.id}
                    className="link"
                    type="button"
                    onClick={() =>
                      run(() => api.delete('/owner/properties/' + active.id + '/closures/' + c.id + '/'))
                    }
                  >
                    {c.check_in} → {c.check_out} · {t('Reopen')}
                  </button>
                ))}
              </form>
              <Upload home={active} reload={reload} />
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="grid gap-3 md:grid-cols-2">
            {!homes.length && <EmptyState />}
            {homes.map((p) => (
              <article key={p.id} className="panel space-y-3">
                <div className="line justify-between">
                  <b>{p.title}</b>
                  <span
                    className={
                      'text-xs rounded-lg p-2 ' +
                      (p.moderation_status === 'APPROVED'
                        ? 'bg-green-100'
                        : p.moderation_status === 'REJECTED'
                          ? 'bg-red-100'
                          : 'bg-amber-100')
                    }
                  >
                    {t(p.moderation_status || '')} {!p.is_active && t('Hidden')}
                  </span>
                </div>
                <p className="sub">
                  {money(p.price_per_night)} · {p.moderation_note}
                </p>
                <div className="line">
                  <button className="outline-btn" onClick={() => pick(p.id)}>
                    {t('Edit')}
                  </button>
                  {p.moderation_status === 'APPROVED' && p.is_active && (
                    <Link className="link" to={'/properties/' + p.id + '#reviews'}>
                      {t('Reviews')}
                    </Link>
                  )}
                  <button
                    className="link"
                    onClick={() => {
                      if (window.confirm(t('Delete property?')))
                        run(() => cabinetApi.deleteOwnerProperty(p.id));
                    }}
                  >
                    {t('Remove')}
                  </button>
                </div>
              </article>
            ))}
          </div>
          <h2 className="title">{t('Guest reservations')}</h2>
          {bookings.length ? (
            bookings.map((b) => (
              <div className="panel line justify-between" key={b.id}>
                <b>{b.property.title}</b>
                <span>
                  {b.guest_name || b.user?.first_name} · {b.check_in} → {b.check_out}
                </span>
                <span>
                  {money(b.total_price)} · {t(b.status)}
                </span>
              </div>
            ))
          ) : (
            <EmptyState />
          )}
        </>
      )}
    </div>
  );
}
