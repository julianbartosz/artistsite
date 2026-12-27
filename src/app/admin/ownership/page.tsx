import { redirect } from 'next/navigation';

export default function AdminOwnershipRedirectPage() {
  redirect('/admin?tab=settings&view=ownership');
}
