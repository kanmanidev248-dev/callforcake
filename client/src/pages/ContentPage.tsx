import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, FileText, Mail, RotateCcw, ShieldCheck, Truck, type LucideIcon } from 'lucide-react';
import api from '../services/api';
import type { Page } from '../types';
import { Loader } from '../components/Common';
import { Separator } from '../components/SectionTitle';
import { usePageTitle } from '../utils/usePageTitle';
import NotFoundPage from './NotFoundPage';

interface PolicyHighlight {
  icon: LucideIcon;
  label: string;
}

interface PolicyMeta {
  kicker: string;
  subtitle: string;
  highlights: PolicyHighlight[];
}

const POLICY_META: Record<string, PolicyMeta> = {
  'privacy-policy': {
    kicker: 'Data & Privacy',
    subtitle: 'How Call for Cake collects, safeguards, and lets you manage your account and order details.',
    highlights: [
      { icon: ShieldCheck, label: 'India Customer Privacy' },
      { icon: FileText, label: 'Transparent Data Use' },
      { icon: Mail, label: 'Account Control via Email' },
    ],
  },
  'terms-conditions': {
    kicker: 'Service Agreement',
    subtitle: 'Clear store guidelines covering website usage, cake pricing, orders, and Coimbatore jurisdiction.',
    highlights: [
      { icon: FileText, label: '21 Structured Sections' },
      { icon: ShieldCheck, label: 'Secure Store Usage' },
      { icon: Clock, label: 'Coimbatore Governing Law' },
    ],
  },
  'shipping-policy': {
    kicker: 'Delivery Guidelines',
    subtitle: 'Delivery time windows, same-day dispatch cut-offs, serviceable areas, and attempt rules.',
    highlights: [
      { icon: Clock, label: '9:00 AM – 6:00 PM Window' },
      { icon: Truck, label: 'Same-Day Cut-off: 5 PM' },
      { icon: ShieldCheck, label: 'Single Execution Attempt' },
    ],
  },
  'refund-and-cancellation-policy': {
    kicker: 'Cancellations & Refunds',
    subtitle: 'Cancellation time limits, freshness quality standards, allergen disclosure, and refund timelines.',
    highlights: [
      { icon: Clock, label: '30-Min Same-Day Cancel' },
      { icon: RotateCcw, label: '4-Day Advance Cancellation' },
      { icon: ShieldCheck, label: '14-Working-Day Refund' },
    ],
  },
};

const POLICY_LINKS = [
  { slug: 'privacy-policy', label: 'Privacy Policy' },
  { slug: 'terms-conditions', label: 'Terms & Conditions' },
  { slug: 'shipping-policy', label: 'Shipping Policy' },
  { slug: 'refund-and-cancellation-policy', label: 'Refund & Cancellation Policy' },
];

type PolicyBlock =
  | { type: 'lead'; html: string }
  | { type: 'paragraph'; html: string }
  | { type: 'points'; items: { html: string; subItems?: string[] }[] }
  | { type: 'rules'; items: { number: string; html: string; subItems?: string[] }[] };

interface PolicySection {
  id: string;
  number: string;
  badge?: string;
  title: string;
  blocks: PolicyBlock[];
}

const UPPER_KEEP = new Set(['AND', 'OR', 'OF', 'THE', 'IN', 'TO', 'FOR', 'ON', 'AT', 'BY', 'WITH']);

