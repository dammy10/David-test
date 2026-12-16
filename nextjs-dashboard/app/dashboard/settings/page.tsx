import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { readPreferences } from '@/app/lib/preferences';
import { Button } from '@/app/ui/button';
import { lusitana } from '@/app/ui/fonts';
import { resetPreferences, savePreferences } from './actions';

const copy = {
  en: {
    title: 'Settings',
    description: 'Choose how Acme Dashboard looks and displays dates in this browser.',
    language: 'Language',
    theme: 'Theme',
    system: 'Match device',
    light: 'Light',
    dark: 'Dark',
    dateFormat: 'Date format',
    regional: 'Regional (language default)',
    iso: 'Year-month-day (ISO)',
    save: 'Save settings',
    reset: 'Reset to defaults',
    saved: 'Settings saved.',
    resetComplete: 'Default settings restored.',
    invalid: 'Choose a supported language, theme, and date format.',
  },
  fi: {
    title: 'Asetukset',
    description: 'Valitse hallintapaneelin ulkoasu ja päivämäärien esitystapa tässä selaimessa.',
    language: 'Kieli',
    theme: 'Teema',
    system: 'Laitteen asetuksen mukaan',
    light: 'Vaalea',
    dark: 'Tumma',
    dateFormat: 'Päivämäärän muoto',
    regional: 'Kielen mukainen',
    iso: 'Vuosi-kuukausi-päivä (ISO)',
    save: 'Tallenna asetukset',
    reset: 'Palauta oletukset',
    saved: 'Asetukset tallennettu.',
    resetComplete: 'Oletusasetukset palautettu.',
    invalid: 'Valitse tuettu kieli, teema ja päivämäärän muoto.',
  },
};

export async function generateMetadata(): Promise<Metadata> {
  const { language } = await readPreferences();
  return { title: copy[language].title };
}

const selectClass =
  'w-full rounded-md border-gray-300 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:ring-blue-600';

function SettingRow({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="grid gap-2 px-4 py-4 sm:grid-cols-[1fr_16rem] sm:items-center sm:px-6">
      <label htmlFor={id} className="text-sm font-medium">{label}</label>
      {children}
    </div>
  );
}

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const [{ language, theme, dateFormat }, { status }] = await Promise.all([
    readPreferences(),
    searchParams,
  ]);
  const text = copy[language];
  const feedback = status === 'saved' ? text.saved : status === 'reset' ? text.resetComplete : null;

  return (
    <main className="max-w-3xl space-y-6">
      <header className="space-y-2">
        <h1 className={`${lusitana.className} text-2xl md:text-3xl`}>{text.title}</h1>
        <p className="text-sm text-gray-600">{text.description}</p>
      </header>

      {feedback && (
        <p role="status" className="rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-900">{feedback}</p>
      )}
      {status === 'invalid' && (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{text.invalid}</p>
      )}

      <form action={savePreferences} key={`${language}-${theme}-${dateFormat}-${status ?? ''}`}>
        <div className="divide-y divide-gray-200 rounded-xl border border-gray-200 bg-gray-50">
          <SettingRow id="settings-language" label={text.language}>
            <select id="settings-language" name="language" defaultValue={language} className={selectClass}>
              <option value="en" lang="en">English</option>
              <option value="fi" lang="fi">Suomi</option>
            </select>
          </SettingRow>
          <SettingRow id="settings-theme" label={text.theme}>
            <select id="settings-theme" name="theme" defaultValue={theme} className={selectClass}>
              <option value="system">{text.system}</option>
              <option value="light">{text.light}</option>
              <option value="dark">{text.dark}</option>
            </select>
          </SettingRow>
          <SettingRow id="settings-date-format" label={text.dateFormat}>
            <select id="settings-date-format" name="dateFormat" defaultValue={dateFormat} className={selectClass}>
              <option value="regional">{text.regional}</option>
              <option value="iso">{text.iso}</option>
            </select>
          </SettingRow>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
          <Button type="submit" className="!bg-blue-700 hover:!bg-blue-800">{text.save}</Button>
          <button type="submit" formAction={resetPreferences} className="h-10 rounded-lg border border-gray-300 bg-white px-4 text-sm font-medium text-gray-700 hover:bg-gray-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600">
            {text.reset}
          </button>
        </div>
      </form>
    </main>
  );
}
