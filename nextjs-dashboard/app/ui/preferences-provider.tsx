'use client';

import { createContext, useContext, type ReactNode } from 'react';
import type { Language } from '@/app/lib/preferences';
import { translator } from '@/app/lib/translations';

const LanguageContext = createContext<Language>('en');

export function LanguageProvider({ language, children }: { language: Language; children: ReactNode }) {
  return <LanguageContext.Provider value={language}>{children}</LanguageContext.Provider>;
}

export function useTranslations() {
  return translator(useContext(LanguageContext));
}
