import { Link } from 'react-router-dom';
import { ArrowUpRight, ShoppingBag } from 'lucide-react';
import toast from 'react-hot-toast';
import type { Product } from '../types';
import { assetUrl } from '../services/api';
import { formatPrice } from '../utils/format';
import { useSettings } from '../context/SettingsContext';
import { useCart } from '../context/CartContext';

interface Props {
  product: Product;
  showCategory?: boolean;
  titleTag?: 'h4' | 'h5';
}

const ProductCard = ({ product, showCategory = true, titleTag: Title = 'h4' }: Props) => {
  const { categories } = useSettings();
  const { add } = useCart();
  const img = product.images?.[0];
  const cat = categories.find((c) => product.categories?.includes(c.slug));
  const variable = (product.attributes?.length || 0) > 0 || (product.variations?.length || 0) > 0;
  const quickPrice = product.basePrice ?? product.minPrice;
  const canQuickAdd = !variable && product.inStock !== false && quickPrice > 0;

  const onQuickAdd = () => {
    add({
      productId: product._id,
      name: product.name,
      slug: product.slug,
      image: img?.thumb || img?.url || '',
      attributes: {},
      price: quickPrice,
      quantity: 1,
    });
    toast.success(
      (t) => (
        <span>
          “{product.name}” added to cart.{' '}
          <Link to="/cart" onClick={() => toast.dismiss(t.id)} className="toast-link">
            View cart
          </Link>
        </span>
      ),
      { duration: 4000 }
    );
  };

  return (
    <article className="product-card">
      <div className="product-card-image">
        <Link to={`/product/${product.slug}`} tabIndex={-1} aria-hidden className="product-card-img-link">
          {img ? (
            <img src={assetUrl(img.thumb || img.url)} alt={img.alt || product.name} loading="lazy" width={480} height={480} />
          ) : (
            <div className="product-card-noimg" />
          )}
        </Link>
        {showCategory && cat && (
          <Link to={`/product-category/${cat.slug}`} className="product-card-badge">
            {cat.name}
          </Link>
        )}
      </div>
      <div className="product-card-info">
        <Title className="product-card-title">
          <Link to={`/product/${product.slug}`}>
            <span className="product-card-title-text">{product.name}</span>
          </Link>
        </Title>
        <div className="product-card-ornament" aria-hidden>
          <span />
          <i />
          <span />
        </div>
        <span className="product-card-price">
          {product.minPrice !== product.maxPrice && <span className="price-from">From </span>}
          {formatPrice(product.minPrice)}
        </span>
        {canQuickAdd ? (
          <button type="button" onClick={onQuickAdd} className="product-card-action">
            <ShoppingBag size={14} />
            <span>Add to cart</span>
          </button>
        ) : (
          <Link to={`/product/${product.slug}`} className="product-card-action">
            <span>{variable ? 'Select options' : 'View cake'}</span>
            <ArrowUpRight size={14} />
          </Link>
        )}
      </div>
    </article>
  );
};

export const ProductGrid = ({ products, columns = 4, showCategory = true, titleTag }: { products: Product[]; columns?: 2 | 3 | 4; showCategory?: boolean; titleTag?: 'h4' | 'h5' }) => (
  <div className={`product-grid cols-${columns}`}>
    {products.map((p) => (
      <ProductCard key={p._id} product={p} showCategory={showCategory} titleTag={titleTag} />
    ))}
  </div>
);

export const ProductGridSkeleton = ({ count = 4, columns = 4 }: { count?: number; columns?: 2 | 3 | 4 }) => (
  <div className={`product-grid cols-${columns}`} aria-busy="true">
    {Array.from({ length: count }).map((_, i) => (
      <div className="product-card skeleton" key={i}>
        <div className="product-card-image" />
        <div className="skeleton-line" />
        <div className="skeleton-line short" />
      </div>
    ))}
  </div>
);

export default ProductCard;
