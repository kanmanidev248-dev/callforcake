import { ReactNode } from 'react';

/** Section heading with the theme's gold line-and-diamond separator. */
export const Separator = ({ align = 'center' }: { align?: 'center' | 'left' }) => (
  <div className={`separator separator-${align}`} aria-hidden>
    <span className="separator-line" />
    <span className="separator-dot" />
  </div>
);

const SectionTitle = ({
  title,
  text,
  kicker,
  align = 'center',
  as: Tag = 'h2',
  children,
}: {
  title: string;
  text?: string;
  kicker?: string;
  align?: 'center' | 'left';
  as?: 'h1' | 'h2';
  children?: ReactNode;
}) => (
  <div className={`section-title section-title-${align}`}>
    {kicker && <span className="section-kicker">{kicker}</span>}
    <Tag className="section-title-heading">{title}</Tag>
    <Separator align={align} />
    {text && <p className="section-title-text">{text}</p>}
    {children}
  </div>
);

export default SectionTitle;
