import { useEffect } from 'react';

const SITE = 'CallForCake';

/** Sets document.title as "<title> – CallForCake". */
export const usePageTitle = (title?: string) => {
  useEffect(() => {
    document.title = title
      ? `${title} – ${SITE}`
      : 'CallForCake – Best Cake Shop in Coimbatore | Order Online Cakes | Callforcake.com';
  }, [title]);
};
