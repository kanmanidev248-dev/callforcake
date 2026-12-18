import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Plus, Pencil, Trash2, ExternalLink, Star } from 'lucide-react';
import api, { assetUrl, errorMessage } from '../../services/api';
import type { Product } from '../../types';
import { Loader } from '../../components/Common';
import { useSettings } from '../../context/SettingsContext';
import { formatPrice } from '../../utils/format';
import { usePageTitle } from '../../utils/usePageTitle';

const AdminProducts = () => {
  usePageTitle('Products');
  const { categories } = useSettings();
  const [products, setProducts] = useState<Product[] | null>(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');

  const load = () =>
    api
      .get('/products/admin/all')
      .then((r) => setProducts(r.data.data))
      .catch((err) => {
        toast.error(errorMessage(err));
        setProducts([]);
      });

  useEffect(() => {
    load();
  }, []);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (products || []).filter(
      (p) =>
        (!q || p.name.toLowerCase().includes(q) || p.slug.includes(q)) &&
        (!category || p.categories.includes(category)) &&
        (!status || p.status === status)
    );
  }, [products, search, category, status]);

  const remove = async (p: Product) => {
    if (!window.confirm(`Delete “${p.name}”? This cannot be undone.`)) return;
    try {
      await api.delete(`/products/${p._id}`);
      setProducts((list) => (list || []).filter((x) => x._id !== p._id));
      toast.success('Product deleted.');
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  const catName = (slug: string) => categories.find((c) => c.slug === slug)?.name || slug;

  return (
    <div>
      <div className="admin-title-row">
        <h1 className="admin-title">Products</h1>
        <Link to="/admin/products/new" className="admin-btn">
          <Plus size={16} /> Add product
        </Link>
      </div>

      <div className="admin-filters">
        <input type="search" placeholder="Search products" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search products" />
        <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category">
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
          <option value="">Any status</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
        </select>
      </div>

      <section className="admin-card">
        {!products ? (
          <Loader />
        ) : visible.length === 0 ? (
          <p className="muted">No products found.</p>
        ) : (
          <div className="table-scroll">
            <table className="admin-table">
              <thead>
                <tr>
                  <th aria-label="Image" />
                  <th>Name</th>
                  <th>Categories</th>
                  <th className="num">Price</th>
                  <th>Stock</th>
                  <th>Status</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {visible.map((p) => (
                  <tr key={p._id}>
                    <td className="thumb-cell">{p.images[0] && <img src={assetUrl(p.images[0].thumb || p.images[0].url)} alt="" />}</td>
                    <td>
                      <Link to={`/admin/products/${p._id}`}>
                        <strong>{p.name}</strong>
                      </Link>
                      {p.featuredOrder != null && (
                        <span className="featured-flag" title={`Shown on the homepage (position ${p.featuredOrder})`}>
                          <Star size={12} /> Home
                        </span>
                      )}
                      <div className="muted small">
                        {(p.variations?.length || 0) > 0 ? `${p.variations!.length} variations` : 'Simple product'}
                      </div>
                    </td>
                    <td className="small">{p.categories.map(catName).join(', ') || '—'}</td>
                    <td className="num">
                      {p.minPrice === p.maxPrice ? formatPrice(p.minPrice) : `${formatPrice(p.minPrice)} – ${formatPrice(p.maxPrice)}`}
                    </td>
                    <td>{p.inStock === false ? <span className="text-bad">Out of stock</span> : <span className="text-ok">In stock</span>}</td>
                    <td>
                      <span className={`status-badge ${p.status === 'draft' ? 'status-refunded' : 'status-completed'}`}>
                        {p.status === 'draft' ? 'Draft' : 'Published'}
                      </span>
                    </td>
                    <td className="row-actions">
                      <Link to={`/admin/products/${p._id}`} aria-label={`Edit ${p.name}`} title="Edit">
                        <Pencil size={16} />
                      </Link>
                      {p.status !== 'draft' && (
                        <a href={`/product/${p.slug}`} target="_blank" rel="noopener noreferrer" aria-label={`View ${p.name}`} title="View on site">
                          <ExternalLink size={16} />
                        </a>
                      )}
                      <button onClick={() => remove(p)} aria-label={`Delete ${p.name}`} title="Delete" className="danger">
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {products && <p className="muted small table-count">{visible.length} of {products.length} products</p>}
      </section>
    </div>
  );
};

export default AdminProducts;
