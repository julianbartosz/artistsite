import type { Metadata } from 'next';
import LegalPageLayout from '@/components/LegalPageLayout';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  alternates: { canonical: '/privacy' },
  robots: {
    index: true,
    follow: true,
  },
};

export default function PrivacyPage() {
  return <LegalPageLayout pageKey="privacy" />;
}
