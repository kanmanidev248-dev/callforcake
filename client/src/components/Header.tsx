import { useEffect, useRef, useState, FormEvent } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Search, ShoppingBag, User, X, Menu, Instagram, Facebook, House, CakeSlice } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useSettings } from '../context/SettingsContext';
import { assetUrl } from '../services/api';
import { formatPrice } from '../utils/format';

const MENU = [
  { to: '/', label: 'Home', end: true },
  { to: '/shop-cakes', label: 'Shop Cakes' },
  { to: '/about-us', label: 'About us' },
  { to: '/contact-us', label: 'Contact us' },
];

const MiniCart = () => {
  const { items, subtotal, remove } = useCart();
  if (!items.length) return <p className="mini-cart-empty">No products in the cart.</p>;
  return (
    <>
      <ul className="mini-cart-list">
        {items.map((i) => (
          <li key={i.key}>
            <Link to={`/product/${i.slug}`} className="mini-cart-thumb">
              <img src={assetUrl(i.image)} alt={i.name} />
            </Link>
            <div className="mini-cart-info">
              <Link to={`/product/${i.slug}`}>{i.name}</Link>
              <span className="mini-cart-attrs">{Object.values(i.attributes).join(' · ')}</span>
              <span>
                {i.quantity} × {formatPrice(i.price)}
              </span>
            </div>
            <button className="mini-cart-remove" onClick={() => remove(i.key)} aria-label={`Remove ${i.name}`}>
              <X size={14} />
            </button>
          </li>
        ))}
      </ul>
      <div className="mini-cart-total">
        <span>Subtotal:</span> <strong>{formatPrice(subtotal)}</strong>
      </div>
      <div className="mini-cart-buttons">
        <Link to="/cart" className="btn btn-outline btn-sm">
          View cart
        </Link>
        <Link to="/checkout" className="btn btn-sm">
          Checkout
        </Link>
      </div>
    </>
  );
};

const Header = () => {
  const { count } = useCart();
  const { settings } = useSettings();
  const [scrolled, setScrolled] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 120);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setSearchOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    if (searchOpen) searchRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setSearchOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [searchOpen]);

  const submitSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    navigate(`/shop-cakes?s=${encodeURIComponent(q)}`);
    setQuery('');
  };

  return (
    <>
      <div className="top-bar">
        <div className="container top-bar-inner">
          {/* Announcement scrolls right-to-left in a seamless loop: two identical
              halves, the track slides by exactly one half. Screen readers get
              the message once, from the sr-only copy. */}
          <div className="top-bar-marquee">
            <p className="sr-only">{settings?.topBarMessage}</p>
            {settings?.topBarMessage && (
              <div className="top-bar-track" aria-hidden="true">
                {[0, 1].map((half) => (
                  <div className="top-bar-group" key={half}>
                    {[0, 1].map((i) => (
                      <span className="top-bar-item" key={i}>
                        <span>{settings.topBarMessage}</span>
                        <span className="top-bar-ornament" />
                      </span>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="top-bar-social">
            {settings?.facebook && (
              <a href={settings.facebook} target="_blank" rel="noopener noreferrer" aria-label="Facebook">
                <Facebook size={15} />
              </a>
            )}
            {settings?.instagram && (
              <a href={settings.instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram">
                <Instagram size={15} />
              </a>
            )}
          </div>
        </div>
      </div>

      <header className={`site-header${scrolled ? ' is-sticky' : ''}`}>
        <div className="header-inner">
          <div className="header-left">
            <button className="header-icon mobile-toggle" onClick={() => setMobileOpen((o) => !o)} aria-label="Menu" aria-expanded={mobileOpen}>
              {mobileOpen ? <X size={26} /> : <Menu size={26} />}
            </button>
            <nav className="main-menu" aria-label="Main menu">
              <ul>
                {MENU.map((m) => (
                  <li key={m.to}>
                    <NavLink to={m.to} end={m.end}>
                      {m.label}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </nav>
          </div>

          <Link to="/" className="header-logo" aria-label="Call for Cake – Home">
            <img src="/images/logo.png" alt="Call for Cake" />
          </Link>

          <div className="header-icons">
            <Link to="/my-account" className="header-icon" aria-label="My account">
              <User size={21} strokeWidth={1.6} />
            </Link>
            <div className="header-cart">
              <Link to="/cart" className="header-icon" aria-label={`Cart, ${count} items`}>
                <ShoppingBag size={21} strokeWidth={1.6} />
                <span className="cart-count">{count}</span>
              </Link>
              <div className="mini-cart-dropdown">
                <MiniCart />
              </div>
            </div>
            <button className="header-icon" onClick={() => setSearchOpen(true)} aria-label="Search">
              <Search size={21} strokeWidth={1.6} />
            </button>
          </div>

          {searchOpen && (
            <form className="search-cover" onSubmit={submitSearch} role="search">
              <Search size={20} className="search-cover-icon" aria-hidden />
              <input
                ref={searchRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search cakes, flavours, occasions…"
                aria-label="Search for cakes"
              />
              <button type="submit" className="btn btn-sm search-submit">
                Search
              </button>
              <button type="button" className="search-close" onClick={() => setSearchOpen(false)} aria-label="Close search">
                <X size={22} />
              </button>
            </form>
          )}
        </div>

        <nav id="mobile-menu" className={`mobile-nav${mobileOpen ? ' open' : ''}`} aria-label="Mobile menu">
          <ul>
            {MENU.map((m) => (
              <li key={m.to}>
                <NavLink to={m.to} end={m.end}>
                  {m.label}
                </NavLink>
              </li>
            ))}
            <li>
              <NavLink to="/my-account">My Account</NavLink>
            </li>
          </ul>
        </nav>
      </header>
      <div className="header-spacer" aria-hidden />

      {/* Phones: app-style tab bar fixed to the bottom of the screen */}
      <nav className="tab-bar" aria-label="Quick navigation">
        <NavLink to="/" end className="tab-bar-item">
          <House size={22} strokeWidth={1.7} aria-hidden />
          <span>Home</span>
        </NavLink>
        <NavLink to="/shop-cakes" className="tab-bar-item">
          <CakeSlice size={22} strokeWidth={1.7} aria-hidden />
          <span>Shop</span>
        </NavLink>
        <NavLink to="/cart" className="tab-bar-item" aria-label={`Cart, ${count} items`}>
          <span className="tab-bar-icon">
            <ShoppingBag size={22} strokeWidth={1.7} aria-hidden />
            {count > 0 && <span className="tab-bar-badge">{count > 99 ? '99+' : count}</span>}
          </span>
          <span>Cart</span>
        </NavLink>
        <NavLink to="/my-account" className="tab-bar-item">
          <User size={22} strokeWidth={1.7} aria-hidden />
          <span>Account</span>
        </NavLink>
        <button
          type="button"
          className={`tab-bar-item${mobileOpen ? ' active' : ''}`}
          onClick={() => setMobileOpen((o) => !o)}
          aria-expanded={mobileOpen}
          aria-controls="mobile-menu"
        >
          {mobileOpen ? <X size={22} strokeWidth={1.7} aria-hidden /> : <Menu size={22} strokeWidth={1.7} aria-hidden />}
          <span>Menu</span>
        </button>
      </nav>
    </>
  );
};

export default Header;
