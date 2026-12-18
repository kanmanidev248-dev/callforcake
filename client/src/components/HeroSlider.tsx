import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import type { Slide } from '../types';
import { assetUrl } from '../services/api';

const HeroSlider = ({ slides }: { slides: Slide[] }) => {
  const [index, setIndex] = useState(0);
  const n = slides.length;

  const go = useCallback((i: number) => setIndex(((i % n) + n) % n), [n]);

  useEffect(() => {
    if (n > 0 && index >= n) setIndex(0);
  }, [n, index]);

  useEffect(() => {
    if (n < 2) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % n), 4000);
    return () => clearInterval(t);
  }, [n, index]);

  if (!n) return <div className="hero-bleed hero-slider-empty" />;

  const active = slides[index % n] || slides[0];

  return (
    <section className="hero-bleed" aria-roledescription="carousel">
      <div className="hero-slides-layer">
        {slides.map((s, i) => (
          <div
            key={s._id || i}
            className={`hero-slide${i === index ? ' active' : ''}`}
            aria-hidden={i !== index}
            role="group"
            aria-label={`Slide ${i + 1} of ${n}`}
          >
            <img src={assetUrl(s.image)} alt={s.title || s.subtitle || 'Call for Cake'} fetchPriority={i === 0 ? 'high' : 'low'} />
          </div>
        ))}
      </div>

      <div className="hero-feather" aria-hidden="true" />

      <div className="container hero-inner">
        <div className="hero-editorial">
          <div className="hero-kicker-line">
            <span className="hero-kicker-bar" aria-hidden="true" />
            <span>Fresh Cake Delivery in Coimbatore</span>
          </div>

          <div className="hero-copy" key={active._id || index}>
            {active.subtitle && <span className="hero-subtitle">{active.subtitle}</span>}
            <h1 className="hero-title">{active.title || 'Freshly Baked Celebrations'}</h1>
          </div>

          <div className="hero-actions">
            <Link to={active.link || '/shop-cakes'} className="btn">
              <span>Order Now</span>
              <ArrowRight size={14} />
            </Link>
            <Link to="/shop-cakes" className="btn btn-outline">
              Shop Menu
            </Link>
          </div>

          {n > 1 && (
            <div className="hero-bullets" role="tablist" aria-label="Slide selector">
              {slides.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  role="tab"
                  aria-selected={i === index}
                  className={i === index ? 'selected' : ''}
                  onClick={() => go(i)}
                  aria-label={`Go to slide ${i + 1}`}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <svg className="hero-curve" viewBox="0 0 1440 56" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0,18 C360,64 1080,64 1440,18 L1440,56 L0,56 Z" />
      </svg>
    </section>
  );
};

export default HeroSlider;
