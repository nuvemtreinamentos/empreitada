import React, { createContext, useContext, useState, useEffect, useSyncExternalStore } from 'react';
import { translations, Locale } from './translations';
import { getUserStorage, subscribeStorageSync, getStorageSyncStatus } from '../services/userStorage';

interface LanguageContextType {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: typeof translations['pt-BR'];
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [locale, updateLocale] = useState<Locale>('pt-BR');
  const status = useSyncExternalStore(subscribeStorageSync, getStorageSyncStatus, getStorageSyncStatus);
  useEffect(() => {
    if (status.ready) {
      const saved = getUserStorage().getItem('buildtrack_locale');
      updateLocale(saved && saved in translations ? saved as Locale : 'pt-BR');
    }
  }, [status.ready]);
  const setLocale = (next: Locale) => {
    updateLocale(next);
    if (status.ready) getUserStorage().setItem('buildtrack_locale', next);
  };

  const value = {
    locale,
    setLocale,
    t: translations[locale]
  };

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export const useTranslation = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useTranslation must be used within a LanguageProvider');
  }
  return context;
};
