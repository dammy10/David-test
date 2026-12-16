import { readPreferences, type Preferences } from './preferences';
import { translator } from './translations';

export async function getTranslations() {
  const { language } = await readPreferences();
  return translator(language);
}

export function formatDashboardDate(date: string, { dateFormat, language }: Preferences) {
  const iso = date.slice(0, 10);
  if (dateFormat === 'iso') return iso;
  return new Intl.DateTimeFormat(language === 'fi' ? 'fi-FI' : 'en-US', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
  }).format(new Date(iso));
}
