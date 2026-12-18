import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import api, { assetUrl, errorMessage } from '../../services/api';
import type { Order, OrderStatus } from '../../types';
import { Loader } from '../../components/Common';
import { AddressBlock } from '../../components/OrderDetails';
import { formatDate, formatDeliveryDate, formatPrice, STATUS_LABELS } from '../../utils/format';
import { usePageTitle } from '../../utils/usePageTitle';

const STATUSES = Object.keys(STATUS_LABELS) as OrderStatus[];

export const AdminOrders = () => {
  usePageTitle('Orders');
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState<{ data: Order[]; total: number; pages: number } | null>(null);
  const [search, setSearch] = useState(params.get('search') || '');
  const status = params.get('status') || '';
  const page = Number(params.get('page')) || 1;

  useEffect(() => {
    setData(null);
    api
      .get('/orders/admin/all', { params: { status: status || undefined, page, search: params.get('search') || undefined } })
      .then((r) => setData(r.data));
  }, [status, page, params]);

  const setParam = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    if (k !== 'page') next.delete('page');
    setParams(next);
  };

  return (
    <div>
      <h1 className="admin-title">Orders</h1>
      <div className="admin-filters">
        <div className="chip-row">
          <button className={!status ? 'chip active' : 'chip'} onClick={() => setParam('status', '')}>
            All
          </button>
          {STATUSES.map((s) => (
            <button key={s} className={status === s ? 'chip active' : 'chip'} onClick={() => setParam('status', s)}>
              {STATUS_LABELS[s]}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setParam('search', search.trim());
          }}
        >
          <input type="search" placeholder="Search order #, name, email, phone" value={search} onChange={(e) => setSearch(e.target.value)} />
        </form>
      </div>

      <section className="admin-card">
        {!data ? (
          <Loader />
        ) : data.data.length === 0 ? (
          <p className="muted">No orders found.</p>
        ) : (
          <div className="table-scroll"><table className="admin-table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Placed</th>
                <th>Delivery / pickup</th>
                <th>Payment</th>
                <th>Status</th>
                <th className="num">Total</th>
              </tr>
            </thead>
            <tbody>
              {data.data.map((o) => {
                const a = o.shippingAddress?.firstName ? o.shippingAddress : o.billingAddress;
                return (
                  <tr key={o._id}>
                    <td>
                      <Link to={`/admin/orders/${o._id}`}>
                        #{o.orderNumber} {a?.firstName} {a?.lastName}
                      </Link>
                      <div className="muted small">{o.email}</div>
                    </td>
                    <td>{formatDate(o.createdAt)}</td>
                    <td>
                      {o.deliveryDate}
                      <div className="muted small">
                        {o.fulfilment === 'pickup' ? `Pickup · ${o.pickupLocation?.name}` : `Delivery · ${o.shippingAddress?.postcode}`} · {o.deliveryTime}
                      </div>
                    </td>
                    <td>
                      {o.paymentMethod === 'cod' ? 'COD' : 'Razorpay'}
                      <div className="muted small">{o.paymentStatus}</div>
                    </td>
                    <td>
                      <span className={`status-badge status-${o.status}`}>{STATUS_LABELS[o.status]}</span>
                    </td>
                    <td className="num">{formatPrice(o.total)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>
        )}
        {data && data.pages > 1 && (
          <div className="admin-pagination">
            <button disabled={page <= 1} onClick={() => setParam('page', String(page - 1))}>
              ← Prev
            </button>
            <span>
              Page {page} of {data.pages} ({data.total} orders)
            </span>
            <button disabled={page >= data.pages} onClick={() => setParam('page', String(page + 1))}>
              Next →
            </button>
          </div>
        )}
      </section>
    </div>
  );
};

export const AdminOrderDetail = () => {
  const { id } = useParams();
  const [order, setOrder] = useState<Order | null>(null);
  const [status, setStatus] = useState<OrderStatus>('processing');
  const [paymentStatus, setPaymentStatus] = useState('unpaid');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  usePageTitle(order ? `Order #${order.orderNumber}` : 'Order');

  useEffect(() => {
    api.get(`/orders/admin/${id}`).then((r) => {
      setOrder(r.data.data);
      setStatus(r.data.data.status);
      setPaymentStatus(r.data.data.paymentStatus);
    });
  }, [id]);

  if (!order) return <Loader />;

  const save = async () => {
    setSaving(true);
    try {
      const r = await api.patch(`/orders/admin/${order._id}`, { status, paymentStatus, note });
      setOrder({ ...order, ...r.data.data });
      setNote('');
      toast.success('Order updated.');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <p>
        <Link to="/admin/orders">← All orders</Link>
      </p>
      <h1 className="admin-title">
        Order #{order.orderNumber} <span className={`status-badge status-${order.status}`}>{STATUS_LABELS[order.status]}</span>
      </h1>
      <p className="muted">
        Placed {new Date(order.createdAt).toLocaleString('en-IN')} · {order.paymentMethod === 'cod' ? 'Cash on delivery' : `Razorpay ${order.razorpayPaymentId || ''}`}
      </p>

      <div className="admin-two-col">
        <section className="admin-card">
          <h2>Items</h2>
          <div className="table-scroll"><table className="admin-table">
            <tbody>
              {order.items.map((i, idx) => (
                <tr key={idx}>
                  <td className="thumb-cell">{i.image && <img src={assetUrl(i.image)} alt="" />}</td>
                  <td>
                    <strong>{i.name}</strong>
                    <div className="muted small">{Object.entries(i.attributes || {}).map(([k, v]) => `${k}: ${v}`).join(' · ')}</div>
                  </td>
                  <td>
                    {formatPrice(i.price)} × {i.quantity}
                  </td>
                  <td className="num">{formatPrice(i.total)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={3}>Subtotal</td>
                <td className="num">{formatPrice(order.subtotal)}</td>
              </tr>
              <tr>
                <td colSpan={3}>{order.fulfilment === 'pickup' ? 'Pickup' : 'Delivery'}</td>
                <td className="num">{formatPrice(order.shippingTotal)}</td>
              </tr>
              <tr>
                <td colSpan={3}>
                  <strong>Total</strong>
                </td>
                <td className="num">
                  <strong>{formatPrice(order.total)}</strong>
                </td>
              </tr>
            </tfoot>
          </table></div>

          <div className="admin-info-grid">
            <div>
              <h3>{order.fulfilment === 'pickup' ? 'Pickup' : 'Delivery'}</h3>
              <p>
                <strong>{formatDeliveryDate(order.deliveryDate)}</strong>
                <br />
                {order.deliveryTime}
              </p>
              {order.fulfilment === 'pickup' ? (
                <p>
                  {order.pickupLocation?.name}
                  <br />
                  <span className="muted">{order.pickupLocation?.address}</span>
                </p>
              ) : (
                <AddressBlock a={order.shippingAddress} />
              )}
            </div>
            <div>
              <h3>Customer</h3>
              <AddressBlock a={order.billingAddress} />
              <p>
                <a href={`mailto:${order.email}`}>{order.email}</a>
              </p>
              {order.note && (
                <p className="order-note">
                  <strong>Customer note:</strong> {order.note}
                </p>
              )}
            </div>
          </div>
        </section>

        <aside className="admin-card">
          <h2>Update order</h2>
          <label className="admin-field">
            <span>Status</span>
            <select value={status} onChange={(e) => setStatus(e.target.value as OrderStatus)}>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </label>
          <label className="admin-field">
            <span>Payment</span>
            <select value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value)}>
              {['unpaid', 'paid', 'refunded', 'failed'].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label className="admin-field">
            <span>Note (optional)</span>
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Handed to delivery partner" />
          </label>
          <button className="admin-btn" onClick={save} disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </button>

          <h3 className="history-title">History</h3>
          <ul className="history">
            {[...(order.statusHistory || [])].reverse().map((h, i) => (
              <li key={i}>
                <strong>{STATUS_LABELS[h.status] || h.status}</strong> — {h.note}
                <div className="muted small">{new Date(h.at).toLocaleString('en-IN')}</div>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  );
};
