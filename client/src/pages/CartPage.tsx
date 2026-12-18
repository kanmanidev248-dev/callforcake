import { Link, useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useSettings } from '../context/SettingsContext';
import { assetUrl } from '../services/api';
import { formatPrice } from '../utils/format';
import { QuantityInput } from '../components/Common';
import { usePageTitle } from '../utils/usePageTitle';

const CartPage = () => {
  const { items, subtotal, update, remove } = useCart();
  const { settings } = useSettings();
  const navigate = useNavigate();
  usePageTitle('Cart');

  if (!items.length) {
    return (
      <div className="container page-pad cart-empty">
        <h1 className="page-heading">Cart</h1>
        <div className="empty-state">
          <p className="empty-state-title">Your cart is currently empty!</p>
          <Link to="/shop-cakes" className="btn">
            Return to shop
          </Link>
        </div>
      </div>
    );
  }

  const d = settings?.delivery;
  const freeAbove = d?.freeDeliveryAbove || 0;

  return (
    <div className="container page-pad cart-page">
      <h1 className="page-heading">Cart</h1>
      <div className="cart-layout">
        <table className="cart-table">
          <thead>
            <tr>
              <th className="col-product" colSpan={2}>Product</th>
              <th className="col-qty">Quantity</th>
              <th className="col-total">Total</th>
              <th className="col-remove">
                <span className="sr-only">Remove</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((i) => (
              <tr key={i.key}>
                <td className="col-thumb">
                  <Link to={`/product/${i.slug}`}>
                    <img src={assetUrl(i.image)} alt={i.name} />
                  </Link>
                </td>
                <td className="col-product">
                  <Link to={`/product/${i.slug}`} className="cart-item-name">
                    {i.name}
                  </Link>
                  <span className="cart-item-price">{formatPrice(i.price)}</span>
                  <dl className="cart-item-attrs">
                    {Object.entries(i.attributes).map(([k, v]) => (
                      <div key={k}>
                        <dt>{k}:</dt> <dd>{v}</dd>
                      </div>
                    ))}
                  </dl>
                </td>
                <td className="col-qty">
                  <QuantityInput value={i.quantity} onChange={(n) => update(i.key, n)} label={`Quantity of ${i.name}`} />
                </td>
                <td className="col-total">{formatPrice(i.price * i.quantity)}</td>
                <td className="col-remove">
                  <button onClick={() => remove(i.key)} aria-label={`Remove ${i.name} from cart`}>
                    <X size={16} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <aside className="cart-totals">
          <h2>Cart totals</h2>
          <div className="totals-row">
            <span>Subtotal</span>
            <strong>{formatPrice(subtotal)}</strong>
          </div>
          {freeAbove > 0 && (
            <div className="delivery-progress">
              <p className="totals-hint">
                {subtotal < freeAbove
                  ? <>Add <strong>{formatPrice(freeAbove - subtotal)}</strong> more for free delivery.</>
                  : <strong>You qualify for free delivery!</strong>}
              </p>
              <div className="delivery-progress-track" aria-hidden>
                <div className="delivery-progress-fill" style={{ width: `${Math.min(100, Math.round((subtotal / freeAbove) * 100))}%` }} />
              </div>
            </div>
          )}
          <div className="totals-row total">
            <span>Estimated total</span>
            <strong>{formatPrice(subtotal)}</strong>
          </div>
          <p className="totals-hint">Delivery charges, if any, and your delivery date &amp; time are set at checkout.</p>
          <button className="btn btn-block" onClick={() => navigate('/checkout')}>
            Proceed to Checkout
          </button>
          <Link to="/shop-cakes" className="continue-link">
            ← Continue shopping
          </Link>
        </aside>
      </div>
    </div>
  );
};

export default CartPage;
