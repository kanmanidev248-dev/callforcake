import { useEffect, useMemo, useState, FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, ArrowRight, Trash2, Upload, Plus, Wand2, ExternalLink } from 'lucide-react';
import api, { assetUrl, errorMessage } from '../../services/api';
import type { Product, ProductImage } from '../../types';
import { Loader } from '../../components/Common';
import { useSettings } from '../../context/SettingsContext';
import { usePageTitle } from '../../utils/usePageTitle';
import { moveItem, splitList, uploadImages } from './adminUtils';

interface AttrRow {
  name: string;
  options: string; // comma-separated while editing
}

interface VarRow {
  _id?: string;
  attributes: Record<string, string>;
  price: string;
  regularPrice: string;
  sku: string;
  inStock: boolean;
}

interface FormState {
  name: string;
  slug: string;
  status: 'published' | 'draft';
  shortDescription: string;
  description: string;
  categories: string[];
  images: ProductImage[];
  basePrice: string;
  inStock: boolean;
  menuOrder: string;
  featuredOrder: string;
  attributes: AttrRow[];
  variations: VarRow[];
}

const EMPTY: FormState = {
  name: '',
  slug: '',
  status: 'published',
  shortDescription: '',
  description: '',
  categories: [],
  images: [],
  basePrice: '',
  inStock: true,
  menuOrder: '0',
  featuredOrder: '',
  attributes: [],
  variations: [],
};

const str = (n: number | null | undefined) => (n == null ? '' : String(n));
const comboKey = (attrs: Record<string, string>, names: string[]) => names.map((n) => attrs[n] || '').join('|');

const fromProduct = (p: Product): FormState => ({
  name: p.name,
  slug: p.slug,
  status: p.status || 'published',
  shortDescription: p.shortDescription || '',
  description: p.description || '',
  categories: p.categories || [],
  images: p.images || [],
  basePrice: str(p.basePrice),
  inStock: p.inStock !== false,
  menuOrder: str(p.menuOrder ?? 0),
  featuredOrder: str(p.featuredOrder),
  attributes: (p.attributes || []).map((a) => ({ name: a.name, options: a.options.join(', ') })),
  variations: (p.variations || []).map((v) => ({
    _id: v._id,
    attributes: { ...v.attributes },
    price: str(v.price),
    regularPrice: v.regularPrice && v.regularPrice !== v.price ? str(v.regularPrice) : '',
    sku: v.sku || '',
    inStock: v.inStock !== false,
  })),
});

