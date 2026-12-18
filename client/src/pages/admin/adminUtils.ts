import api from '../../services/api';
import type { ProductImage } from '../../types';

/** Uploads images to /api/uploads and returns their stored paths. */
export const uploadImages = async (files: FileList | File[], folder: 'products' | 'site' = 'products'): Promise<ProductImage[]> => {
  const form = new FormData();
  Array.from(files).forEach((f) => form.append('images', f));
  // An explicit multipart type stops axios from turning the FormData into JSON;
  // the browser then adds the boundary itself.
  const r = await api.post(`/uploads?folder=${folder}`, form, { headers: { 'Content-Type': 'multipart/form-data' } });
  return r.data.data as ProductImage[];
};

/** "a, b\nc" → ["a", "b", "c"] */
export const splitList = (text: string): string[] =>
  text
    .split(/\r?\n|,/)
    .map((s) => s.trim())
    .filter(Boolean);

export const moveItem = <T,>(list: T[], from: number, to: number): T[] => {
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
};
