import { Resend } from 'resend';
import { createClient } from '@supabase/supabase-js';
import { render } from '@react-email/components';
import { RegistrationEmail } from '@/components/emails/RegistrationEmail';

async function createOnboardingLink(accountId: string, email: string, websiteUrl: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return undefined;

  try {
    const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await supabase.auth.admin.generateLink({ type: 'magiclink', email });
    if (error || data.user?.id !== accountId || !data.properties?.hashed_token) {
      console.warn('Could not generate an onboarding sign-in link.');
      return undefined;
    }

    const link = new URL('/auth/onboarding', websiteUrl);
    link.hash = new URLSearchParams({ token_hash: data.properties.hashed_token }).toString();
    return link.href;
  } catch {
    console.warn('Could not generate an onboarding sign-in link.');
    return undefined;
  }
}

// Helper for generic exponential backoff retries
async function withRetry<T>(
  operation: () => Promise<T>,
  maxRetries: number = 3,
  baseDelayMs: number = 1000
): Promise<T> {
  let attempt = 0;
  while (attempt < maxRetries) {
    try {
      // oxlint-disable-next-line react-doctor/async-await-in-loop -- false positive: sequential retry loop with backoff delay
      return await operation();
    } catch (error) {
      attempt++;
      if (attempt >= maxRetries) {
        throw error;
      }
      const delay = baseDelayMs * Math.pow(2, attempt - 1);
      console.warn(`Operation failed, retrying in ${delay}ms... (Attempt ${attempt + 1} of ${maxRetries})`);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
  throw new Error('Unreachable code in withRetry');
}

export async function sendRegistrationEmail({
  accountId,
  email,
  name,
  loginId,
  loginPass,
  role,
}: {
  accountId: string;
  email: string;
  name: string;
  loginId: string;
  loginPass: string;
  role: string;
}): Promise<string | null> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error('RESEND_API_KEY is missing. Onboarding email was skipped.');
    return null;
  }

  const resend = new Resend(apiKey);
  const websiteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://keidportal.qzz.io/';

  try {
    const signInUrl = await createOnboardingLink(accountId, email, websiteUrl);
    const html = await render(RegistrationEmail({ loginId, loginPass, websiteUrl, signInUrl, role, name }));
    const loginUrl = new URL('/login', websiteUrl).href;
    const text = [
      `Hello ${name},`,
      `Your ${role} account for the Bal Pradarshani Volunteer & ID portal is ready.`,
      signInUrl
        ? `Sign in with a one-time link: ${signInUrl}\nConfirm your sign-in on the portal. If the link expires, use the credentials below.`
        : `Sign in to the portal: ${loginUrl}`,
      `Login ID: ${loginId}\nTemporary password: ${loginPass}`,
      ...(signInUrl ? [`Sign in with your ID and password: ${loginUrl}`] : []),
      `For help or if you weren't expecting this email, contact the organizing team: ${new URL('/support', websiteUrl).href}`,
    ].join('\n\n');

    return await withRetry(async () => {
      const { data, error } = await resend.emails.send({
        from: 'Bal Pradarshani <onboarding@onboarding.keidportal.qzz.io>',
        to: [email],
        subject: 'Welcome to Bal Pradarshani – Your Account is Ready',
        html,
        text,
      }, { idempotencyKey: `registration-email/${accountId}` });

      if (error) throw new Error(error.message);
      if (!data?.id) throw new Error('Resend did not return an email ID.');
      return data.id;
    });
  } catch (error) {
    console.error('Onboarding email failed:', error);
    return null;
  }
}
