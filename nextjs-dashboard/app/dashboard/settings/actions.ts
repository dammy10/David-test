'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { preferencesCookie, preferencesSchema } from '@/app/lib/preferences';

export async function savePreferences(formData: FormData) {
  if (!(await auth())?.user) redirect('/login');

  const result = preferencesSchema.safeParse({
    language: formData.get('language'),
    theme: formData.get('theme'),
    dateFormat: formData.get('dateFormat'),
  });
  if (!result.success) redirect('/dashboard/settings?status=invalid');

  (await cookies()).set(preferencesCookie, JSON.stringify(result.data), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 365 * 24 * 60 * 60,
  });

  redirect('/dashboard/settings?status=saved');
}

export async function resetPreferences() {
  if (!(await auth())?.user) redirect('/login');

  (await cookies()).delete(preferencesCookie);
  redirect('/dashboard/settings?status=reset');
}
