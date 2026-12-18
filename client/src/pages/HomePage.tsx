import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, CakeSlice, Cherry, Clock, Coffee, Crown, Gift, Heart, MapPin, Sparkles, Star, Store, Award } from 'lucide-react';
import api, { assetUrl } from '../services/api';
import type { Product } from '../types';
import { useSettings } from '../context/SettingsContext';
import HeroSlider from '../components/HeroSlider';
import SectionTitle, { Separator } from '../components/SectionTitle';
import { ProductGrid, ProductGridSkeleton } from '../components/ProductCard';

type Tab = 'new' | 'best';

const CAT_ICONS = [CakeSlice, Heart, Sparkles, Crown, Gift, Cherry, Star, Coffee];

const HomePage = () => {
  const { settings, categories } = useSettings();
  const sections = settings?.homeSections;
  const [seasonal, setSeasonal] = useState<Product[] | null>(null);
  const [featured, setFeatured] = useState<Product[] | null>(null);
  const [newArrivals, setNewArrivals] = useState<Product[] | null>(null);
  const [bestSelling, setBestSelling] = useState<Product[] | null>(null);
  const [tab, setTab] = useState<Tab>('new');

  useEffect(() => {
    api.get('/products', { params: { featured: 1, limit: 8 } }).then((r) => setFeatured(r.data.data)).catch(() => setFeatured([]));
    api.get('/products', { params: { sort: 'latest', limit: 8 } }).then((r) => setNewArrivals(r.data.data)).catch(() => setNewArrivals([]));
    api.get('/products', { params: { sort: 'popularity', limit: 8 } }).then((r) => setBestSelling(r.data.data)).catch(() => setBestSelling([]));
  }, []);

  const seasonalCat = sections?.seasonal?.enabled ? sections.seasonal.category : '';
  useEffect(() => {
    if (!seasonalCat) return;
    api
      .get('/products', { params: { category: seasonalCat, limit: 4, sort: 'price-desc' } })
      .then((r) => setSeasonal(r.data.data))
      .catch(() => setSeasonal([]));
  }, [seasonalCat]);

  const tabProducts = tab === 'new' ? newArrivals : bestSelling;
  const leadHours = settings?.delivery?.leadTimeHours ?? 4;
  const storeCount = settings?.stores?.length || 3;
  const seasonalCols: 2 | 3 | 4 = seasonal && seasonal.length >= 3 ? (seasonal.length === 3 ? 3 : 4) : 2;

  return (
    <div className="home-page">
      <HeroSlider slides={settings?.slides || []} />

      <section className="craft-strip" aria-label="Patisserie promises">
        <div className="container craft-strip-grid">
          <div className="craft-item">
            <span className="craft-icon" aria-hidden><Clock size={19} strokeWidth={1.7} /></span>
            <div className="craft-copy">
              <strong>{leadHours}-Hour Delivery</strong>
              <span className="craft-sub">Fresh across Coimbatore</span>
            </div>
          </div>
          <div className="craft-item">
            <span className="craft-icon" aria-hidden><Sparkles size={19} strokeWidth={1.7} /></span>
            <div className="craft-copy">
              <strong>Baked Fresh Daily</strong>
              <span className="craft-sub">Artisanal sponges &amp; creams</span>
            </div>
          </div>
          <div className="craft-item">
            <span className="craft-icon" aria-hidden><Store size={19} strokeWidth={1.7} /></span>
            <div className="craft-copy">
              <strong>{storeCount} Boutiques</strong>
              <span className="craft-sub">Express counter pickup</span>
            </div>
          </div>
          <div className="craft-item">
            <span className="craft-icon" aria-hidden><Award size={19} strokeWidth={1.7} /></span>
            <div className="craft-copy">
              <strong>Every Celebration</strong>
              <span className="craft-sub">Custom flavours &amp; weights</span>
            </div>
          </div>
        </div>
      </section>

      {categories.length > 0 && (
        <section className="home-section container category-showcase">
          <SectionTitle
            kicker="Curated Collections"
            title="Browse by Category"
            text="Choose from signature flavours, celebration tiers, and seasonal patisserie."
          />
          <div className="category-capsule-grid">
            {categories.slice(0, 8).map((c, idx) => {
              const Icon = CAT_ICONS[idx % CAT_ICONS.length];
              return (
                <Link key={c._id || c.slug} to={`/product-category/${c.slug}`} className="category-capsule">
                  <span className="category-capsule-icon" aria-hidden>
                    <Icon size={20} strokeWidth={1.7} />
                  </span>
                  <span className="category-capsule-body">
                    <span className="category-capsule-name">{c.name}</span>
                    <span className="category-capsule-meta">
                      {c.count != null ? `${c.count} Handcrafted Cakes` : 'Explore Collection'}
                    </span>
                  </span>
                  <span className="category-capsule-arrow" aria-hidden>
                    <ArrowUpRight size={15} />
                  </span>
                </Link>
              );
            })}
          </div>
          <p className="category-showcase-more">
            <Link to="/shop-cakes" className="editorial-link">
              View Full Cake Menu <ArrowRight size={14} />
            </Link>
          </p>
        </section>
      )}

      {sections?.seasonal?.enabled && seasonalCat && (seasonal === null || seasonal.length > 0) && (
        <section className="home-section home-band-soft">
          <div className="container">
            <div className="seasonal-head">
              <span className="seasonal-badge">Limited Edition</span>
              <SectionTitle
                kicker="Seasonal Patisserie"
                title={sections.seasonal.title}
                text={sections.seasonal.text}
              />
              {sections.seasonal.linkLabel && (
                <p className="section-cta">
                  <Link to={`/product-category/${seasonalCat}`} className="editorial-link">
                    {sections.seasonal.linkLabel} <ArrowRight size={14} />
                  </Link>
                </p>
              )}
            </div>
            <div className={`seasonal-grid seasonal-cols-${seasonalCols}`}>
              {seasonal ? (
                <ProductGrid products={seasonal} columns={seasonalCols} showCategory={false} titleTag="h5" />
              ) : (
                <ProductGridSkeleton count={2} columns={2} />
              )}
            </div>
          </div>
        </section>
      )}

      <section className="home-section container featured-showcase">
        <SectionTitle
          kicker="Signature Creations"
          title={sections?.featured.title || 'Fresh Cake Delivery in Coimbatore'}
          text={sections?.featured.text}
        />
        {featured ? <ProductGrid products={featured} showCategory={false} titleTag="h5" /> : <ProductGridSkeleton count={8} />}
      </section>

      <section className="home-section home-band-alt">
        <div className="container">
          <SectionTitle
            kicker="Curated Selection"
            title={sections?.tabs.title || 'Delicious Cakes for Every Celebration!'}
            text={sections?.tabs.text}
          />
          <div className="tabs">
            <div className="tabs-nav-wrap">
              <div className="tabs-nav" role="tablist">
                <button role="tab" aria-selected={tab === 'new'} className={tab === 'new' ? 'active' : ''} onClick={() => setTab('new')}>
                  New Arrivals
                </button>
                <button role="tab" aria-selected={tab === 'best'} className={tab === 'best' ? 'active' : ''} onClick={() => setTab('best')}>
                  Best Selling
                </button>
              </div>
            </div>
            <div role="tabpanel" className="tabs-panel">
              {tabProducts ? <ProductGrid products={tabProducts} /> : <ProductGridSkeleton count={8} />}
            </div>
          </div>
          <p className="section-cta center">
            <Link to="/shop-cakes" className="btn">
              View all cakes
            </Link>
          </p>
        </div>
      </section>

      <section className="home-section container atelier-teaser">
        <div className="atelier-card">
          <div className="atelier-visuals">
            <img src={assetUrl('/uploads/site/about-1.webp')} alt="Call for Cake craftsmanship" loading="lazy" />
            <img src={assetUrl('/uploads/site/about-2.webp')} alt="Call for Cake patisserie" loading="lazy" />
          </div>
          <div className="atelier-copy">
            <span className="section-kicker">Our Patisserie</span>
            <h2 className="atelier-heading">Baked with Passion in Coimbatore</h2>
            <Separator align="left" />
            <p className="atelier-text">
              Every Call for Cake creation pairs timeless European patisserie technique with warm local hospitality—layered fresh to order for birthdays, weddings, and quiet everyday indulgences.
            </p>
            {(settings?.stores?.length || 0) > 0 && (
              <div className="atelier-stores">
                <span className="atelier-stores-label">Visit our boutiques</span>
                <div className="atelier-store-chips">
                  {settings!.stores.map((s) => (
                    <Link key={s._id || s.name} to="/contact-us" className="atelier-store-chip">
                      <MapPin size={13} /> {s.name}
                    </Link>
                  ))}
                </div>
              </div>
            )}
            <div className="atelier-actions">
              <Link to="/about-us" className="btn">
                Our Story
              </Link>
              <Link to="/contact-us" className="btn btn-outline">
                Locate Stores
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default HomePage;
