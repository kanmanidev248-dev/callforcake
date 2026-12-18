import { useState, FormEvent } from 'react';
import toast from 'react-hot-toast';
import { Pencil, Trash2, ExternalLink } from 'lucide-react';
import api, { errorMessage } from '../../services/api';
import type { Category } from '../../types';
import { Loader } from '../../components/Common';
import { useSettings } from '../../context/SettingsContext';
import { usePageTitle } from '../../utils/usePageTitle';

const BLANK = { name: '', slug: '', description: '', sortOrder: '0' };

const AdminCategories = () => {
  usePageTitle('Categories');
  const { categories, settings, reload } = useSettings();
  const [editing, setEditing] = useState<Category | null>(null);
  const [form, setForm] = useState(BLANK);
  const [saving, setSaving] = useState(false);

  const startEdit = (c: Category) => {
    setEditing(c);
    setForm({ name: c.name, slug: c.slug, description: c.description || '', sortOrder: String(c.sortOrder ?? 0) });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const reset = () => {
    setEditing(null);
    setForm(BLANK);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) await api.put(`/categories/${editing._id}`, form);
      else await api.post('/categories', form);
      toast.success(editing ? 'Category saved.' : 'Category added.');
      reset();
      await reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (c: Category) => {
    const msg = c.count
      ? `Delete “${c.name}”? Its ${c.count} product(s) stay in the shop but lose this category.`
      : `Delete “${c.name}”?`;
    if (!window.confirm(msg)) return;
    try {
      await api.delete(`/categories/${c._id}`);
      toast.success('Category deleted.');
      if (editing?._id === c._id) reset();
      await reload();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <div>
      <h1 className="admin-title">Categories</h1>
      <div className="admin-two-col">
        <section className="admin-card">
          {!settings ? (
            <Loader />
          ) : categories.length === 0 ? (
            <p className="muted">No categories yet.</p>
          ) : (
            <div className="table-scroll">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Slug</th>
                    <th className="num">Products</th>
                    <th className="num">Order</th>
                    <th aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {categories.map((c) => (
                    <tr key={c._id} className={editing?._id === c._id ? 'row-active' : ''}>
                      <td>
                        <strong>{c.name}</strong>
                        {c.description && <div className="muted small clamp-1">{c.description}</div>}
                      </td>
                      <td className="small">{c.slug}</td>
                      <td className="num">{c.count ?? 0}</td>
                      <td className="num">{c.sortOrder}</td>
                      <td className="row-actions">
                        <button onClick={() => startEdit(c)} aria-label={`Edit ${c.name}`} title="Edit">
                          <Pencil size={16} />
                        </button>
                        <a href={`/product-category/${c.slug}`} target="_blank" rel="noopener noreferrer" aria-label={`View ${c.name}`} title="View on site">
                          <ExternalLink size={16} />
                        </a>
                        <button className="danger" onClick={() => remove(c)} aria-label={`Delete ${c.name}`} title="Delete">
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <aside>
          <form className="admin-card" onSubmit={submit}>
            <h2>{editing ? `Edit “${editing.name}”` : 'Add category'}</h2>
            <label className="admin-field">
              <span>Name *</span>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={80} />
            </label>
            <label className="admin-field">
              <span>Slug</span>
              <input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} placeholder="Created from the name if left empty" />
              {editing && <small className="muted">Changing the slug changes the category’s web address.</small>}
            </label>
            <label className="admin-field">
              <span>Description</span>
              <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={1000} />
            </label>
            <label className="admin-field">
              <span>Sort order</span>
              <input type="number" value={form.sortOrder} onChange={(e) => setForm({ ...form, sortOrder: e.target.value })} />
            </label>
            <div className="btn-row">
              <button className="admin-btn" disabled={saving}>
                {saving ? 'Saving…' : editing ? 'Save category' : 'Add category'}
              </button>
              {editing && (
                <button type="button" className="admin-btn secondary" onClick={reset}>
                  Cancel
                </button>
              )}
            </div>
          </form>
        </aside>
      </div>
    </div>
  );
};

export default AdminCategories;
