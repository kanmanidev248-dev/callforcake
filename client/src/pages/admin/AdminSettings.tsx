import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { ArrowDown, ArrowUp, Plus, Trash2, Upload } from 'lucide-react';
import api, { assetUrl, errorMessage } from '../../services/api';
import type { SiteSettings, Slide, Store } from '../../types';
import { Loader } from '../../components/Common';
import { useSettings } from '../../context/SettingsContext';
import { usePageTitle } from '../../utils/usePageTitle';
import { moveItem, splitList, uploadImages } from './adminUtils';

type TabKey = 'general' | 'home' | 'stores' | 'delivery';
const TABS: { key: TabKey; label: string }[] = [
  { key: 'general', label: 'General' },
  { key: 'home', label: 'Homepage' },
  { key: 'stores', label: 'Stores' },
  { key: 'delivery', label: 'Delivery & pickup' },
];

/** List fields are edited as text, one entry per line. */
interface ListText {
  phones: string;
  pincodes: string;
  timeSlots: string;
  pickupSlots: string;
  closedDates: string;
}

const lines = (text: string): string[] =>
  text
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter(Boolean);

const toText = (s: SiteSettings): ListText => ({
  phones: s.phones.join('\n'),
  pincodes: s.delivery.serviceablePincodes.join(', '),
  timeSlots: s.delivery.timeSlots.join('\n'),
  pickupSlots: s.delivery.pickupSlots.join('\n'),
  closedDates: s.delivery.closedDates.join('\n'),
});

