import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireAdmin } from '@/lib/auth';
import { ApiError } from '@/lib/api-error-handler';
import { getConfig, isSecretSettingKey, maskSecret, setConfig } from '@/lib/config';
import { brandedEmailHtml, getEmailBrand, getEmailDeliveryStatus, sendTemplateEmail } from '@/lib/email';
import { escapeHtml } from '@/lib/email-shell';
import { sanitizeRichHtml } from '@/lib/content-sanitize';
import {
  isValidEmailAddress,
  parseEmailList,
  validateStripeKeyPair,
} from '@/lib/ownership-handoff-shared';
import { LEGAL_PAGES, SITE_CONTENT_KEYS } from '@/lib/site-content-shared';

const SETTING_KEYS = [
  'ADMIN_EMAILS',
  'NEXT_PUBLIC_SITE_URL',
  'NEXT_PUBLIC_BASE_URL',
  'CHECKOUT_MODE',
  'MANUAL_PAYMENT_INSTRUCTIONS',
  'NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY',
  'STRIPE_SECRET_KEY',
  'STRIPE_WEBHOOK_SECRET',
  'STRIPE_AUTOMATIC_TAX_ENABLED',
  'EMAIL_DELIVERY_MODE',
  'WELCOME_EMAIL_ENABLED',
  'NEWSLETTER_WELCOME_ENABLED',
  'NEWSLETTER_WELCOME_SERIES_ENABLED',
  'WINBACK_EMAIL_ENABLED',
  'WINBACK_INACTIVE_DAYS',
  'SMTP_HOST',
  'SMTP_PORT',
  'SMTP_USER',
  'SMTP_PASSWORD',
  'SMTP_FROM',
  'CONTACT_EMAIL',
  'ARTIST_EMAIL',
  'SUPPORT_EMAIL',
  'DEVELOPER_EMAIL',
  'NEWSLETTER_DELIVERY_MODE',
  'NEWSLETTER_FOOTER_ADDRESS',
  'MAILCHIMP_API_KEY',
  'MAILCHIMP_LIST_ID',
  'MAILCHIMP_SERVER_PREFIX',
  'NEXT_PUBLIC_GA4_MEASUREMENT_ID',
  'GA_API_SECRET',
  'GOOGLE_ADS_CUSTOMER_ID',
  'FACEBOOK_PIXEL_ID',
  'INSTAGRAM_ACCESS_TOKEN',
  'FACEBOOK_ACCESS_TOKEN',
  'FACEBOOK_PAGE_ID',
  'FACEBOOK_CONVERSION_API_TOKEN',
  'PINTEREST_ACCESS_TOKEN',
  'PINTEREST_BOARD_ID',
  'SOCIAL_PROVIDER',
  'AYRSHARE_API_KEY',
  'SOCIAL_PUBLISH_MODE',
  'MARKETING_EMAIL_UNIT_COST',
  'MARKETING_SOCIAL_POST_COST',
  'CART_ABANDONMENT_ENABLED',
  'CART_RECOVERY_PROMO_CODE',
  'SOCIAL_INSTAGRAM_URL',
  'SOCIAL_FACEBOOK_URL',
  'SOCIAL_X_URL',
  'SOCIAL_PINTEREST_URL',
  'SHIPPING_PROVIDER',
  'EASYPOST_API_KEY',
  'SHIP_FROM_NAME',
  'SHIP_FROM_COMPANY',
  'SHIP_FROM_STREET1',
  'SHIP_FROM_STREET2',
  'SHIP_FROM_CITY',
  'SHIP_FROM_STATE',
  'SHIP_FROM_POSTAL_CODE',
  'SHIP_FROM_COUNTRY',
  'SHIP_FROM_PHONE',
  'SHIPPING_DEFAULT_PACKAGE_WEIGHT_OZ',
  'SHIPPING_DEFAULT_PACKAGE_LENGTH_IN',
  'SHIPPING_DEFAULT_PACKAGE_WIDTH_IN',
  'SHIPPING_DEFAULT_PACKAGE_HEIGHT_IN',
  ...LEGAL_PAGES.map((page) => page.settingKey),
  'COMMISSION_STATUS',
  'COMMISSION_WAITLIST_NOTE',
  'DEFAULT_LICENSE_TYPE',
  'STUDIO_BLACKOUT_START',
  'STUDIO_BLACKOUT_END',
  'CRON_SECRET',
  'CRON_LAST_RUN_AT',
  ...Object.values(SITE_CONTENT_KEYS),
] as const;