const formatHeading = (raw: string): { badge?: string; title: string } => {
  const clean = raw.replace(/\s+/g, ' ').trim();
  const secMatch = clean.match(/^SECTION\s+(\d+)\s*[–—-]\s*(.+)$/i);
  const titleSource = secMatch ? secMatch[2].trim() : clean;
  const badge = secMatch ? `Section ${secMatch[1].padStart(2, '0')}` : undefined;

  const letters = titleSource.replace(/[^A-Za-z]/g, '');
  const isAllCaps = letters.length > 3 && letters === letters.toUpperCase();
  if (!isAllCaps) return { badge, title: titleSource };

  const title = titleSource
    .toLowerCase()
    .split(' ')
    .map((word, idx) => {
      const upper = word.toUpperCase();
      if (idx > 0 && UPPER_KEEP.has(upper)) return word;
      if (word.startsWith('(') && word.length > 1) return `(${word.charAt(1).toUpperCase()}${word.slice(2)}`;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
  return { badge, title };
};

/** Split a dense HTML paragraph cleanly into readable sentences without breaking inline tags or domain names. */
const splitHtmlSentences = (html: string): string[] => {
  const normalized = html
    .replace(/\.\.(?=\s|$)/g, '.')
    .replace(/([a-z0-9)])\s+1\.\s+/g, '$1 ')
    .replace(/,\s*$/, '')
    .trim();

  if (!normalized) return [];

  if (/<br\s*\/?>/i.test(normalized)) {
    return normalized
      .split(/<br\s*\/?>/i)
      .map((part) => part.trim())
      .filter(Boolean);
  }

  const tags: string[] = [];
  const masked = normalized.replace(/<(a|strong|em|b|i)\b[^>]*>[\s\S]*?<\/\1>/gi, (m) => {
    const idx = tags.push(m) - 1;
    return `%%TAG_${idx}%%`;
  });

  const parts = masked
    .split(/(?<=[.!?])\s+(?=[A-Z0-9“"(%])/)
    .map((part) => part.replace(/%%TAG_(\d+)%%/g, (_, i) => tags[Number(i)] || '').trim())
    .filter(Boolean);

  // Merge tiny accidental splits (e.g. "e.g." / short fragments < 22 chars) back with previous sentence
  const merged: string[] = [];
  for (const part of parts) {
    const textLen = part.replace(/<[^>]+>/g, '').trim().length;
    if (merged.length > 0 && textLen < 22) {
      merged[merged.length - 1] = `${merged[merged.length - 1]} ${part}`;
    } else {
      merged.push(part);
    }
  }
  return merged;
};

const paragraphToBlocks = (html: string): PolicyBlock[] => {
  const plain = html.replace(/<[^>]+>/g, '').trim();
  if (!plain) return [];

  // Break at <br> or split dense walls into lead + points
  const sentences = splitHtmlSentences(html);
  if (sentences.length >= 3 || plain.length > 260) {
    if (sentences.length >= 2) {
      const [first, ...rest] = sentences;
      return [
        { type: 'lead', html: first },
        { type: 'points', items: rest.map((s) => ({ html: s })) },
      ];
    }
  }
  return [{ type: 'paragraph', html: sentences[0] || html }];
};

const parseListItems = (listEl: Element): { html: string; subItems?: string[] }[] => {
  const items: { html: string; subItems?: string[] }[] = [];
  Array.from(listEl.children).forEach((child) => {
    if (child.tagName.toLowerCase() !== 'li') return;
    const clone = child.cloneNode(true) as Element;
    const subItems: string[] = [];
    Array.from(clone.querySelectorAll('ul, ol')).forEach((nested) => {
      Array.from(nested.querySelectorAll(':scope > li')).forEach((sub) => {
        const subText = sub.innerHTML.replace(/,\s*$/, '').trim();
        if (subText) subItems.push(subText);
      });
      nested.remove();
    });
    const cleaned = clone.innerHTML
      .replace(/,\s*$/, '')
      .replace(/\s+:\s*$/, ':')
      .trim();
    if (cleaned) {
      items.push(subItems.length ? { html: cleaned, subItems } : { html: cleaned });
    }
  });
  return items;
};

const parsePolicyContent = (html: string, slug: string): PolicySection[] => {
  if (!html.trim()) return [];
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const children = Array.from(doc.body.children);

  // Special case: top-level ordered/unordered list (e.g. Shipping Policy)
  const hasHeading = children.some((el) => /^h[1-4]$/i.test(el.tagName));
  if (!hasHeading && children.length === 1 && (children[0].tagName === 'OL' || children[0].tagName === 'UL')) {
    const listItems = parseListItems(children[0]);
    return [
      {
        id: 'section-1',
        number: '01',
        badge: 'Delivery Terms',
        title: 'Shipping & Delivery Guidelines',
        blocks: [
          {
            type: 'rules',
            items: listItems.map((it, idx) => ({
              number: String(idx + 1).padStart(2, '0'),
              html: it.html,
              subItems: it.subItems,
            })),
          },
        ],
      },
    ];
  }

  const sections: PolicySection[] = [];
  let current: PolicySection | null = null;

  const ensureSection = (rawTitle: string) => {
    const num = String(sections.length + 1).padStart(2, '0');
    const { badge, title } = formatHeading(rawTitle);
    const sec: PolicySection = {
      id: `section-${sections.length + 1}`,
      number: num,
      badge,
      title,
      blocks: [],
    };
    sections.push(sec);
    current = sec;
    return sec;
  };

  for (const el of children) {
    const tag = el.tagName.toLowerCase();
    if (tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4') {
      ensureSection(el.textContent || 'Policy Details');
      continue;
    }

    if (!current) {
      const defaultTitle =
        slug === 'refund-and-cancellation-policy' ? 'General Refund & Quality Policy' : 'Policy Overview';
      ensureSection(defaultTitle);
    }

    if (tag === 'p') {
      current!.blocks.push(...paragraphToBlocks(el.innerHTML));
    } else if (tag === 'ul' || tag === 'ol') {
      const items = parseListItems(el);
      if (items.length) {
        current!.blocks.push({ type: 'points', items });
      }
    } else {
      const content = el.innerHTML.trim();
      if (content) current!.blocks.push({ type: 'paragraph', html: content });
    }
  }

  return sections;
};

/** Policy pages (privacy, terms, shipping, refund) loaded from the CMS and structured for clarity. */
const ContentPage = ({ slug }: { slug: string }) => {
  const [page, setPage] = useState<Page | null>(null);
  const [missing, setMissing] = useState(false);
  usePageTitle(page?.title);

  useEffect(() => {
    setPage(null);
    setMissing(false);
    api
      .get(`/pages/${slug}`)
      .then((r) => setPage(r.data.data))
      .catch(() => setMissing(true));
  }, [slug]);

  const sections = useMemo(() => (page ? parsePolicyContent(page.content, slug) : []), [page, slug]);
  const meta = POLICY_META[slug];

  if (missing) return <NotFoundPage />;

  return (
    <div className="policy-page">
      <div className="page-hero-band">
        <div className="container">
          <nav className="breadcrumbs" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <span className="breadcrumbs-sep" aria-hidden="true">/</span>
            <span>{page?.title || 'Policy'}</span>
          </nav>
          {meta && <span className="policy-kicker">{meta.kicker}</span>}
          <h1 className="page-heading">{page?.title || 'Loading…'}</h1>
          <Separator />
          {meta && <p className="shop-description">{meta.subtitle}</p>}
          {meta && (
            <div className="policy-highlights">
              {meta.highlights.map(({ icon: Icon, label }) => (
                <span key={label} className="policy-highlight-pill">
                  <Icon size={14} aria-hidden="true" />
                  <span>{label}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="container page-pad">
        {!page ? (
          <Loader />
        ) : (
          <div className="policy-shell">
            <aside className="policy-sidebar">
              {sections.length > 1 && (
                <nav className="policy-side-card" aria-label="On this page">
                  <span className="policy-side-label">On this page</span>
                  <ul className="policy-toc">
                    {sections.map((s) => (
                      <li key={s.id}>
                        <a
                          href={`#${s.id}`}
                          onClick={(e) => {
                            e.preventDefault();
                            document.getElementById(s.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                          }}
                        >
                          <span className="policy-toc-num">{s.number}</span>
                          <span>{s.title}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </nav>
              )}

              <div className="policy-side-card">
                <span className="policy-side-label">Store Policies</span>
                <ul className="policy-link-list">
                  {POLICY_LINKS.map((item) => (
                    <li key={item.slug}>
                      <Link to={`/${item.slug}`} className={item.slug === slug ? 'active' : ''}>
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="policy-side-card policy-help-card">
                <span className="policy-side-label">Need Assistance?</span>
                <p>Have a question about an order, delivery slot, or refund request?</p>
                <a href="mailto:orders@callforcake.com" className="policy-help-mail">
                  <Mail size={14} aria-hidden="true" />
                  <span>orders@callforcake.com</span>
                </a>
                <Link to="/contact-us" className="btn btn-outline btn-sm btn-block">
                  Contact Us
                </Link>
              </div>
            </aside>

            <div className="policy-cards">
              {sections.map((sec) => (
                <section key={sec.id} id={sec.id} className="policy-card">
                  <div className="policy-card-head">
                    <span className="policy-num">{sec.badge || sec.number}</span>
                    <h2>{sec.title}</h2>
                  </div>

                  <div className="policy-card-body">
                    {sec.blocks.map((block, bIdx) => {
                      if (block.type === 'lead') {
                        return <p key={bIdx} className="policy-lead" dangerouslySetInnerHTML={{ __html: block.html }} />;
                      }
                      if (block.type === 'paragraph') {
                        return <p key={bIdx} className="policy-para" dangerouslySetInnerHTML={{ __html: block.html }} />;
                      }
                      if (block.type === 'points') {
                        return (
                          <ul key={bIdx} className="policy-points">
                            {block.items.map((item, iIdx) => (
                              <li key={iIdx}>
                                <span dangerouslySetInnerHTML={{ __html: item.html }} />
                                {item.subItems && item.subItems.length > 0 && (
                                  <ul className="policy-subpoints">
                                    {item.subItems.map((sub, sIdx) => (
                                      <li key={sIdx} dangerouslySetInnerHTML={{ __html: sub }} />
                                    ))}
                                  </ul>
                                )}
                              </li>
                            ))}
                          </ul>
                        );
                      }
                      if (block.type === 'rules') {
                        return (
                          <ol key={bIdx} className="policy-rule-list">
                            {block.items.map((rule) => (
                              <li key={rule.number} className="policy-rule-item">
                                <span className="policy-rule-num">{rule.number}</span>
                                <div className="policy-rule-body">
                                  <span dangerouslySetInnerHTML={{ __html: rule.html }} />
                                  {rule.subItems && rule.subItems.length > 0 && (
                                    <ul className="policy-subpoints">
                                      {rule.subItems.map((sub, sIdx) => (
                                        <li key={sIdx} dangerouslySetInnerHTML={{ __html: sub }} />
                                      ))}
                                    </ul>
                                  )}
                                </div>
                              </li>
                            ))}
                          </ol>
                        );
                      }
                      return null;
                    })}
                  </div>
                </section>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ContentPage;
