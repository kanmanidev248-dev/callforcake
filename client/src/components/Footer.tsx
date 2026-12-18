import { Link } from 'react-router-dom';
import { Facebook, Instagram, ArrowUpRight } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';

const Footer = () => {
  const { settings } = useSettings();
  return (
    <footer className="site-footer">
      <div className="footer-ribbon">
        <div className="container footer-ribbon-inner">
          <p className="footer-ribbon-text">
            <span className="footer-ribbon-script">Handcrafted in Coimbatore</span>
            <span className="footer-ribbon-sub">Freshly baked celebrations delivered in {settings?.delivery?.leadTimeHours ?? 4} hours or ready for boutique pickup.</span>
          </p>
          <div className="footer-ribbon-actions">
            <Link to="/shop-cakes" className="footer-ribbon-btn">
              Order Online <ArrowUpRight size={14} />
            </Link>
            <Link to="/contact-us" className="footer-ribbon-link">
              Find a Store
            </Link>
          </div>
        </div>
      </div>
      <div className="footer-top">
        <div className="container footer-grid">
          <div className="footer-col footer-brand-col">
            <img src="/images/logo.png" alt="callforcake" className="footer-logo" loading="lazy" />
            <p>
              <span className="footer-label">E-mail:</span>{' '}
              <a href={`mailto:${settings?.email || 'orders@callforcake.com'}`}>{settings?.email || 'orders@callforcake.com'}</a>
            </p>
            {(settings?.phones || []).map((p) => (
              <p key={p}>
                <span className="footer-label">Phone:</span> <a href={`tel:${p.replace(/[^\d+]/g, '')}`}>{p}</a>
              </p>
            ))}
            <div className="social-diamonds">
              {settings?.facebook && (
                <a href={settings.facebook} target="_blank" rel="noopener noreferrer" aria-label="Facebook">
                  <span>
                    <Facebook size={15} />
                  </span>
                </a>
              )}
              {settings?.instagram && (
                <a href={settings.instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram">
                  <span>
                    <Instagram size={15} />
                  </span>
                </a>
              )}
            </div>
          </div>

          <div className="footer-col">
            <h5 className="footer-title">We are open</h5>
            <ul>
              {(settings?.stores || []).map((s) => (
                <li key={s._id || s.name}>
                  <a href={s.mapUrl} target="_blank" rel="noopener noreferrer">
                    {s.name}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="footer-col">
            <h5 className="footer-title">Quick Links</h5>
            <ul>
              <li><Link to="/">Home</Link></li>
              <li><Link to="/shop-cakes">Shop Cakes</Link></li>
              <li><Link to="/about-us">About Us</Link></li>
              <li><Link to="/contact-us">Contact Us</Link></li>
              <li><Link to="/my-account?mode=register">Register</Link></li>
            </ul>
          </div>

          <div className="footer-col">
            <h5 className="footer-title">Inform Links</h5>
            <ul>
              <li><Link to="/my-account">My Account</Link></li>
              <li><Link to="/privacy-policy">Privacy Policy</Link></li>
              <li><Link to="/terms-conditions">Terms &amp; Conditions</Link></li>
              <li><Link to="/shipping-policy">Shipping Policy</Link></li>
              <li><Link to="/refund-and-cancellation-policy">Refund &amp; Cancellation Policy</Link></li>
            </ul>
          </div>
        </div>
      </div>
      <div className="footer-bottom">
        <div className="container">{settings?.copyright || 'All right reserved by Call For Cake'}</div>
      </div>
    </footer>
  );
};

export default Footer;