const SETTING_KEY_SET = new Set<string>(SETTING_KEYS);
const SITE_CONTENT_SETTING_KEYS = new Set<string>(Object.values(SITE_CONTENT_KEYS));
// Site content JSON is managed exclusively via /api/admin/site-content; CRON_LAST_RUN_AT is system-owned.
const READ_ONLY_SETTING_KEYS = new Set<string>(['CRON_LAST_RUN_AT', ...SITE_CONTENT_SETTING_KEYS]);
const HTML_SETTING_KEYS = new Set<string>(LEGAL_PAGES.map((page) => page.settingKey));

const SettingsPayloadSchema = z.object({
  settings: z.record(z.string(), z.union([z.string(), z.boolean(), z.number(), z.null()])).default({}),
});

function serializeSetting(key: string, value: string | undefined) {
  if (isSecretSettingKey(key)) {
    return { key, value: '', status: maskSecret(value), secret: true };
  }

  if (SITE_CONTENT_SETTING_KEYS.has(key)) {
    return { key, value: '', status: value ? 'configured' : 'not_set', secret: false };
  }

  return { key, value: value || '', status: value ? 'configured' : 'not_set', secret: false };
}

async function resolveSettingValue(key: string): Promise<string | undefined> {
  const configured = await getConfig(key);
  if (configured) return configured;
  if (key === 'NEXT_PUBLIC_SITE_URL') {
    return process.env.NEXTAUTH_URL?.trim() || undefined;
  }
  return undefined;
}

