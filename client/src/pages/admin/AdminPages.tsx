import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ExternalLink, Pencil } from 'lucide-react';
import api, { errorMessage } from '../../services/api';
import type { Page } from '../../types';
import { Loader } from '../../components/Common';
import { usePageTitle } from '../../utils/usePageTitle';

const PageEditor = ({ slug }: { slug: string }) => {
  const navigate = useNavigate();
  const [page, setPage] = useState<Page | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [preview, setPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  usePageTitle(page ? `Edit ${page.title}` : 'Edit page');

  useEffect(() => {
    api
      .get(`/pages/${slug}`)
      .then((r) => {
        setPage(r.data.data);
        setTitle(r.data.data.title);
        setContent(r.data.data.content);
      })
      .catch((err) => {
        toast.error(errorMessage(err));
        navigate('/admin/pages');
      });
  }, [slug, navigate]);

  if (!page) return <Loader />;

  const save = async () => {
    setSaving(true);
    try {
      const r = await api.put(`/pages/${slug}`, { title, content });
      setPage(r.data.data);
      setContent(r.data.data.content);
      toast.success('Page saved.');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <p>
        <Link to="/admin/pages">← All pages</Link>
      </p>
      <div className="admin-title-row">
        <h1 className="admin-title">Edit page</h1>
        <a href={`/${slug}`} target="_blank" rel="noopener noreferrer" className="admin-btn secondary">
          <ExternalLink size={16} /> View on site
        </a>
      </div>
      <section className="admin-card">
        <label className="admin-field">
          <span>Title *</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={150} />
        </label>
        <div className="admin-field">
          <div className="field-head">
            <span>Content (HTML)</span>
            <div className="chip-row">
              <button type="button" className={!preview ? 'chip active' : 'chip'} onClick={() => setPreview(false)}>
                HTML
              </button>
              <button type="button" className={preview ? 'chip active' : 'chip'} onClick={() => setPreview(true)}>
                Preview
              </button>
            </div>
          </div>
          {preview ? (
            <div className="html-preview rich-text" dangerouslySetInnerHTML={{ __html: content }} />
          ) : (
            <textarea className="mono" rows={22} value={content} onChange={(e) => setContent(e.target.value)} aria-label="Page content" />
          )}
          <small className="muted">Scripts, styles and unsafe attributes are removed when saving.</small>
        </div>
        <button className="admin-btn" onClick={save} disabled={saving || !title.trim()}>
          {saving ? 'Saving…' : 'Save page'}
        </button>
      </section>
    </div>
  );
};

const AdminPages = () => {
  const { slug } = useParams();
  const [pages, setPages] = useState<Page[] | null>(null);
  usePageTitle(slug ? undefined : 'Pages');

  useEffect(() => {
    if (slug) return;
    api
      .get('/pages')
      .then((r) => setPages(r.data.data))
      .catch((err) => {
        toast.error(errorMessage(err));
        setPages([]);
      });
  }, [slug]);

  if (slug) return <PageEditor key={slug} slug={slug} />;

  return (
    <div>
      <h1 className="admin-title">Pages</h1>
      <p className="muted">The About page and the policy pages linked in the footer. Store addresses and contact details are under Settings.</p>
      <section className="admin-card">
        {!pages ? (
          <Loader />
        ) : (
          <div className="table-scroll"><table className="admin-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Address</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {pages.map((p) => (
                <tr key={p._id}>
                  <td>
                    <Link to={`/admin/pages/${p.slug}`}>
                      <strong>{p.title}</strong>
                    </Link>
                  </td>
                  <td className="small">/{p.slug}</td>
                  <td className="row-actions">
                    <Link to={`/admin/pages/${p.slug}`} aria-label={`Edit ${p.title}`} title="Edit">
                      <Pencil size={16} />
                    </Link>
                    <a href={`/${p.slug}`} target="_blank" rel="noopener noreferrer" aria-label={`View ${p.title}`} title="View on site">
                      <ExternalLink size={16} />
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </section>
    </div>
  );
};

export default AdminPages;