const AdminProductEdit = () => {
  const { id } = useParams();
  const isNew = !id;
  const navigate = useNavigate();
  const { categories } = useSettings();
  const [form, setForm] = useState<FormState | null>(isNew ? EMPTY : null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [bulkPrice, setBulkPrice] = useState('');
  usePageTitle(isNew ? 'Add product' : form?.name || 'Edit product');

  useEffect(() => {
    if (isNew) {
      setForm(EMPTY);
      return;
    }
    api
      .get(`/products/admin/${id}`)
      .then((r) => setForm(fromProduct(r.data.data)))
      .catch((err) => {
        toast.error(errorMessage(err));
        navigate('/admin/products');
      });
  }, [id, isNew, navigate]);

  const attrNames = useMemo(() => (form?.attributes || []).map((a) => a.name.trim()).filter(Boolean), [form?.attributes]);

  /** Variations whose options no longer exist in the attribute list. */
  const staleCount = useMemo(() => {
    if (!form) return 0;
    const valid = new Map(form.attributes.map((a) => [a.name.trim(), new Set(splitList(a.options))]));
    return form.variations.filter((v) => attrNames.some((n) => !valid.get(n)?.has(v.attributes[n] || ''))).length;
  }, [form, attrNames]);

  if (!form) return <Loader />;

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => (f ? { ...f, [key]: value } : f));

  const toggleCategory = (slug: string) =>
    set('categories', form.categories.includes(slug) ? form.categories.filter((c) => c !== slug) : [...form.categories, slug]);

  const onUpload = async (files: FileList | null) => {
    if (!files?.length) return;
    setUploading(true);
    try {
      const uploaded = await uploadImages(files, 'products');
      set('images', [...form.images, ...uploaded.map((i) => ({ ...i, alt: form.name }))]);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  const setAttr = (i: number, patch: Partial<AttrRow>) => set('attributes', form.attributes.map((a, idx) => (idx === i ? { ...a, ...patch } : a)));
  const setVar = (i: number, patch: Partial<VarRow>) => set('variations', form.variations.map((v, idx) => (idx === i ? { ...v, ...patch } : v)));

  /** Builds one variation per combination of options, keeping prices already entered. */
  const generateVariations = () => {
    const attrs = form.attributes.map((a) => ({ name: a.name.trim(), options: splitList(a.options) })).filter((a) => a.name && a.options.length);
    if (!attrs.length) {
      toast.error('Add at least one attribute with options first.');
      return;
    }
    const names = attrs.map((a) => a.name);
    let combos: Record<string, string>[] = [{}];
    for (const a of attrs) combos = combos.flatMap((c) => a.options.map((o) => ({ ...c, [a.name]: o })));
    const existing = new Map(form.variations.map((v) => [comboKey(v.attributes, names), v]));
    const next = combos.map((c) => existing.get(comboKey(c, names)) || { attributes: c, price: '', regularPrice: '', sku: '', inStock: true });
    set('variations', next);
    toast.success(`${next.length} variations ready. Enter a price for each one.`);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const isVariable = form.variations.length > 0;
    if (isVariable && form.variations.some((v) => v.price.trim() === '' || Number(v.price) < 0)) {
      toast.error('Enter a price for every variation.');
      return;
    }
    if (!isVariable && form.basePrice.trim() === '') {
      toast.error('Enter a price, or add variations.');
      return;
    }
    const body = {
      name: form.name,
      slug: form.slug,
      status: form.status,
      shortDescription: form.shortDescription,
      description: form.description,
      categories: form.categories,
      images: form.images,
      basePrice: isVariable ? '' : form.basePrice,
      inStock: form.inStock,
      menuOrder: form.menuOrder,
      featuredOrder: form.featuredOrder,
      attributes: form.attributes.map((a) => ({ name: a.name.trim(), options: splitList(a.options) })),
      variations: form.variations.map((v) => ({
        _id: v._id,
        attributes: v.attributes,
        price: Number(v.price),
        regularPrice: v.regularPrice ? Number(v.regularPrice) : Number(v.price),
        sku: v.sku,
        inStock: v.inStock,
      })),
    };
    setSaving(true);
    try {
      const r = isNew ? await api.post('/products', body) : await api.put(`/products/${id}`, body);
      toast.success(isNew ? 'Product created.' : 'Product saved.');
      if (isNew) navigate(`/admin/products/${r.data.data._id}`, { replace: true });
      else setForm(fromProduct(r.data.data));
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!window.confirm(`Delete “${form.name}”? This cannot be undone.`)) return;
    try {
      await api.delete(`/products/${id}`);
      toast.success('Product deleted.');
      navigate('/admin/products');
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <form onSubmit={submit}>
      <p>
        <Link to="/admin/products">← All products</Link>
      </p>
      <div className="admin-title-row">
        <h1 className="admin-title">{isNew ? 'Add product' : 'Edit product'}</h1>
        {!isNew && form.status === 'published' && (
          <a href={`/product/${form.slug}`} target="_blank" rel="noopener noreferrer" className="admin-btn secondary">
            <ExternalLink size={16} /> View on site
          </a>
        )}
      </div>

      <div className="admin-two-col">
        <div>
          <section className="admin-card">
            <label className="admin-field">
              <span>Product name *</span>
              <input required value={form.name} onChange={(e) => set('name', e.target.value)} maxLength={120} />
            </label>
            <label className="admin-field">
              <span>URL slug</span>
              <input value={form.slug} onChange={(e) => set('slug', e.target.value)} placeholder="Created from the name if left empty" />
              <small className="muted">/product/{form.slug || '…'}</small>
            </label>
            <label className="admin-field">
              <span>Short description</span>
              <textarea rows={3} value={form.shortDescription} onChange={(e) => set('shortDescription', e.target.value)} maxLength={1000} />
            </label>
            <label className="admin-field">
              <span>Description (HTML allowed)</span>
              <textarea rows={8} className="mono" value={form.description} onChange={(e) => set('description', e.target.value)} />
            </label>
          </section>

          <section className="admin-card">
            <h2>Images</h2>
            <p className="muted small">The first image is the main product image. Use the arrows to reorder.</p>
            <div className="image-list">
              {form.images.map((img, i) => (
                <div className="image-item" key={img.url + i}>
                  <img src={assetUrl(img.thumb || img.url)} alt="" />
                  <input
                    value={img.alt || ''}
                    placeholder="Alt text"
                    aria-label={`Alt text for image ${i + 1}`}
                    onChange={(e) => set('images', form.images.map((x, idx) => (idx === i ? { ...x, alt: e.target.value } : x)))}
                  />
                  <div className="image-actions">
                    <button type="button" onClick={() => set('images', moveItem(form.images, i, i - 1))} disabled={i === 0} aria-label="Move left">
                      <ArrowLeft size={14} />
                    </button>
                    <button type="button" onClick={() => set('images', moveItem(form.images, i, i + 1))} disabled={i === form.images.length - 1} aria-label="Move right">
                      <ArrowRight size={14} />
                    </button>
                    <button type="button" className="danger" onClick={() => set('images', form.images.filter((_, idx) => idx !== i))} aria-label="Remove image">
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
              <label className={`image-upload${uploading ? ' busy' : ''}`}>
                <Upload size={22} />
                <span>{uploading ? 'Uploading…' : 'Upload images'}</span>
                <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden disabled={uploading} onChange={(e) => {
                  onUpload(e.target.files);
                  e.target.value = '';
                }} />
              </label>
            </div>
          </section>

          <section className="admin-card">
            <h2>Options &amp; prices</h2>
            <p className="muted small">
              Leave attributes empty for a single-price product. For cakes sold by weight or egg/eggless, add attributes (e.g. <em>Weight</em>: 500 gm, 1 kg) and
              generate the variations.
            </p>

            {form.attributes.map((a, i) => (
              <div className="attr-row" key={i}>
                <input placeholder="Attribute, e.g. Weight" value={a.name} onChange={(e) => setAttr(i, { name: e.target.value })} aria-label="Attribute name" />
                <input placeholder="Options, comma-separated: 500 gm, 1 kg" value={a.options} onChange={(e) => setAttr(i, { options: e.target.value })} aria-label="Attribute options" />
                <button type="button" className="icon-btn danger" onClick={() => set('attributes', form.attributes.filter((_, idx) => idx !== i))} aria-label="Remove attribute">
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
            <div className="btn-row">
              <button type="button" className="admin-btn secondary" onClick={() => set('attributes', [...form.attributes, { name: '', options: '' }])}>
                <Plus size={16} /> Add attribute
              </button>
              {form.attributes.length > 0 && (
                <button type="button" className="admin-btn secondary" onClick={generateVariations}>
                  <Wand2 size={16} /> Generate variations
                </button>
              )}
            </div>

            {form.variations.length > 0 ? (
              <>
                {staleCount > 0 && (
                  <p className="admin-warning">
                    {staleCount} variation(s) use options that are no longer listed. Click “Generate variations” to tidy them up.
                  </p>
                )}
                <div className="bulk-row">
                  <input type="number" min={0} step="0.01" placeholder="Price for all" value={bulkPrice} onChange={(e) => setBulkPrice(e.target.value)} aria-label="Price for all variations" />
                  <button
                    type="button"
                    className="admin-btn secondary"
                    disabled={bulkPrice === ''}
                    onClick={() => set('variations', form.variations.map((v) => ({ ...v, price: bulkPrice })))}
                  >
                    Apply to all
                  </button>
                </div>
                <div className="table-scroll">
                  <table className="admin-table variations-table">
                    <thead>
                      <tr>
                        {attrNames.map((n) => (
                          <th key={n}>{n}</th>
                        ))}
                        <th>Price (₹) *</th>
                        <th>Regular (₹)</th>
                        <th>SKU</th>
                        <th>In stock</th>
                        <th aria-label="Remove" />
                      </tr>
                    </thead>
                    <tbody>
                      {form.variations.map((v, i) => (
                        <tr key={v._id || comboKey(v.attributes, attrNames) + i}>
                          {attrNames.map((n) => (
                            <td key={n}>{v.attributes[n] || <span className="text-bad">—</span>}</td>
                          ))}
                          <td>
                            <input type="number" min={0} step="0.01" required value={v.price} onChange={(e) => setVar(i, { price: e.target.value })} aria-label="Price" />
                          </td>
                          <td>
                            <input type="number" min={0} step="0.01" value={v.regularPrice} onChange={(e) => setVar(i, { regularPrice: e.target.value })} placeholder="—" aria-label="Regular price" />
                          </td>
                          <td>
                            <input value={v.sku} onChange={(e) => setVar(i, { sku: e.target.value })} aria-label="SKU" />
                          </td>
                          <td className="center">
                            <input type="checkbox" checked={v.inStock} onChange={(e) => setVar(i, { inStock: e.target.checked })} aria-label="In stock" />
                          </td>
                          <td>
                            <button type="button" className="icon-btn danger" onClick={() => set('variations', form.variations.filter((_, idx) => idx !== i))} aria-label="Remove variation">
                              <Trash2 size={15} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <div className="admin-grid-2">
                <label className="admin-field">
                  <span>Price (₹) *</span>
                  <input type="number" min={0} step="0.01" value={form.basePrice} onChange={(e) => set('basePrice', e.target.value)} />
                </label>
                <label className="admin-field checkbox-field">
                  <input type="checkbox" checked={form.inStock} onChange={(e) => set('inStock', e.target.checked)} />
                  <span>In stock</span>
                </label>
              </div>
            )}
          </section>
        </div>

        <aside>
          <section className="admin-card">
            <h2>Publish</h2>
            <label className="admin-field">
              <span>Status</span>
              <select value={form.status} onChange={(e) => set('status', e.target.value as FormState['status'])}>
                <option value="published">Published</option>
                <option value="draft">Draft (hidden from the shop)</option>
              </select>
            </label>
            <button className="admin-btn block" disabled={saving || uploading}>
              {saving ? 'Saving…' : isNew ? 'Create product' : 'Save changes'}
            </button>
            {!isNew && (
              <button type="button" className="admin-btn danger block" onClick={remove}>
                <Trash2 size={16} /> Delete product
              </button>
            )}
          </section>

          <section className="admin-card">
            <h2>Categories</h2>
            <div className="check-list">
              {categories.map((c) => (
                <label key={c.slug} className="checkbox-field">
                  <input type="checkbox" checked={form.categories.includes(c.slug)} onChange={() => toggleCategory(c.slug)} />
                  <span>{c.name}</span>
                </label>
              ))}
              {!categories.length && <p className="muted small">No categories yet.</p>}
            </div>
          </section>

          <section className="admin-card">
            <h2>Display</h2>
            <label className="admin-field">
              <span>Sort order in shop</span>
              <input type="number" value={form.menuOrder} onChange={(e) => set('menuOrder', e.target.value)} />
              <small className="muted">Lower numbers appear first.</small>
            </label>
            <label className="admin-field">
              <span>Homepage position</span>
              <input type="number" min={0} value={form.featuredOrder} onChange={(e) => set('featuredOrder', e.target.value)} placeholder="Not on homepage" />
              <small className="muted">Shows the cake in “Fresh Cake Delivery in Coimbatore”. Leave empty to hide it there.</small>
            </label>
          </section>
        </aside>
      </div>
    </form>
  );
};

export default AdminProductEdit;
