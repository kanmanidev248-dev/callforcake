import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import api, { errorMessage } from '../../services/api';
import type { User } from '../../types';
import { Loader } from '../../components/Common';
import { formatDate, formatPrice } from '../../utils/format';
import { usePageTitle } from '../../utils/usePageTitle';

type Customer = User & { orders: number; spent: number };

const AdminCustomers = () => {
  usePageTitle('Customers');
  const [customers, setCustomers] = useState<Customer[] | null>(null);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');

  useEffect(() => {
    setCustomers(null);
    api
      .get('/admin/customers', { params: { search: query || undefined, limit: 200 } })
      .then((r) => setCustomers(r.data.data))
      .catch((err) => {
        toast.error(errorMessage(err));
        setCustomers([]);
      });
  }, [query]);

  return (
    <div>
      <h1 className="admin-title">Customers</h1>
      <div className="admin-filters">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setQuery(search.trim());
          }}
        >
          <input type="search" placeholder="Search name, email or phone" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search customers" />
        </form>
      </div>
      <section className="admin-card">
        {!customers ? (
          <Loader />
        ) : customers.length === 0 ? (
          <p className="muted">{query ? 'No customers match your search.' : 'No registered customers yet. Guests who check out without an account appear under Orders.'}</p>
        ) : (
          <div className="table-scroll">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>City</th>
                  <th className="num">Orders</th>
                  <th className="num">Spent</th>
                  <th>Joined</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c._id}>
                    <td>
                      <strong>{[c.firstName, c.lastName].filter(Boolean).join(' ') || c.displayName || '—'}</strong>
                    </td>
                    <td>
                      <a href={`mailto:${c.email}`}>{c.email}</a>
                    </td>
                    <td>{c.phone || c.billing?.phone || '—'}</td>
                    <td>{c.billing?.city || c.shipping?.city || '—'}</td>
                    <td className="num">
                      {c.orders > 0 ? <Link to={`/admin/orders?search=${encodeURIComponent(c.email)}`}>{c.orders}</Link> : 0}
                    </td>
                    <td className="num">{formatPrice(c.spent)}</td>
                    <td>{c.createdAt ? formatDate(c.createdAt) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

export default AdminCustomers;
