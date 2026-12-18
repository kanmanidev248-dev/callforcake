import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ZoomIn, X, Clock, Store, Sparkles, ShoppingBag, Zap } from 'lucide-react';
import api, { assetUrl } from '../services/api';
import type { Product, Variation } from '../types';
import { useCart } from '../context/CartContext';
import { useSettings } from '../context/SettingsContext';
import { ProductGrid } from '../components/ProductCard';
import { Loader, QuantityInput } from '../components/Common';
import { formatPrice } from '../utils/format';
import { usePageTitle } from '../utils/usePageTitle';
import NotFoundPage from './NotFoundPage';

const ProductPage = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { add } = useCart();
  const { categories } = useSettings();
  const [product, setProduct] = useState<Product | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [missing, setMissing] = useState(false);
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [qty, setQty] = useState(1);
  const [activeImage, setActiveImage] = useState(0);
  const [zoom, setZoom] = useState(false);

  useEffect(() => {
    setProduct(null);
    setMissing(false);
    setSelected({});
    setQty(1);
    setActiveImage(0);
    api
      .get(`/products/${slug}`)
      .then((r) => {
        const prod: Product = r.data.data;
        setProduct(prod);
        setRelated(r.data.related);
        if (prod.variations?.length && prod.attributes?.length) {
          const first = prod.variations.find((v) => v.inStock !== false) || prod.variations[0];
          if (first?.attributes) {
            const init: Record<string, string> = {};
            for (const a of prod.attributes) {
              if (first.attributes[a.name]) init[a.name] = first.attributes[a.name];
            }
            setSelected(init);
          }
        }
      })
      .catch(() => setMissing(true));
  }, [slug]);

  usePageTitle(product?.name);

  const variation: Variation | undefined = useMemo(() => {
    if (!product?.variations?.length) return undefined;
    if (product.attributes.some((a) => !selected[a.name])) return undefined;
    return product.variations.find((v) => product.attributes.every((a) => v.attributes?.[a.name] === selected[a.name]));
  }, [product, selected]);

  /** An option is selectable if some in-stock variation matches it plus the other current choices. */
  const isOptionAvailable = (attr: string, option: string) =>
    !!product?.variations?.some(
      (v) =>
        v.inStock !== false &&
        v.attributes?.[attr] === option &&
        Object.entries(selected).every(([k, val]) => k === attr || !val || v.attributes?.[k] === val)
    );

  if (missing) return <NotFoundPage />;
  if (!product) return <div className="page-pad"><Loader /></div>;

  const isVariable = (product.variations?.length || 0) > 0;
  const allChosen = product.attributes.every((a) => selected[a.name]);
  const price = isVariable ? variation?.price : product.basePrice;
  const canAdd = isVariable ? !!variation && variation.inStock !== false : product.inStock !== false && product.basePrice != null;
  const productCats = categories.filter((c) => product.categories.includes(c.slug));
  const images = product.images.length ? product.images : [{ url: '', alt: product.name }];

  const addToCart = (goToCart = false) => {
    if (!canAdd) {
      toast.error(isVariable && !allChosen ? 'Please select some product options before adding this product to your cart.' : 'Sorry, this product is unavailable. Please choose a different combination.');
      return;
    }
    add({
      productId: product._id,
      variationId: variation?._id,
      name: product.name,
      slug: product.slug,
      image: product.images[0]?.thumb || product.images[0]?.url || '',
      attributes: variation?.attributes || {},
      price: price!,
      quantity: qty,
    });
    if (goToCart) {
      navigate('/cart');
      return;
    }
    toast.success(
      (t) => (
        <span>
          “{product.name}” has been added to your cart.{' '}
          <Link to="/cart" onClick={() => toast.dismiss(t.id)} className="toast-link">
            View cart
          </Link>
        </span>
      ),
      { duration: 5000 }
    );
  };

  return (
    <div className="container page-pad product-page">
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <Link to="/">Home</Link>
        <span className="breadcrumbs-sep" aria-hidden="true">/</span>
        <Link to="/shop-cakes">Shop Cakes</Link>
        {productCats[0] && (
          <>
            <span className="breadcrumbs-sep" aria-hidden="true">/</span>
            <Link to={`/product-category/${productCats[0].slug}`}>{productCats[0].name}</Link>
          </>
        )}
        <span className="breadcrumbs-sep" aria-hidden="true">/</span>
        <span>{product.name}</span>
      </nav>

      <div className="product-layout">
        <div className="product-gallery">
          <div className="product-main-image">
            {images[activeImage]?.url ? (
              <>
                <img src={assetUrl(images[activeImage].url)} alt={images[activeImage].alt || product.name} />
                <button className="zoom-button" onClick={() => setZoom(true)} aria-label="View larger image">
                  <ZoomIn size={18} />
                </button>
              </>
            ) : (
              <div className="product-card-noimg" />
            )}
          </div>
          {images.length > 1 && (
            <div className="product-thumbs">
              {images.map((im, i) => (
                <button key={im.url} className={i === activeImage ? 'active' : ''} onClick={() => setActiveImage(i)} aria-label={`Show image ${i + 1}`}>
                  <img src={assetUrl(im.thumb || im.url)} alt="" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="product-summary">
          {productCats[0] && (
            <Link to={`/product-category/${productCats[0].slug}`} className="product-eyebrow">
              {productCats[0].name}
            </Link>
          )}
          <h1 className="product-title">{product.name}</h1>
          <p className="product-price">
            {price != null ? (
              formatPrice(price)
            ) : (
              <>
                {product.minPrice !== product.maxPrice && <span className="price-from">From </span>}
                {formatPrice(product.minPrice)}
              </>
            )}
          </p>
          {product.shortDescription && <p className="product-short">{product.shortDescription}</p>}

          <form
            className="cart-form"
            onSubmit={(e) => {
              e.preventDefault();
              addToCart();
            }}
          >
            {product.attributes.map((attr) => (
              <div className="variation-row" key={attr.name}>
                <span className="variation-label" id={`attr-${attr.name}`}>
                  {attr.name}
                </span>
                <div className="swatches" role="radiogroup" aria-labelledby={`attr-${attr.name}`}>
                  {attr.options.map((opt) => {
                    const avail = isOptionAvailable(attr.name, opt);
                    const on = selected[attr.name] === opt;
                    return (
                      <button
                        type="button"
                        role="radio"
                        aria-checked={on}
                        key={opt}
                        disabled={!avail}
                        className={`swatch${on ? ' selected' : ''}`}
                        onClick={() => setSelected((s) => ({ ...s, [attr.name]: on ? '' : opt }))}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            {isVariable && allChosen && !variation && <p className="variation-unavailable">Sorry, this product is unavailable. Please choose a different combination.</p>}
            {variation && !variation.inStock && <p className="variation-unavailable">Out of stock</p>}

            {/* row 1: quantity with the clear (✕) button beside it; row 2: the two actions */}
            <div className="purchase-actions">
              <div className="qty-line">
                <QuantityInput value={qty} onChange={setQty} label={`${product.name} quantity`} />
                {isVariable && Object.values(selected).some(Boolean) && (
                  <button type="button" className="reset-variations" onClick={() => setSelected({})} aria-label="Clear selection" title="Clear selection">
                    <X size={16} strokeWidth={2} aria-hidden />
                  </button>
                )}
              </div>
              <button type="submit" className={`btn add-to-cart${canAdd ? '' : ' disabled'}`} aria-disabled={!canAdd}>
                <ShoppingBag size={16} strokeWidth={1.9} aria-hidden />
                <span>Add to cart</span>
              </button>
              <button type="button" className="btn btn-outline buy-now" onClick={() => addToCart(true)} aria-disabled={!canAdd}>
                <Zap size={16} strokeWidth={1.9} aria-hidden />
                <span>Buy now</span>
              </button>
            </div>
          </form>

          <div className="product-trust-strip">
            <span><Clock size={15} /> 4-Hour Coimbatore Delivery</span>
            <span><Store size={15} /> Express Boutique Pickup</span>
            <span><Sparkles size={15} /> Freshly Baked to Order</span>
          </div>

          {productCats.length > 0 && (
            <p className="product-meta">
              Category:{' '}
              {productCats.map((c, i) => (
                <span key={c.slug}>
                  {i > 0 && ', '}
                  <Link to={`/product-category/${c.slug}`}>{c.name}</Link>
                </span>
              ))}
            </p>
          )}
        </div>
      </div>

      {product.description && (
        <section className="product-tabs">
          <div className="tabs-nav">
            <button className="active">Description</button>
          </div>
          <div className="product-description rich-text">
            <h2>Description</h2>
            <div dangerouslySetInnerHTML={{ __html: product.description }} />
          </div>
        </section>
      )}

      {related.length > 0 && (
        <section className="related-products">
          <h2>Related products</h2>
          <ProductGrid products={related} />
        </section>
      )}

      {zoom && images[activeImage]?.url && (
        <div className="lightbox" role="dialog" aria-modal="true" aria-label={product.name} onClick={() => setZoom(false)}>
          <button className="lightbox-close" aria-label="Close">
            <X size={28} />
          </button>
          <img src={assetUrl(images[activeImage].url)} alt={images[activeImage].alt || product.name} onClick={(e) => e.stopPropagation()} />
        </div>
      )}
    </div>
  );
};

export default ProductPage;
