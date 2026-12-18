import { useEffect, useState, FormEvent } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import api, { errorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import type { Address, Order } from '../types';
import { Loader, Notice } from '../components/Common';
import RadioSelect from '../components/RadioSelect';
import OrderDetails, { AddressBlock } from '../components/OrderDetails';
import { formatDate, formatPrice, INDIAN_STATES, isValidEmail, isValidPhone, isValidPincode, STATUS_LABELS } from '../utils/format';
import { usePageTitle } from '../utils/usePageTitle';

/* ── Login / Register ──────────────────────────────────── */
type RegStatus = 'idle' | 'checking' | 'registered' | 'unregistered' | 'error';

const AuthForms = () => {
  const { login, register } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const redirect = params.get('redirect');
  const [mode, setMode] = useState<'login' | 'register'>(() => (params.get('mode') === 'register' ? 'register' : 'login'));
  const [loginData, setLoginData] = useState({ email: '', password: '' });
  const [regData, setRegData] = useState({ email: '', password: '' });
  const [busy, setBusy] = useState<'login' | 'register' | null>(null);
  const [error, setError] = useState('');
  const [regStatus, setRegStatus] = useState<RegStatus>('idle');
  const [checkedEmail, setCheckedEmail] = useState('');

  useEffect(() => {
    if (params.get('mode') === 'register') setMode('register');
    else if (params.get('mode') === 'login') setMode('login');
  }, [params]);

  const checkRegistration = async (rawEmail: string, signal?: { cancelled: boolean }) => {
    const clean = rawEmail.trim().toLowerCase();
    if (!isValidEmail(clean)) {
      setRegStatus('idle');
      setCheckedEmail('');
      return;
    }
    setRegStatus('checking');
    try {
      const r = await api.post('/auth/check-email', { email: clean });
      if (signal?.cancelled) return;
      setCheckedEmail(clean);
      setRegStatus(r.data.registered ? 'registered' : 'unregistered');
    } catch {
      if (signal?.cancelled) return;
      setCheckedEmail(clean);
      setRegStatus('error');
    }
  };

  useEffect(() => {
    if (mode !== 'login') return;
    const clean = loginData.email.trim().toLowerCase();
    if (!isValidEmail(clean)) {
      setRegStatus('idle');
      setCheckedEmail('');
      return;
    }
    if (clean === checkedEmail && (regStatus === 'registered' || regStatus === 'unregistered')) {
      return;
    }
    const signal = { cancelled: false };
    const t = setTimeout(() => {
      void checkRegistration(clean, signal);
    }, 250);
    return () => {
      signal.cancelled = true;
      clearTimeout(t);
    };
  }, [loginData.email, mode, checkedEmail, regStatus]);

  const switchMode = (next: 'login' | 'register', prefillEmail?: string) => {
    setMode(next);
    setError('');
    if (next === 'register' && prefillEmail) {
      setRegData((prev) => ({ ...prev, email: prefillEmail }));
    }
  };

  const canAttemptLogin = regStatus === 'registered' || regStatus === 'error';

  const onLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const clean = loginData.email.trim().toLowerCase();
    if (!isValidEmail(clean)) {
      setError('Please enter a valid registered email address.');
      return;
    }
    if (regStatus === 'unregistered') {
      setError('This email is not registered yet. Only registered accounts can log in.');
      return;
    }
    if (!canAttemptLogin) {
      await checkRegistration(clean);
      return;
    }
    if (!loginData.password) {
      setError('Please enter your password.');
      return;
    }
    setBusy('login');
    try {
      const u = await login(clean, loginData.password);
      if (redirect?.startsWith('/')) navigate(redirect);
      else if (u.role === 'admin') navigate('/admin');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const onRegister = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!isValidEmail(regData.email)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (regData.password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    setBusy('register');
    try {
      await register({ ...regData, email: regData.email.trim() });
      toast.success('Your account was created successfully.');
      if (redirect?.startsWith('/')) navigate(redirect);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="auth-single-wrap">
      <div className="auth-card">
        <div className="auth-tabs" role="tablist" aria-label="Account access">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={mode === 'login' ? 'active' : ''}
            onClick={() => switchMode('login')}
          >
            Login
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            className={mode === 'register' ? 'active' : ''}
            onClick={() => switchMode('register')}
          >
            Register
          </button>
        </div>

        {error && <Notice type="error">{error}</Notice>}

        {mode === 'login' ? (
          <form className="auth-form" onSubmit={onLogin} noValidate>
            <h2>Welcome Back</h2>
            <p className="auth-sub">Login is enabled exclusively for registered Call for Cake accounts.</p>
            <label className="field">
              <span>Registered email address *</span>
              <input
                type="email"
                required
                autoComplete="username"
                value={loginData.email}
                onChange={(e) => {
                  setLoginData({ ...loginData, email: e.target.value });
                  setError('');
                }}
                onBlur={() => {
                  const clean = loginData.email.trim().toLowerCase();
                  if (isValidEmail(clean) && clean !== checkedEmail) void checkRegistration(clean);
                }}
                placeholder="you@example.com"
              />
            </label>

            {regStatus === 'idle' && (
              <p className="auth-reg-status">Enter your registered email address to enable login.</p>
            )}
            {regStatus === 'checking' && (
              <p className="auth-reg-status">Checking registration status…</p>
            )}
            {regStatus === 'registered' && (
              <p className="auth-reg-status ok">Registered account verified — enter your password to log in.</p>
            )}
            {regStatus === 'unregistered' && (
              <div className="auth-reg-status warn">
                <span>This email is not registered yet. Only registered users can log in.</span>
                <button
                  type="button"
                  className="link-button"
                  onClick={() => switchMode('register', loginData.email.trim())}
                >
                  Register this email →
                </button>
              </div>
            )}

            <label className="field">
              <span>Password *</span>
              <input
                type="password"
                required
                autoComplete="current-password"
                disabled={regStatus === 'unregistered'}
                value={loginData.password}
                onFocus={() => {
                  const clean = loginData.email.trim().toLowerCase();
                  if (isValidEmail(clean) && clean !== checkedEmail) void checkRegistration(clean);
                }}
                onChange={(e) => setLoginData({ ...loginData, password: e.target.value })}
              />
            </label>
            <button className="btn btn-block" disabled={busy === 'login' || !canAttemptLogin}>
              {busy === 'login' ? 'Logging in…' : 'Log in'}
            </button>
            <p className="auth-switch">
              New to Call for Cake?{' '}
              <button type="button" className="link-button" onClick={() => switchMode('register', loginData.email.trim())}>
                Create an account
              </button>
            </p>
          </form>
        ) : (
          <form className="auth-form" onSubmit={onRegister} noValidate>
            <h2>Create Account</h2>
            <p className="auth-sub">Register once to enable login, faster checkout, and order tracking.</p>
            <label className="field">
              <span>Email address *</span>
              <input type="email" required autoComplete="email" value={regData.email} onChange={(e) => setRegData({ ...regData, email: e.target.value })} placeholder="you@example.com" />
            </label>
            <label className="field">
              <span>Password * (min. 8 characters)</span>
              <input type="password" required minLength={8} autoComplete="new-password" value={regData.password} onChange={(e) => setRegData({ ...regData, password: e.target.value })} />
            </label>
            <p className="small-print">
              Your personal data will be used to support your experience throughout this website, to manage access to your account, and for other purposes described in our{' '}
              <Link to="/privacy-policy">privacy policy</Link>.
            </p>
            <button className="btn btn-block" disabled={busy === 'register'}>
              {busy === 'register' ? 'Registering…' : 'Register'}
            </button>
            <p className="auth-switch">
              Already have an account?{' '}
              <button type="button" className="link-button" onClick={() => switchMode('login')}>
                Log in
              </button>
            </p>
          </form>
        )}
      </div>
    </div>
  );
};

/* ── Dashboard sections ────────────────────────────────── */
const Dashboard = () => {
  const { user, logout } = useAuth();
  return (
    <div>
      <p>
        Hello <strong>{user?.displayName || user?.firstName || user?.email}</strong> (not {user?.displayName || user?.email}?{' '}
        <button className="link-button" onClick={logout}>
          Log out
        </button>
        )
      </p>
      <p>
        From your account dashboard you can view your <Link to="/my-account/orders">recent orders</Link>, manage your{' '}
        <Link to="/my-account/addresses">shipping and billing addresses</Link>, and <Link to="/my-account/edit-account">edit your password and account details</Link>.
      </p>
      {user?.role === 'admin' && (
        <p>
          <Link to="/admin" className="btn">
            Go to admin dashboard
          </Link>
        </p>
      )}
    </div>
  );
};

const Orders = () => {
  const [orders, setOrders] = useState<Order[] | null>(null);
  useEffect(() => {
    api.get('/orders/my').then((r) => setOrders(r.data.data)).catch(() => setOrders([]));
  }, []);
  if (!orders) return <Loader />;
  if (!orders.length)
    return (
      <Notice>
        No order has been made yet. <Link to="/shop-cakes">Browse products</Link>
      </Notice>
    );
  return (
    <table className="account-orders">
      <thead>
        <tr>
          <th>Order</th>
          <th>Date</th>
          <th>Status</th>
          <th>Total</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        {orders.map((o) => (
          <tr key={o._id}>
            <td data-label="Order">#{o.orderNumber}</td>
            <td data-label="Date">{formatDate(o.createdAt)}</td>
            <td data-label="Status">{STATUS_LABELS[o.status]}</td>
            <td data-label="Total">
              {formatPrice(o.total)} for {o.items.reduce((s, i) => s + i.quantity, 0)} item(s)
            </td>
            <td>
              <Link to={`/my-account/view-order/${o._id}`} className="btn btn-sm">
                View
              </Link>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};

const ViewOrder = () => {
  const { id } = useParams();
  const [order, setOrder] = useState<Order | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    api.get(`/orders/${id}`).then((r) => setOrder(r.data.data)).catch(() => setFailed(true));
  }, [id]);
  if (failed) return <Notice type="error">Invalid order.</Notice>;
  if (!order) return <Loader />;
  return (
    <div>
      <p>
        Order #<mark>{order.orderNumber}</mark> was placed on <mark>{formatDate(order.createdAt)}</mark> and is currently <mark>{STATUS_LABELS[order.status]}</mark>.
      </p>
      <OrderDetails order={order} />
    </div>
  );
};

const emptyAddr: Address = { firstName: '', lastName: '', company: '', address1: '', address2: '', city: '', state: 'TN', postcode: '', country: 'IN', phone: '' };

const AddressForm = ({ kind }: { kind: 'billing' | 'shipping' }) => {
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const [a, setA] = useState<Address>({ ...emptyAddr, ...(user?.[kind] || {}) } as Address);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof Address) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setA({ ...a, [k]: e.target.value });
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!a.firstName.trim() || !a.lastName.trim()) {
      toast.error('Please enter your first and last name.');
      return;
    }
    if (!a.address1.trim() || !a.city.trim()) {
      toast.error('Please enter your street address and city.');
      return;
    }
    if (!isValidPincode(a.postcode)) {
      toast.error('Please enter a valid 6-digit PIN code.');
      return;
    }
    if (!isValidPhone(a.phone)) {
      toast.error('Please enter a valid 10-digit phone number.');
      return;
    }
    setBusy(true);
    try {
      const r = await api.put('/auth/me', { [kind]: { ...a, postcode: a.postcode.trim(), phone: a.phone.trim() } });
      setUser(r.data.user);
      toast.success('Address changed successfully.');
      navigate('/my-account/addresses');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={save} noValidate>
      <h3>{kind === 'billing' ? 'Billing address' : 'Shipping address'}</h3>
      <div className="field-grid">
        <label className="field"><span>First name *</span><input required maxLength={60} value={a.firstName} onChange={set('firstName')} /></label>
        <label className="field"><span>Last name *</span><input required maxLength={60} value={a.lastName} onChange={set('lastName')} /></label>
        <label className="field full"><span>Company name (optional)</span><input maxLength={120} value={a.company} onChange={set('company')} /></label>
        <label className="field full"><span>Street address *</span><input required maxLength={160} value={a.address1} onChange={set('address1')} /></label>
        <label className="field full"><span>Apartment, suite, unit, etc. (optional)</span><input maxLength={120} value={a.address2} onChange={set('address2')} /></label>
        <label className="field"><span>Town / City *</span><input required maxLength={80} value={a.city} onChange={set('city')} /></label>
        <div className="field">
          <span>State *</span>
          <RadioSelect
            value={a.state}
            onChange={(val) => setA({ ...a, state: val })}
            ariaLabel="State"
            options={Object.entries(INDIAN_STATES).map(([c, n]) => ({ value: c, label: n }))}
          />
        </div>
        <label className="field"><span>PIN Code *</span><input required inputMode="numeric" pattern="\d{6}" maxLength={6} value={a.postcode} onChange={(e) => setA({ ...a, postcode: e.target.value.replace(/\D/g, '') })} /></label>
        <label className="field"><span>Phone *</span><input required type="tel" inputMode="tel" maxLength={15} value={a.phone} onChange={set('phone')} /></label>
      </div>
      <button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save address'}</button>
    </form>
  );
};

const Addresses = () => {
  const { user } = useAuth();
  return (
    <div>
      <p>The following addresses will be used on the checkout page by default.</p>
      <div className="address-columns">
        {(['billing', 'shipping'] as const).map((k) => (
          <section key={k}>
            <header className="address-head">
              <h3>{k === 'billing' ? 'Billing address' : 'Shipping address'}</h3>
              <Link to={`/my-account/edit-address/${k}`}>{user?.[k]?.firstName ? 'Edit' : 'Add'}</Link>
            </header>
            {user?.[k]?.firstName ? <AddressBlock a={user[k]} /> : <p>You have not set up this type of address yet.</p>}
          </section>
        ))}
      </div>
    </div>
  );
};

const EditAddress = () => {
  const { kind } = useParams();
  return kind === 'billing' || kind === 'shipping' ? <AddressForm kind={kind} key={kind} /> : <Navigate to="/my-account/addresses" />;
};

const EditAccount = () => {
  const { user, setUser } = useAuth();
  const [f, setF] = useState({
    firstName: user?.firstName || '',
    lastName: user?.lastName || '',
    displayName: user?.displayName || '',
    email: user?.email || '',
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!f.firstName.trim() || !f.lastName.trim() || !f.displayName.trim()) {
      toast.error('Please fill in your name fields.');
      return;
    }
    if (!isValidEmail(f.email)) {
      toast.error('Please enter a valid email address.');
      return;
    }
    if (f.newPassword && f.newPassword.length < 8) {
      toast.error('New password must be at least 8 characters long.');
      return;
    }
    if (f.newPassword && f.newPassword !== f.confirmPassword) {
      toast.error('New passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const r = await api.put('/auth/me', { ...f, confirmPassword: undefined });
      setUser(r.data.user);
      setF({ ...f, currentPassword: '', newPassword: '', confirmPassword: '' });
      toast.success('Account details changed successfully.');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <form onSubmit={save}>
      <div className="field-grid">
        <label className="field"><span>First name *</span><input required value={f.firstName} onChange={set('firstName')} /></label>
        <label className="field"><span>Last name *</span><input required value={f.lastName} onChange={set('lastName')} /></label>
        <label className="field full">
          <span>Display name *</span>
          <input required value={f.displayName} onChange={set('displayName')} />
          <small>This will be how your name will be displayed in the account section.</small>
        </label>
        <label className="field full"><span>Email address *</span><input type="email" required value={f.email} onChange={set('email')} /></label>
      </div>
      <fieldset className="password-change">
        <legend>Password change</legend>
        <label className="field"><span>Current password (leave blank to leave unchanged)</span><input type="password" autoComplete="current-password" value={f.currentPassword} onChange={set('currentPassword')} /></label>
        <label className="field"><span>New password (leave blank to leave unchanged)</span><input type="password" autoComplete="new-password" minLength={8} value={f.newPassword} onChange={set('newPassword')} /></label>
        <label className="field"><span>Confirm new password</span><input type="password" autoComplete="new-password" value={f.confirmPassword} onChange={set('confirmPassword')} /></label>
      </fieldset>
      <button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
    </form>
  );
};

/* ── Page ──────────────────────────────────────────────── */
const MyAccountPage = () => {
  usePageTitle('My account');
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();

  if (loading) return <div className="page-pad"><Loader /></div>;

  return (
    <div className="container page-pad account-page">
      <h1 className="page-heading">My account</h1>
      {!user ? (
        <AuthForms />
      ) : (
        <div className="account-layout">
          <nav className="account-nav" aria-label="Account pages">
            <NavLink to="/my-account" end>Dashboard</NavLink>
            <NavLink to="/my-account/orders">Orders</NavLink>
            <NavLink to="/my-account/addresses">Addresses</NavLink>
            <NavLink to="/my-account/edit-account">Account details</NavLink>
            <button
              onClick={() => {
                logout();
                navigate('/my-account');
              }}
            >
              Log out
            </button>
          </nav>
          <div className="account-content">
            <Routes>
              <Route index element={<Dashboard />} />
              <Route path="orders" element={<Orders />} />
              <Route path="view-order/:id" element={<ViewOrder />} />
              <Route path="addresses" element={<Addresses />} />
              <Route path="edit-address/:kind" element={<EditAddress />} />
              <Route path="edit-account" element={<EditAccount />} />
              <Route path="*" element={<Navigate to="/my-account" replace />} />
            </Routes>
          </div>
        </div>
      )}
    </div>
  );
};

export default MyAccountPage;