export async function GET() {
  try {
    await requireAdmin();
    const settings = await Promise.all(
      SETTING_KEYS.map(async (key) => serializeSetting(key, await resolveSettingValue(key)))
    );

    return NextResponse.json({ settings });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
    }

    return NextResponse.json({ error: 'Failed to load settings' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    await requireAdmin();
    const payload = SettingsPayloadSchema.parse(await request.json());

    // Normalize incoming settings once so cross-field validations run before any write.
    const normalizedEntries: Array<[string, string]> = [];
    const incomingMap = new Map<string, string>();
    for (const [rawKey, rawValue] of Object.entries(payload.settings)) {
      const key = rawKey.trim().toUpperCase();
      if (!SETTING_KEY_SET.has(key) || READ_ONLY_SETTING_KEYS.has(key)) continue;

      let value = rawValue === null ? '' : String(rawValue).trim();
      if (isSecretSettingKey(key) && !value) continue;
      if (HTML_SETTING_KEYS.has(key) && value) {
        value = sanitizeRichHtml(value);
      }
      normalizedEntries.push([key, value]);
      incomingMap.set(key, value);
    }

    // Prevent mismatched Stripe Live/Test key pairs or malformed key prefixes.
    if (
      incomingMap.has('NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY')
      || incomingMap.has('STRIPE_SECRET_KEY')
    ) {
      const effectivePk = incomingMap.has('NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY')
        ? incomingMap.get('NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY')
        : await getConfig('NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY');
      const effectiveSk = incomingMap.has('STRIPE_SECRET_KEY')
        ? incomingMap.get('STRIPE_SECRET_KEY')
        : await getConfig('STRIPE_SECRET_KEY');
      const pairValidation = validateStripeKeyPair(effectivePk, effectiveSk);
      if (!pairValidation.ok) {
        return NextResponse.json({ error: pairValidation.error }, { status: 400 });
      }
    }

    // Validate ADMIN_EMAILS format and guard against locking out all admins.
    if (incomingMap.has('ADMIN_EMAILS')) {
      const rawAdmins = incomingMap.get('ADMIN_EMAILS') || '';
      const parsedAdmins = parseEmailList(rawAdmins);
      const invalidEmail = parsedAdmins.find((email) => !isValidEmailAddress(email));
      if (invalidEmail) {
        return NextResponse.json(
          { error: `Invalid admin email address: "${invalidEmail}". Use comma-separated valid emails.` },
          { status: 400 },
        );
      }
      const envAdmins = parseEmailList(process.env.ADMIN_EMAILS);
      if (parsedAdmins.length === 0 && envAdmins.length === 0) {
        return NextResponse.json(
          { error: 'Keep at least one valid admin email so Studio access is never locked out.' },
          { status: 400 },
        );
      }
    }

    const updatedKeys = new Set<string>();
    for (const [key, value] of normalizedEntries) {
      await setConfig(key, value, { encrypt: isSecretSettingKey(key) });
      updatedKeys.add(key);
    }

    for (const legalPage of LEGAL_PAGES) {
      if (updatedKeys.has(legalPage.settingKey)) revalidatePath(legalPage.href);
    }
    if (
      updatedKeys.has('CHECKOUT_MODE')
      || updatedKeys.has('MANUAL_PAYMENT_INSTRUCTIONS')
      || updatedKeys.has('STRIPE_AUTOMATIC_TAX_ENABLED')
      || updatedKeys.has('STRIPE_SECRET_KEY')
      || updatedKeys.has('NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY')
    ) {
      revalidatePath('/checkout');
    }
    if (
      updatedKeys.has('COMMISSION_STATUS')
      || updatedKeys.has('COMMISSION_WAITLIST_NOTE')
      || updatedKeys.has('DEFAULT_LICENSE_TYPE')
    ) {
      revalidatePath('/contact');
      revalidatePath('/shop');
    }
    if (
      updatedKeys.has('CONTACT_EMAIL')
      || updatedKeys.has('ARTIST_EMAIL')
      || updatedKeys.has('SUPPORT_EMAIL')
      || updatedKeys.has('SOCIAL_INSTAGRAM_URL')
      || updatedKeys.has('SOCIAL_FACEBOOK_URL')
      || updatedKeys.has('SOCIAL_X_URL')
      || updatedKeys.has('SOCIAL_PINTEREST_URL')
    ) {
      revalidatePath('/', 'layout');
    }

    const settings = await Promise.all(
      SETTING_KEYS.map(async (key) => serializeSetting(key, await resolveSettingValue(key)))
    );

    return NextResponse.json({ settings });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
    }
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: 'Invalid settings payload', details: error.issues }, { status: 400 });
    }

    return NextResponse.json({ error: error instanceof Error ? error.message : 'Failed to update settings' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireAdmin();
    const body = await request.json().catch(() => ({}));
    if (body?.action !== 'send_test_email') {
      return NextResponse.json({ error: 'Unsupported action' }, { status: 400 });
    }

    const to = typeof body?.to === 'string' && body.to.trim()
      ? body.to.trim()
      : (session.user.email || (await getConfig('CONTACT_EMAIL')) || '');
    if (!to) {
      return NextResponse.json({ error: 'Add a contact email or sign in with an email address first.' }, { status: 400 });
    }

    const delivery = await getEmailDeliveryStatus();
    if (delivery.mode !== 'smtp') {
      return NextResponse.json(
        { error: delivery.mode === 'log' ? 'Switch Email delivery to SMTP and save before sending a live test email.' : 'Complete SMTP host, username, and password, then save before testing.' },
        { status: 400 },
      );
    }

    const brand = await getEmailBrand();
    const delivered = await sendTemplateEmail(to, {
      subject: `Test email from ${brand.siteName}`,
      html: brandedEmailHtml(brand, {
        title: 'SMTP email delivery is working',
        intro: `This test email was sent from ${escapeHtml(brand.siteName)} Studio Settings to verify your SMTP configuration.`,
        sections: [],
        closing: 'Order confirmations, collector replies, and newsletters can now be delivered directly from your studio.',
      }),
      text: `SMTP email delivery is working.\n\nThis test email was sent from ${brand.siteName} Studio Settings to verify your SMTP configuration.`,
    });

    if (!delivered) {
      return NextResponse.json({ error: 'SMTP refused the test email. Double-check your host, port, username, password, and From address.' }, { status: 502 });
    }

    return NextResponse.json({ ok: true, to });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
    }
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Failed to send test email' }, { status: 500 });
  }
}