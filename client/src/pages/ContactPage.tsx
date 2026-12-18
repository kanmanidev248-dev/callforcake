import { MapPin, Phone, Mail, ArrowUpRight } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { usePageTitle } from '../utils/usePageTitle';
import { Separator } from '../components/SectionTitle';
import { Loader } from '../components/Common';

const ContactPage = () => {
  usePageTitle('Contact us');
  const { settings } = useSettings();

  return (
    <div className="contact-page">
      <div className="container">
        <span className="section-kicker">Visit Our Boutiques</span>
        <h1 className="contact-heading">we are open</h1>
        <Separator />
        {!settings ? (
          <Loader />
        ) : (
          <div className="store-grid">
            {settings.stores.map((s, idx) => (
              <div className="store-card" key={s._id || s.name}>
                <span className="store-number">Boutique {String(idx + 1).padStart(2, '0')}</span>
                <a href={s.mapUrl} target="_blank" rel="noopener noreferrer" className="store-icon" aria-label={`Open ${s.name} in Google Maps`}>
                  <MapPin size={30} strokeWidth={1.4} />
                </a>
                <h5>
                  <a href={s.mapUrl} target="_blank" rel="noopener noreferrer">
                    {s.name}
                  </a>
                </h5>
                <p>{s.address}</p>
                <div className="store-card-actions">
                  <a href={`tel:${s.phone.replace(/[^\d+]/g, '')}`} className="store-phone">
                    <Phone size={14} /> {s.phone}
                  </a>
                  <a href={s.mapUrl} target="_blank" rel="noopener noreferrer" className="store-directions">
                    Directions <ArrowUpRight size={13} />
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
        {settings && (
          <div className="contact-online">
            <span className="contact-online-label">Online Order Concierge</span>
            <div className="contact-online-links">
              <p>
                <Mail size={16} /> Online orders: <a href={`mailto:${settings.email}`}>{settings.email}</a>
              </p>
              <p>
                <Phone size={16} />{' '}
                {settings.phones.map((p, i) => (
                  <span key={p}>
                    {i > 0 && ' / '}
                    <a href={`tel:${p.replace(/[^\d+]/g, '')}`}>{p}</a>
                  </span>
                ))}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ContactPage;
