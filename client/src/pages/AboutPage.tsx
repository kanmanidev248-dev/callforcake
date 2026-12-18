import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Clock, Sparkles } from 'lucide-react';
import api, { assetUrl } from '../services/api';
import type { Page } from '../types';
import { Loader } from '../components/Common';
import { Separator } from '../components/SectionTitle';
import { usePageTitle } from '../utils/usePageTitle';

const AboutPage = () => {
  usePageTitle('About us');
  const [page, setPage] = useState<Page | null>(null);

  useEffect(() => {
    api
      .get('/pages/about-us')
      .then((r) => setPage(r.data.data))
      .catch(() => setPage({ _id: '', slug: 'about-us', title: 'About Us', content: '' }));
  }, []);

  return (
    <div className="about-page">
      <div className="container about-grid">
        <div className="about-text">
          <h5 className="about-kicker">Welcome to Call for Cake!</h5>
          <h2 className="about-title">{page?.title || 'About Us'}</h2>
          <Separator align="left" />
          {page ? <div className="rich-text" dangerouslySetInnerHTML={{ __html: page.content }} /> : <Loader />}
          <div className="about-actions">
            <Link to="/shop-cakes" className="btn">
              Explore Cakes
            </Link>
            <Link to="/contact-us" className="btn btn-outline">
              Visit Our Stores
            </Link>
          </div>
        </div>
        <div className="about-aside">
          <div className="about-images">
            <img src={assetUrl('/uploads/site/about-1.webp')} alt="callforcake" loading="lazy" />
            <img src={assetUrl('/uploads/site/about-2.webp')} alt="callforcake" loading="lazy" />
          </div>
          <div className="about-highlights">
            <div className="about-highlight-item">
              <span className="about-highlight-icon" aria-hidden><Award size={18} /></span>
              <div>
                <strong>Since 2012</strong>
                <span className="about-highlight-sub">Over a decade of Coimbatore craft</span>
              </div>
            </div>
            <div className="about-highlight-item">
              <span className="about-highlight-icon" aria-hidden><Sparkles size={18} /></span>
              <div>
                <strong>Freshly Layered</strong>
                <span className="about-highlight-sub">Baked to order for every milestone</span>
              </div>
            </div>
            <div className="about-highlight-item">
              <span className="about-highlight-icon" aria-hidden><Clock size={18} /></span>
              <div>
                <strong>Express Delivery</strong>
                <span className="about-highlight-sub">4-hour delivery &amp; boutique pickup</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AboutPage;
