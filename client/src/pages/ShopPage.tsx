import { useEffect, useState } from 'react';
import { useParams, useSearchParams, useNavigate, Link } from 'react-router-dom';
import api from '../services/api';
import type { Product, Category } from '../types';
import { ProductGrid, ProductGridSkeleton } from '../components/ProductCard';
import { Separator } from '../components/SectionTitle';
import { useSettings } from '../context/SettingsContext';
import { usePageTitle } from '../utils/usePageTitle';
import RadioSelect from '../components/RadioSelect';

const SORT_OPTIONS = [
  { value: '', label: 'Default' },
  { value: 'popularity', label: 'Popularity' },
  { value: 'latest', label: 'Latest' },
  { value: 'price-asc', label: 'Price: Low to High' },
  { value: 'price-desc', label: 'Price: High to Low' },
];
const PER_PAGE = 12;

const ShopPage = () => {
  const { slug } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { categories } = useSettings();
  const [products, setProducts] = useState<Product[] | null>(null);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [category, setCategory] = useState<Category | null>(null);
  const [notFound, setNotFound] = useState(false);

  const sort = params.get('orderby') || '';
  const page = Math.max(1, parseInt(params.get('page') || '1', 10) || 1);
  const search = params.get('s') || '';

  useEffect(() => {
    setNotFound(false);
    if (!slug) {
      setCategory(null);
      return;
    }
    api
      .get(`/categories/${slug}`)
      .then((r) => setCategory(r.data.data))
      .catch(() => setNotFound(true));
  }, [slug]);

  useEffect(() => {
    setProducts(null);
    api
      .get('/products', { params: { category: slug, sort: sort || undefined, page, limit: PER_PAGE, search: search || undefined } })
      .then((r) => {
        setProducts(r.data.data);
        setTotal(r.data.total);
        setPages(r.data.pages);
      })
      .catch(() => setProducts([]));
  }, [slug, sort, page, search]);

  const title = search ? `Search results: “${search}”` : category ? category.name : 'Shop Cakes';
  usePageTitle(search ? `Search results for “${search}”` : category?.name || 'Shop Cakes');

  const setParam = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next);
    if (key === 'page') window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (notFound) {
    return (
      <div className="container page-pad">
        <h1 className="page-heading">Category not found</h1>
        <p>
          <Link to="/shop-cakes">Return to shop</Link>
        </p>
      </div>
    );
  }

  const from = total ? (page - 1) * PER_PAGE + 1 : 0;
  const to = Math.min(total, page * PER_PAGE);

  return (
    <div className="shop-page-wrap">
      <div className="page-hero-band">
        <div className="container">
          <nav className="breadcrumbs" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <span className="breadcrumbs-sep" aria-hidden="true">/</span>
            {slug || search ? (
              <>
                <Link to="/shop-cakes">Shop Cakes</Link>
                <span className="breadcrumbs-sep" aria-hidden="true">/</span>
                <span>{title}</span>
              </>
            ) : (
              <span>Shop Cakes</span>
            )}
          </nav>
          <span className="section-kicker">Patisserie Menu</span>
          <h1 className="page-heading">{title}</h1>
          <Separator />
          {category?.description ? (
            <p className="shop-description">{category.description}</p>
          ) : (
            <p className="shop-description">Handcrafted fresh in Coimbatore — explore our signature flavours, celebration tiers, and artisanal desserts.</p>
          )}
        </div>
      </div>

      <div className="container page-pad shop-page">
        <div className="shop-categories" aria-label="Cake categories">
          <Link to="/shop-cakes" className={!slug ? 'active' : ''}>
            All Cakes
          </Link>
          {categories.map((c) => (
            <Link key={c.slug} to={`/product-category/${c.slug}`} className={slug === c.slug ? 'active' : ''}>
              {c.name}
              {c.count != null && <span className="cat-pill-count">{c.count}</span>}
            </Link>
          ))}
        </div>

        {/* Phones: category and sort as two dropdowns instead of pill rows */}
        <div className="shop-filters-mobile">
          <div className="shop-filter">
            <span className="shop-filter-label">Category</span>
            <RadioSelect
              ariaLabel="Cake category"
              value={slug || ''}
              onChange={(v) => navigate(v ? `/product-category/${v}` : '/shop-cakes')}
              options={[
                { value: '', label: 'All Cakes' },
                ...categories.map((c) => ({ value: c.slug, label: c.count != null ? `${c.name} (${c.count})` : c.name })),
              ]}
            />
          </div>
          <div className="shop-filter">
            <span className="shop-filter-label">Sort by</span>
            <RadioSelect ariaLabel="Sort cakes" value={sort} onChange={(v) => setParam('orderby', v)} options={SORT_OPTIONS} />
          </div>
        </div>

        <div className="shop-toolbar">
          <p className="result-count">
            {products === null
              ? 'Loading…'
              : total === 0
                ? 'No products were found matching your selection.'
                : total <= PER_PAGE
                  ? `Showing all ${total} results`
                  : `Showing ${from}–${to} of ${total} results`}
          </p>
          <div className="sort-radios" role="radiogroup" aria-label="Sort cakes">
            <span className="sort-radios-label">Sort by:</span>
            {SORT_OPTIONS.map((o) => {
              const active = sort === o.value;
              return (
                <label key={o.value || 'default'} className={`radio-pill${active ? ' active' : ''}`}>
                  <input
                    type="radio"
                    name="shop-sort"
                    value={o.value}
                    checked={active}
                    onChange={() => setParam('orderby', o.value)}
                  />
                  <span className="radio-dot" aria-hidden />
                  <span>{o.label}</span>
                </label>
              );
            })}
          </div>
        </div>

        {products === null ? <ProductGridSkeleton count={8} /> : <ProductGrid products={products} />}

        {pages > 1 && (
          <nav className="pagination" aria-label="Pagination">
            {page > 1 && <button onClick={() => setParam('page', String(page - 1))}>←</button>}
            {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
              <button key={p} className={p === page ? 'current' : ''} aria-current={p === page ? 'page' : undefined} onClick={() => setParam('page', String(p))}>
                {p}
              </button>
            ))}
            {page < pages && <button onClick={() => setParam('page', String(page + 1))}>→</button>}
          </nav>
        )}
      </div>
    </div>
  );
};

export default ShopPage;
