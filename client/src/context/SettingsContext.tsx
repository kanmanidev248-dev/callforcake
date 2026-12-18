import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from 'react';
import api from '../services/api';
import type { SiteSettings, Category } from '../types';

interface SettingsState {
  settings: SiteSettings | null;
  categories: Category[];
  reload: () => Promise<void>;
}

const SettingsContext = createContext<SettingsState>({ settings: null, categories: [], reload: async () => undefined });

export const SettingsProvider = ({ children }: { children: ReactNode }) => {
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);

  const reload = useCallback(async () => {
    try {
      const [s, c] = await Promise.all([api.get('/settings'), api.get('/categories')]);
      setSettings(s.data.data);
      setCategories(c.data.data);
    } catch {
      /* the site still renders with its static layout */
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  return <SettingsContext.Provider value={{ settings, categories, reload }}>{children}</SettingsContext.Provider>;
};

export const useSettings = () => useContext(SettingsContext);
