import { cookies } from 'next/headers';
import { z } from 'zod';

export const preferencesSchema = z.object({
  language: z.enum(['en', 'fi']),
  theme: z.enum(['system', 'light', 'dark']),
  dateFormat: z.enum(['regional', 'iso']),
});

export type Preferences = z.infer<typeof preferencesSchema>;
export type Language = Preferences['language'];

export const defaultPreferences: Readonly<Preferences> = {
  language: 'en',
  theme: 'system',
  dateFormat: 'regional',
};

export const preferencesCookie = 'acme_preferences';

export async function readPreferences(): Promise<Preferences> {
  const value = (await cookies()).get(preferencesCookie)?.value;
  if (!value) return { ...defaultPreferences };

  try {
    const parsed = preferencesSchema.safeParse(JSON.parse(value));
    return parsed.success ? parsed.data : { ...defaultPreferences };
  } catch {
    return { ...defaultPreferences };
  }
}
