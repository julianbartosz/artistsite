import type { Metadata } from 'next';
import LegalPageLayout from '@/components/LegalPageLayout';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Terms of Service',
  alternates: { canonical: '/terms' },
  robots: {
    index: true,
    follow: true,
  },
};

export default function TermsPage() {
  return <LegalPageLayout pageKey="terms" />;
}
