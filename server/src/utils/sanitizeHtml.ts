/**
 * Minimal allow-list HTML sanitiser for admin-edited page content.
 * Keeps simple formatting tags, drops every attribute except a safe href.
 */
const ALLOWED = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'ul', 'ol', 'li', 'a', 'strong', 'b', 'em', 'i', 'u', 'br', 'blockquote']);

export const sanitizeHtml = (input: string): string => {
  let html = String(input || '');
  // Remove dangerous blocks entirely (with their content).
  html = html.replace(/<(script|style|iframe|object|embed|noscript|template|svg|math)[\s\S]*?<\/\1\s*>/gi, '');
  html = html.replace(/<!--[\s\S]*?-->/g, '');

  return html.replace(/<\/?([a-zA-Z0-9]+)([^>]*)>/g, (full, rawTag: string, attrs: string) => {
    const tag = rawTag.toLowerCase();
    if (!ALLOWED.has(tag)) return '';
    const closing = full.startsWith('</');
    if (closing) return `</${tag}>`;
    if (tag === 'a') {
      const m = attrs.match(/href\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/i);
      const href = (m?.[2] ?? m?.[3] ?? m?.[4] ?? '').trim();
      const safe = /^(https?:\/\/|mailto:|tel:|\/|#)/i.test(href) ? href.replace(/"/g, '&quot;') : '';
      const external = /^https?:\/\//i.test(safe);
      return safe ? `<a href="${safe}"${external ? ' target="_blank" rel="noopener noreferrer"' : ''}>` : '<a>';
    }
    return tag === 'br' ? '<br />' : `<${tag}>`;
  });
};
