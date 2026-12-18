import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import type { Order } from '../../types';
import { Loader } from '../../components/Common';
import { formatDate, formatPrice, STATUS_LABELS } from '../../utils/format';
import { usePageTitle } from '../../utils/usePageTitle';

interface Stats {
  products: number;
  customers: number;
  orders: number;
  revenue: number;
  todaysDeliveries: number;
  byStatus: Record<string, number>;
  recent: Order[];
}

const AdminDashboard = () => {
  usePageTitle('Admin dashboard');
  const [stats, setStats] = useState<Stats | null>(null);
  useEffect(() => {
    api.get('/admin/stats').then((r) => setStats(r.data.data));
  }, []);
  if (!stats) return <Loader />;

  const tiles = [
    { label: 'Revenue', value: formatPrice(stats.revenue), hint: 'Processing + completed orders' },
    { label: 'Orders', value: stats.orders, hint: `${stats.byStatus.processing || 0} processing` },
    { label: "Today's deliveries & pickups", value: stats.todaysDeliveries, hint: 'Scheduled for today' },
    { label: 'Products', value: stats.products, hint: `${stats.customers} registered customers` },
  ];

  return (
    <div>
      <h1 className="admin-title">Dashboard</h1>
      <div className="stat-grid">
        {tiles.map((t) => (
          <div className="stat-tile" key={t.label}>
            <span className="stat-label">{t.label}</span>
            <strong className="stat-value">{t.value}</strong>
            <span className="stat-hint">{t.hint}</span>
          </div>
        ))}
      </div>

      <section className="admin-card">
        <header className="admin-card-head">
          <h2>Recent orders</h2>
          <Link to="/admin/orders">View all</Link>
        </header>
        {stats.recent.length === 0 ? (
          <p className="muted">No orders yet.</p>
        ) : (
          <div className="table-scroll"><table className="admin-table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Placed</th>
                <th>For</th>
                <th>Status</th>
                <th className="num">Total</th>
              </tr>
            </thead>
            <tbody>
              {stats.recent.map((o) => (
                <tr key={o._id}>
                  <td>
                    <Link to={`/admin/orders/${o._id}`}>
                      #{o.orderNumber} {o.shippingAddress?.firstName || o.billingAddress?.firstName} {o.shippingAddress?.lastName || o.billingAddress?.lastName}
                    </Link>
                  </td>
                  <td>{formatDate(o.createdAt)}</td>
                  <td>
                    {o.deliveryDate} · {o.fulfilment === 'pickup' ? 'Pickup' : 'Delivery'}
                  </td>
                  <td>
                    <span className={`status-badge status-${o.status}`}>{STATUS_LABELS[o.status]}</span>
                  </td>
                  <td className="num">{formatPrice(o.total)}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </section>
    </div>
  );
};

export default AdminDashboard;
