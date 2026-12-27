import type { Metadata } from 'next';
import LegalPageLayout from '@/components/LegalPageLayout';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Shipping, Returns & Refunds',
  description: 'Studio shipping, packaging, local pickup, returns, exchanges, and refund policies.',
  alternates: { canonical: '/shipping-returns' },
  robots: {
    index: true,
    follow: true,
  },
};

export default function ShippingReturnsPage() {
  return <LegalPageLayout pageKey="shippingReturns" />;
}
