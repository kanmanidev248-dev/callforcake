import { useEffect, useMemo, useState, FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Truck, Store as StoreIcon, CheckCircle2, AlertCircle } from 'lucide-react';
import api, { assetUrl, errorMessage } from '../services/api';
import { useCart } from '../context/CartContext';
import { useSettings } from '../context/SettingsContext';
import { useAuth } from '../context/AuthContext';
import type { Address, Order } from '../types';
import { addDays, formatPrice, INDIAN_STATES, isValidEmail, isValidPhone, isValidPincode, todayIST } from '../utils/format';
import { Notice } from '../components/Common';
import RadioSelect from '../components/RadioSelect';
import { usePageTitle } from '../utils/usePageTitle';

const emptyAddress: Address = { firstName: '', lastName: '', company: '', address1: '', address2: '', city: 'Coimbatore', state: 'TN', postcode: '', country: 'IN', phone: '' };

declare global {
  interface Window {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    Razorpay?: any;
  }
}

const loadRazorpay = () =>
  new Promise<boolean>((resolve) => {
    if (window.Razorpay) return resolve(true);
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });

const CheckoutPage = () => {
  usePageTitle('Checkout');
  const { items, subtotal, clear } = useCart();
  const { settings } = useSettings();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [fulfilment, setFulfilment] = useState<'delivery' | 'pickup'>('delivery');
  const [address, setAddress] = useState<Address>(emptyAddress);
  const [pickupStoreId, setPickupStoreId] = useState('');
  const [date, setDate] = useState('');
  const [slots, setSlots] = useState<string[] | null>(null);
  const [slotMessage, setSlotMessage] = useState('');
  const [time, setTime] = useState('');
  const [showNote, setShowNote] = useState(false);
  const [note, setNote] = useState('');
  const [payment, setPayment] = useState<'cod' | 'razorpay'>('cod');
  const [pin, setPin] = useState<{ checked: string; ok: boolean; message: string } | null>(null);
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Prefill from the customer's account.
  useEffect(() => {
    if (!user) return;
    setEmail((e) => e || user.email);
    const saved = user.shipping?.address1 ? user.shipping : user.billing;
    setAddress((a) => ({
      ...a,
      ...Object.fromEntries(Object.entries(saved || {}).filter(([, v]) => v)),
      firstName: saved?.firstName || user.firstName || a.firstName,
      lastName: saved?.lastName || user.lastName || a.lastName,
      phone: saved?.phone || user.phone || a.phone,
    }));
  }, [user]);

  const d = settings?.delivery;
  const pickupStores = useMemo(() => (settings?.stores || []).filter((s) => s.pickup !== false), [settings]);
  const today = todayIST();
  const maxDate = addDays(today, d?.maxDaysAhead || 30);

  // Available time slots for the chosen date.
  useEffect(() => {
    setTime('');
    if (!date) {
      setSlots(null);
      return;
    }
    setSlots(null);
    api
      .get('/delivery/slots', { params: { date, type: fulfilment } })
      .then((r) => {
        setSlots(r.data.slots);
        setSlotMessage(r.data.message || (r.data.slots.length ? '' : 'No time slots are left for this date. Please choose another date.'));
      })
      .catch(() => setSlots([]));
  }, [date, fulfilment]);

  // Check the PIN code once it has 6 digits.
  useEffect(() => {
    const code = address.postcode.trim();
    if (fulfilment !== 'delivery' || !/^\d{6}$/.test(code)) {
      setPin(null);
      return;
    }
    let live = true;
    api
      .get(`/delivery/pincode/${code}`)
      .then((r) => live && setPin({ checked: code, ok: r.data.available, message: r.data.message }))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [address.postcode, fulfilment]);

  if (!items.length) {
    return (
      <div className="container page-pad">
        <h1 className="page-heading">Checkout</h1>
        <div className="empty-state">
          <p className="empty-state-title">Your cart is currently empty!</p>
          <Link to="/shop-cakes" className="btn">
            Return to shop
          </Link>
        </div>
      </div>
    );
  }

  const freeAbove = d?.freeDeliveryAbove || 0;
  const deliveryFee = freeAbove > 0 && subtotal >= freeAbove ? 0 : d?.deliveryCharge || 0;
  const shipping = fulfilment === 'delivery' ? deliveryFee : 0;
  const total = subtotal + shipping;
  const razorpayOn = !!settings?.payments?.razorpay;

  const clearErr = (key: string) =>
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });

  const setField = (k: keyof Address) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    clearErr(k);
    setAddress((a) => ({ ...a, [k]: e.target.value }));
  };

  const placeOrder = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    const errs: Record<string, string> = {};
    if (!isValidEmail(email)) errs.email = 'Please enter a valid email address.';
    if (fulfilment === 'pickup' && !pickupStoreId) errs.pickupStoreId = 'Please choose a pickup location.';
    if (!address.firstName.trim()) errs.firstName = 'First name is required.';
    if (!address.lastName.trim()) errs.lastName = 'Last name is required.';
    if (fulfilment === 'delivery') {
      if (!address.address1.trim()) errs.address1 = 'Street address is required.';
      if (!address.city.trim()) errs.city = 'City is required.';
      if (!address.state) errs.state = 'Please select a state.';
      if (!isValidPincode(address.postcode)) errs.postcode = 'Enter a valid 6-digit PIN code.';
      else if (pin && pin.checked === address.postcode && !pin.ok) errs.postcode = pin.message;
    }
    if (!isValidPhone(address.phone)) errs.phone = 'Enter a valid 10-digit phone number.';
    if (!date) errs.date = `Please choose a ${fulfilment === 'pickup' ? 'pickup' : 'delivery'} date.`;
    if (!time) errs.time = 'Please choose a time slot.';

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      const firstMsg = Object.values(errs)[0];
      setError(firstMsg);
      toast.error(firstMsg);
      return;
    }
    setFieldErrors({});
    if (payment === 'razorpay' && !razorpayOn) {
      const msg = 'Razorpay keys are not configured yet. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in server/.env, or choose Cash on delivery.';
      setError(msg);
      toast.error(msg);
      return;
    }
    setPlacing(true);
    try {
      const r = await api.post('/orders', {
        items: items.map((i) => ({ productId: i.productId, variationId: i.variationId, quantity: i.quantity })),
        email,
        fulfilment,
        shippingAddress: fulfilment === 'delivery' ? address : undefined,
        billingAddress: address,
        pickupStoreId: fulfilment === 'pickup' ? pickupStoreId : undefined,
        deliveryDate: date,
        deliveryTime: time,
        note: showNote ? note : '',
        paymentMethod: payment,
      });
      const order: Order = r.data.data;

      if (payment === 'razorpay' && r.data.razorpay) {
        const ok = await loadRazorpay();
        if (!ok) throw new Error('Could not load the payment window. Please try again or choose Cash on delivery.');
        const rp = r.data.razorpay;
        await new Promise<void>((resolve, reject) => {
          const checkout = new window.Razorpay({
            key: rp.keyId,
            amount: rp.amount,
            currency: rp.currency,
            order_id: rp.orderId,
            name: 'Call for Cake',
            description: `Order #${order.orderNumber}`,
            prefill: { name: `${address.firstName} ${address.lastName}`.trim(), email, contact: address.phone },
            theme: { color: '#ef7398' },
            handler: async (resp: Record<string, string>) => {
              try {
                await api.post(`/orders/${order._id}/verify-payment`, { ...resp, orderKey: order.orderKey });
                resolve();
              } catch (err) {
                reject(err);
              }
            },
            modal: { ondismiss: () => reject(new Error('Payment was cancelled. Your order is saved as pending payment.')) },
          });
          checkout.open();
        });
      }

      clear();
      navigate(`/checkout/order-received/${order._id}?key=${order.orderKey}`);
    } catch (err) {
      const msg = err instanceof Error && !('isAxiosError' in err) ? err.message : errorMessage(err);
      setError(msg);
      toast.error(msg);
    } finally {
      setPlacing(false);
    }
  };

  return (
    <div className="container page-pad checkout-page">
      <h1 className="page-heading">Checkout</h1>
      {!user && (
        <Notice>
          Returning customer? <Link to="/my-account?redirect=/checkout">Click here to log in</Link>
        </Notice>
      )}

      <form className="checkout-layout" onSubmit={placeOrder} noValidate>
        <div className="checkout-main">
          <fieldset className="checkout-step">
            <legend><span className="step-num">01</span> Contact information</legend>
            <p className="step-help">We'll use this email to send you details and updates about your order.</p>
            <label className={`field${fieldErrors.email ? ' has-error' : ''}`}>
              <span>Email address *</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => {
                  clearErr('email');
                  setEmail(e.target.value);
                }}
                autoComplete="email"
                placeholder="you@example.com"
              />
              {fieldErrors.email && <small className="field-error">{fieldErrors.email}</small>}
            </label>
          </fieldset>

          <fieldset className="checkout-step">
            <legend><span className="step-num">02</span> Delivery</legend>
            <div className="method-toggle" role="radiogroup" aria-label="Delivery method">
              <button type="button" role="radio" aria-checked={fulfilment === 'delivery'} className={fulfilment === 'delivery' ? 'active' : ''} onClick={() => setFulfilment('delivery')}>
                <Truck size={20} /> Ship
                <small>{deliveryFee > 0 ? formatPrice(deliveryFee) : 'Free'}</small>
              </button>
              <button type="button" role="radio" aria-checked={fulfilment === 'pickup'} className={fulfilment === 'pickup' ? 'active' : ''} onClick={() => setFulfilment('pickup')}>
                <StoreIcon size={20} /> Pickup
                <small>Free</small>
              </button>
            </div>
          </fieldset>

          {fulfilment === 'pickup' && (
            <fieldset className="checkout-step">
              <legend><span className="step-num">02B</span> Pickup location</legend>
              <div className="pickup-list">
                {pickupStores.map((s) => (
                  <label key={s._id} className={`pickup-option${pickupStoreId === s._id ? ' active' : ''}`}>
                    <input
                      type="radio"
                      name="pickup"
                      value={s._id}
                      checked={pickupStoreId === s._id}
                      onChange={() => {
                        clearErr('pickupStoreId');
                        setPickupStoreId(s._id);
                      }}
                      required
                    />
                    <span>
                      <strong>{s.name}</strong>
                      <small>{s.address}</small>
                      <small>{s.phone}</small>
                    </span>
                  </label>
                ))}
              </div>
              {fieldErrors.pickupStoreId && <p className="field-error">{fieldErrors.pickupStoreId}</p>}
            </fieldset>
          )}

          <fieldset className="checkout-step">
            <legend><span className="step-num">03</span> {fulfilment === 'delivery' ? 'Shipping address' : 'Your details'}</legend>
            {fulfilment === 'delivery' && <p className="step-help">Kindly note, currently we only deliver within Coimbatore.</p>}
            <div className="field-grid">
              <label className={`field${fieldErrors.firstName ? ' has-error' : ''}`}>
                <span>First name *</span>
                <input required maxLength={60} value={address.firstName} onChange={setField('firstName')} autoComplete="given-name" />
                {fieldErrors.firstName && <small className="field-error">{fieldErrors.firstName}</small>}
              </label>
              <label className={`field${fieldErrors.lastName ? ' has-error' : ''}`}>
                <span>Last name *</span>
                <input required maxLength={60} value={address.lastName} onChange={setField('lastName')} autoComplete="family-name" />
                {fieldErrors.lastName && <small className="field-error">{fieldErrors.lastName}</small>}
              </label>
              {fulfilment === 'delivery' && (
                <>
                  <label className={`field full${fieldErrors.address1 ? ' has-error' : ''}`}>
                    <span>Address *</span>
                    <input required maxLength={160} value={address.address1} onChange={setField('address1')} autoComplete="address-line1" placeholder="House number and street name" />
                    {fieldErrors.address1 && <small className="field-error">{fieldErrors.address1}</small>}
                  </label>
                  <label className="field full">
                    <span>Apartment, suite, etc. (optional)</span>
                    <input maxLength={120} value={address.address2} onChange={setField('address2')} autoComplete="address-line2" />
                  </label>
                  <label className={`field${fieldErrors.city ? ' has-error' : ''}`}>
                    <span>City *</span>
                    <input required maxLength={80} value={address.city} onChange={setField('city')} autoComplete="address-level2" />
                    {fieldErrors.city && <small className="field-error">{fieldErrors.city}</small>}
                  </label>
                  <div className={`field${fieldErrors.state ? ' has-error' : ''}`}>
                    <span>State *</span>
                    <RadioSelect
                      value={address.state}
                      onChange={(val) => {
                        clearErr('state');
                        setAddress((a) => ({ ...a, state: val }));
                      }}
                      ariaLabel="State"
                      options={Object.entries(INDIAN_STATES).map(([code, name]) => ({ value: code, label: name }))}
                    />
                    {fieldErrors.state && <small className="field-error">{fieldErrors.state}</small>}
                  </div>
                  <label className={`field${fieldErrors.postcode ? ' has-error' : ''}`}>
                    <span>PIN Code *</span>
                    <input
                      required
                      inputMode="numeric"
                      pattern="\d{6}"
                      maxLength={6}
                      value={address.postcode}
                      placeholder="641001"
                      onChange={(e) => {
                        clearErr('postcode');
                        setAddress((a) => ({ ...a, postcode: e.target.value.replace(/\D/g, '') }));
                      }}
                      autoComplete="postal-code"
                    />
                    {fieldErrors.postcode && <small className="field-error">{fieldErrors.postcode}</small>}
                    {pin && pin.checked === address.postcode && (
                      <small className={`pin-status ${pin.ok ? 'ok' : 'bad'}`}>
                        {pin.ok ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />} {pin.message}
                      </small>
                    )}
                  </label>
                </>
              )}
              <label className={`field${fieldErrors.phone ? ' has-error' : ''}`}>
                <span>Phone *</span>
                <input
                  required
                  type="tel"
                  inputMode="tel"
                  maxLength={15}
                  placeholder="10-digit mobile number"
                  value={address.phone}
                  onChange={setField('phone')}
                  autoComplete="tel"
                />
                {fieldErrors.phone && <small className="field-error">{fieldErrors.phone}</small>}
              </label>
            </div>
          </fieldset>

          <fieldset className="checkout-step date-step">
            <legend><span className="step-num">04</span> {fulfilment === 'pickup' ? 'Pickup date & time' : 'Delivery date & time'}</legend>
            <div className="field-grid">
              <label className={`field${fieldErrors.date ? ' has-error' : ''}`}>
                <span>{fulfilment === 'pickup' ? 'Pickup date' : 'Delivery date'} *</span>
                <input
                  type="date"
                  required
                  min={today}
                  max={maxDate}
                  value={date}
                  onChange={(e) => {
                    clearErr('date');
                    clearErr('time');
                    setDate(e.target.value);
                  }}
                />
                {fieldErrors.date && <small className="field-error">{fieldErrors.date}</small>}
              </label>
              <div className="field full">
                <span>Time slot *</span>
                {!date ? (
                  <p className="slot-empty">Choose a date first to see available time slots.</p>
                ) : slots === null ? (
                  <p className="slot-empty">Loading time slots…</p>
                ) : !slots.length ? (
                  <p className="slot-empty">No slots available for this date.</p>
                ) : (
                  <div className="slot-radios" role="radiogroup" aria-label="Time slot">
                    {slots.map((s) => {
                      const active = time === s;
                      return (
                        <label key={s} className={`radio-pill${active ? ' active' : ''}`}>
                          <input
                            type="radio"
                            name="deliveryTime"
                            value={s}
                            checked={active}
                            onChange={() => {
                              clearErr('time');
                              setTime(s);
                            }}
                            required
                          />
                          <span className="radio-dot" aria-hidden />
                          <span>{s}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
                {fieldErrors.time && <small className="field-error">{fieldErrors.time}</small>}
              </div>
            </div>
            {slotMessage && date && <p className="field-error">{slotMessage}</p>}
            <p className="step-help">Same-day orders need at least {d?.leadTimeHours ?? 4} hours to prepare.</p>
          </fieldset>

          <fieldset className="checkout-step">
            <legend><span className="step-num">05</span> Payment options</legend>
            <div className="payment-list">
              <label className={`payment-option${payment === 'cod' ? ' active' : ''}`}>
                <input type="radio" name="payment" checked={payment === 'cod'} onChange={() => setPayment('cod')} />
                <span>
                  <strong>Cash on delivery</strong>
                  <small>Pay with cash upon delivery.</small>
                </span>
              </label>
              <label className={`payment-option${payment === 'razorpay' ? ' active' : ''}`}>
                <input type="radio" name="payment" checked={payment === 'razorpay'} onChange={() => setPayment('razorpay')} />
                <span>
                  <strong className="payment-option-title">
                    Pay by Razorpay <em className="payment-tag">UPI · Cards · Netbanking</em>
                  </strong>
                  <small>
                    {razorpayOn
                      ? 'Pay securely via UPI, Credit/Debit Card, Wallets, or Netbanking through Razorpay.'
                      : 'Add RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET in server/.env to activate live Razorpay payments.'}
                  </small>
                </span>
              </label>
            </div>
          </fieldset>

          <div className="checkout-step order-notes">
            <label className="checkbox">
              <input type="checkbox" checked={showNote} onChange={(e) => setShowNote(e.target.checked)} />
              <span>Add a note to your order</span>
            </label>
            {showNote && (
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={1000}
                rows={3}
                placeholder="Notes about your order, e.g. message on the cake or special notes for delivery."
              />
            )}
          </div>

          <p className="terms-note">
            By proceeding with your purchase you agree to our <Link to="/terms-conditions">Terms and Conditions</Link> and{' '}
            <Link to="/privacy-policy">Privacy Policy</Link>.
          </p>
          {error && <Notice type="error">{error}</Notice>}
          <div className="checkout-actions">
            <Link to="/cart" className="continue-link">
              ← Return to Cart
            </Link>
            <button type="submit" className="btn" disabled={placing}>
              {placing ? 'Placing order…' : payment === 'razorpay' ? 'Proceed to Razorpay' : 'Place Order'}
            </button>
          </div>
        </div>

        <aside className="checkout-summary">
          <h2>Order summary</h2>
          <ul className="summary-items">
            {items.map((i) => (
              <li key={i.key}>
                <span className="summary-thumb">
                  <img src={assetUrl(i.image)} alt="" />
                  <span className="summary-qty">{i.quantity}</span>
                </span>
                <span className="summary-name">
                  {i.name}
                  <small>{Object.entries(i.attributes).map(([k, v]) => `${k}: ${v}`).join(' · ')}</small>
                </span>
                <span className="summary-price">{formatPrice(i.price * i.quantity)}</span>
              </li>
            ))}
          </ul>
          <div className="totals-row">
            <span>Subtotal</span>
            <span>{formatPrice(subtotal)}</span>
          </div>
          <div className="totals-row">
            <span>{fulfilment === 'pickup' ? 'Pickup' : 'Delivery'}</span>
            <span>{shipping ? formatPrice(shipping) : 'Free'}</span>
          </div>
          <div className="totals-row total">
            <span>Total</span>
            <strong>{formatPrice(total)}</strong>
          </div>
        </aside>
      </form>
    </div>
  );
};

export default CheckoutPage;