const AdminSettings = () => {
  usePageTitle('Settings');
  const { categories, reload } = useSettings();
  const [s, setS] = useState<SiteSettings | null>(null);
  const [lists, setLists] = useState<ListText | null>(null);
  const [tab, setTab] = useState<TabKey>('general');
  const [saving, setSaving] = useState(false);
  const [uploadingSlide, setUploadingSlide] = useState<number | null>(null);

  useEffect(() => {
    api
      .get('/settings')
      .then((r) => {
        setS(r.data.data);
        setLists(toText(r.data.data));
      })
      .catch((err) => toast.error(errorMessage(err)));
  }, []);

  if (!s || !lists) return <Loader />;

  const patch = (p: Partial<SiteSettings>) => setS({ ...s, ...p });
  const patchDelivery = (p: Partial<SiteSettings['delivery']>) => setS({ ...s, delivery: { ...s.delivery, ...p } });
  const patchHome = <K extends keyof SiteSettings['homeSections']>(key: K, p: Partial<SiteSettings['homeSections'][K]>) =>
    setS({ ...s, homeSections: { ...s.homeSections, [key]: { ...s.homeSections[key], ...p } } });
  const setSlide = (i: number, p: Partial<Slide>) => patch({ slides: s.slides.map((x, idx) => (idx === i ? { ...x, ...p } : x)) });
  const setStore = (i: number, p: Partial<Store>) => patch({ stores: s.stores.map((x, idx) => (idx === i ? { ...x, ...p } : x)) });

  const uploadSlide = async (i: number, files: FileList | null) => {
    if (!files?.length) return;
    setUploadingSlide(i);
    try {
      const [img] = await uploadImages([files[0]], 'site');
      setSlide(i, { image: img.url });
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setUploadingSlide(null);
    }
  };

  const save = async () => {
    const badDates = splitList(lists.closedDates).filter((d) => !/^\d{4}-\d{2}-\d{2}$/.test(d));
    if (badDates.length) {
      toast.error(`Closed dates must look like 2026-12-25. Please fix: ${badDates.join(', ')}`);
      setTab('delivery');
      return;
    }
    if (s.slides.some((x) => !x.image)) {
      toast.error('Every slide needs an image (or remove the empty slide).');
      setTab('home');
      return;
    }
    setSaving(true);
    try {
      const body = {
        topBarMessage: s.topBarMessage,
        email: s.email,
        phones: splitList(lists.phones),
        facebook: s.facebook,
        instagram: s.instagram,
        copyright: s.copyright,
        slides: s.slides,
        stores: s.stores,
        homeSections: s.homeSections,
        delivery: {
          ...s.delivery,
          serviceablePincodes: splitList(lists.pincodes.replace(/\s+/g, ',')),
          timeSlots: lines(lists.timeSlots),
          pickupSlots: lines(lists.pickupSlots),
          closedDates: splitList(lists.closedDates),
        },
      };
      const r = await api.put('/settings', body);
      const saved = { ...r.data.data, payments: s.payments } as SiteSettings;
      setS(saved);
      setLists(toText(saved));
      await reload();
      toast.success('Settings saved.');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const d = s.delivery;
  const h = s.homeSections;

  return (
    <div>
      <div className="admin-title-row">
        <h1 className="admin-title">Settings</h1>
        <button className="admin-btn" onClick={save} disabled={saving || uploadingSlide !== null}>
          {saving ? 'Saving…' : 'Save settings'}
        </button>
      </div>

      <div className="chip-row tab-row" role="tablist">
        {TABS.map((t) => (
          <button key={t.key} role="tab" aria-selected={tab === t.key} className={tab === t.key ? 'chip active' : 'chip'} onClick={() => setTab(t.key)}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'general' && (
        <section className="admin-card">
          <h2>Header &amp; footer</h2>
          <label className="admin-field">
            <span>Top bar message</span>
            <input value={s.topBarMessage} onChange={(e) => patch({ topBarMessage: e.target.value })} maxLength={300} />
          </label>
          <div className="admin-grid-2">
            <label className="admin-field">
              <span>Orders e-mail</span>
              <input type="email" value={s.email} onChange={(e) => patch({ email: e.target.value })} />
            </label>
            <label className="admin-field">
              <span>Phone numbers (one per line)</span>
              <textarea rows={2} value={lists.phones} onChange={(e) => setLists({ ...lists, phones: e.target.value })} />
            </label>
            <label className="admin-field">
              <span>Facebook page URL</span>
              <input type="url" value={s.facebook} onChange={(e) => patch({ facebook: e.target.value })} />
            </label>
            <label className="admin-field">
              <span>Instagram URL</span>
              <input type="url" value={s.instagram} onChange={(e) => patch({ instagram: e.target.value })} />
            </label>
          </div>
          <label className="admin-field">
            <span>Footer copyright line</span>
            <input value={s.copyright} onChange={(e) => patch({ copyright: e.target.value })} />
          </label>
          <p className="muted small">
            Payments: Cash on delivery is always on. Razorpay is {s.payments?.razorpay ? <strong>enabled</strong> : <strong>off</strong>} — it turns on when
            RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are set in the server’s .env file.
          </p>
        </section>
      )}

      {tab === 'home' && (
        <>
          <section className="admin-card">
            <h2>Hero slider</h2>
            <p className="muted small">Wide images work best (about 1240 × 450 px). Up to 10 slides.</p>
            {s.slides.map((slide, i) => (
              <div className="slide-row" key={slide._id || i}>
                <div className="slide-thumb">
                  {slide.image ? <img src={assetUrl(slide.image)} alt="" /> : <span className="muted small">No image</span>}
                  <label className="admin-btn secondary small-btn">
                    <Upload size={14} /> {uploadingSlide === i ? 'Uploading…' : 'Replace'}
                    <input type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => {
                      uploadSlide(i, e.target.files);
                      e.target.value = '';
                    }} />
                  </label>
                </div>
                <div className="slide-fields">
                  <label className="admin-field">
                    <span>Small heading (script font)</span>
                    <input value={slide.subtitle} onChange={(e) => setSlide(i, { subtitle: e.target.value })} />
                  </label>
                  <label className="admin-field">
                    <span>Main heading</span>
                    <input value={slide.title} onChange={(e) => setSlide(i, { title: e.target.value })} />
                  </label>
                  <label className="admin-field">
                    <span>Link (optional)</span>
                    <input value={slide.link} onChange={(e) => setSlide(i, { link: e.target.value })} placeholder="/product-category/christmas-special" />
                  </label>
                </div>
                <div className="stack-actions">
                  <button type="button" className="icon-btn" disabled={i === 0} onClick={() => patch({ slides: moveItem(s.slides, i, i - 1) })} aria-label="Move up">
                    <ArrowUp size={16} />
                  </button>
                  <button type="button" className="icon-btn" disabled={i === s.slides.length - 1} onClick={() => patch({ slides: moveItem(s.slides, i, i + 1) })} aria-label="Move down">
                    <ArrowDown size={16} />
                  </button>
                  <button type="button" className="icon-btn danger" onClick={() => patch({ slides: s.slides.filter((_, idx) => idx !== i) })} aria-label="Remove slide">
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
            {s.slides.length < 10 && (
              <button type="button" className="admin-btn secondary" onClick={() => patch({ slides: [...s.slides, { image: '', subtitle: '', title: '', link: '' }] })}>
                <Plus size={16} /> Add slide
              </button>
            )}
          </section>

          <section className="admin-card">
            <h2>Seasonal section</h2>
            <label className="admin-field checkbox-field">
              <input type="checkbox" checked={h.seasonal.enabled} onChange={(e) => patchHome('seasonal', { enabled: e.target.checked })} />
              <span>Show the seasonal section below the slider</span>
            </label>
            <div className="admin-grid-2">
              <label className="admin-field">
                <span>Title</span>
                <input value={h.seasonal.title} onChange={(e) => patchHome('seasonal', { title: e.target.value })} />
              </label>
              <label className="admin-field">
                <span>Category shown</span>
                <select value={h.seasonal.category} onChange={(e) => patchHome('seasonal', { category: e.target.value })}>
                  <option value="">— Choose —</option>
                  {categories.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="admin-field">
              <span>Text</span>
              <textarea rows={2} value={h.seasonal.text} onChange={(e) => patchHome('seasonal', { text: e.target.value })} />
            </label>
            <label className="admin-field">
              <span>Link label</span>
              <input value={h.seasonal.linkLabel} onChange={(e) => patchHome('seasonal', { linkLabel: e.target.value })} />
            </label>
          </section>

          <section className="admin-card">
            <h2>Featured cakes</h2>
            <p className="muted small">Choose which cakes appear here with “Homepage position” on each product.</p>
            <label className="admin-field">
              <span>Title</span>
              <input value={h.featured.title} onChange={(e) => patchHome('featured', { title: e.target.value })} />
            </label>
            <label className="admin-field">
              <span>Text</span>
              <textarea rows={2} value={h.featured.text} onChange={(e) => patchHome('featured', { text: e.target.value })} />
            </label>
            <h2>New arrivals / best selling</h2>
            <label className="admin-field">
              <span>Title</span>
              <input value={h.tabs.title} onChange={(e) => patchHome('tabs', { title: e.target.value })} />
            </label>
            <label className="admin-field">
              <span>Text</span>
              <textarea rows={2} value={h.tabs.text} onChange={(e) => patchHome('tabs', { text: e.target.value })} />
            </label>
          </section>
        </>
      )}

      {tab === 'stores' && (
        <section className="admin-card">
          <h2>Stores</h2>
          <p className="muted small">Shown in the footer and on the Contact page. Stores marked for pickup are offered at checkout.</p>
          {s.stores.map((st, i) => (
            <div className="store-row" key={st._id || i}>
              <div className="admin-grid-2">
                <label className="admin-field">
                  <span>Name *</span>
                  <input value={st.name} onChange={(e) => setStore(i, { name: e.target.value })} />
                </label>
                <label className="admin-field">
                  <span>Phone</span>
                  <input value={st.phone} onChange={(e) => setStore(i, { phone: e.target.value })} />
                </label>
              </div>
              <label className="admin-field">
                <span>Address</span>
                <textarea rows={2} value={st.address} onChange={(e) => setStore(i, { address: e.target.value })} />
              </label>
              <div className="admin-grid-2">
                <label className="admin-field">
                  <span>Google Maps link</span>
                  <input type="url" value={st.mapUrl} onChange={(e) => setStore(i, { mapUrl: e.target.value })} />
                </label>
                <label className="admin-field checkbox-field">
                  <input type="checkbox" checked={st.pickup} onChange={(e) => setStore(i, { pickup: e.target.checked })} />
                  <span>Offer as a pickup location</span>
                </label>
              </div>
              <div className="stack-actions horizontal">
                <button type="button" className="icon-btn" disabled={i === 0} onClick={() => patch({ stores: moveItem(s.stores, i, i - 1) })} aria-label="Move up">
                  <ArrowUp size={16} />
                </button>
                <button type="button" className="icon-btn" disabled={i === s.stores.length - 1} onClick={() => patch({ stores: moveItem(s.stores, i, i + 1) })} aria-label="Move down">
                  <ArrowDown size={16} />
                </button>
                <button type="button" className="icon-btn danger" onClick={() => patch({ stores: s.stores.filter((_, idx) => idx !== i) })} aria-label={`Remove ${st.name}`}>
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
          <button
            type="button"
            className="admin-btn secondary"
            onClick={() => patch({ stores: [...s.stores, { _id: '', name: '', address: '', phone: '', mapUrl: '', pickup: true }] })}
          >
            <Plus size={16} /> Add store
          </button>
        </section>
      )}

      {tab === 'delivery' && (
        <section className="admin-card">
          <h2>Delivery charges</h2>
          <div className="admin-grid-3">
            <label className="admin-field">
              <span>Delivery charge (₹)</span>
              <input type="number" min={0} value={d.deliveryCharge} onChange={(e) => patchDelivery({ deliveryCharge: Number(e.target.value) })} />
            </label>
            <label className="admin-field">
              <span>Free delivery above (₹)</span>
              <input type="number" min={0} value={d.freeDeliveryAbove} onChange={(e) => patchDelivery({ freeDeliveryAbove: Number(e.target.value) })} />
              <small className="muted">0 = never free</small>
            </label>
            <label className="admin-field">
              <span>Preparation time (hours)</span>
              <input type="number" min={0} max={72} value={d.leadTimeHours} onChange={(e) => patchDelivery({ leadTimeHours: Number(e.target.value) })} />
              <small className="muted">Minimum notice for same-day orders</small>
            </label>
            <label className="admin-field">
              <span>Order up to (days ahead)</span>
              <input type="number" min={1} max={365} value={d.maxDaysAhead} onChange={(e) => patchDelivery({ maxDaysAhead: Number(e.target.value) })} />
            </label>
          </div>

          <h2>Where we deliver</h2>
          <label className="admin-field">
            <span>Serviceable PIN codes</span>
            <textarea rows={4} className="mono" value={lists.pincodes} onChange={(e) => setLists({ ...lists, pincodes: e.target.value })} />
            <small className="muted">Separate with commas, spaces or new lines. Leave empty to accept every PIN code.</small>
          </label>

          <h2>Time slots</h2>
          <div className="admin-grid-2">
            <label className="admin-field">
              <span>Delivery slots (one per line)</span>
              <textarea rows={7} value={lists.timeSlots} onChange={(e) => setLists({ ...lists, timeSlots: e.target.value })} placeholder="10:00 AM - 12:00 PM" />
            </label>
            <label className="admin-field">
              <span>Pickup slots (one per line)</span>
              <textarea rows={7} value={lists.pickupSlots} onChange={(e) => setLists({ ...lists, pickupSlots: e.target.value })} placeholder="10:00 AM - 12:00 PM" />
            </label>
          </div>
          <p className="muted small">Write slots as “10:00 AM - 12:00 PM” so that slots too close to the preparation time are hidden automatically.</p>

          <h2>Closed dates</h2>
          <label className="admin-field">
            <span>No deliveries or pickups on these dates (YYYY-MM-DD, one per line)</span>
            <textarea rows={4} className="mono" value={lists.closedDates} onChange={(e) => setLists({ ...lists, closedDates: e.target.value })} placeholder="2026-12-25" />
          </label>
        </section>
      )}

      <div className="sticky-save">
        <button className="admin-btn" onClick={save} disabled={saving || uploadingSlide !== null}>
          {saving ? 'Saving…' : 'Save settings'}
        </button>
      </div>
    </div>
  );
};

export default AdminSettings;
