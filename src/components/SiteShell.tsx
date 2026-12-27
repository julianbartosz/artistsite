'use client';

import { Children, useEffect } from 'react';
import { usePathname } from 'next/navigation';

type SiteShellProps = {
  topBanner?: React.ReactNode;
  header: React.ReactNode;
  footer: React.ReactNode;
  adminTools: React.ReactNode;
  children: React.ReactNode;
  previewOffsetClass?: string;
};

async function clearPublicServiceWorkers() {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  const registrations = await navigator.serviceWorker.getRegistrations();
  await Promise.all(registrations.map((registration) => registration.unregister()));
  if ('caches' in window) {
    const keys = await caches.keys();
    await Promise.all(keys.map((key) => caches.delete(key)));
  }
}

export default function SiteShell({ topBanner, header, footer, adminTools, children, previewOffsetClass = '' }: SiteShellProps) {
  const pathname = usePathname() || '';
  const isAdminRoute = pathname.startsWith('/admin');

  useEffect(() => {
    if (isAdminRoute) return;
    void clearPublicServiceWorkers();
  }, [isAdminRoute]);

  // Next may pass opaque/array children from the app router; toArray assigns stable keys.
  const page = Children.toArray(children);
  // Preview banners are public-only; do not reserve top padding inside Studio.
  const shellOffsetClass = isAdminRoute ? '' : previewOffsetClass;

  if (isAdminRoute) {
    return (
      <div data-studio-shell="true" className={`min-h-screen ${shellOffsetClass}`}>
        <div key="admin-tools" className="contents">
          {adminTools}
        </div>
        <main key="admin-main">{page}</main>
      </div>
    );
  }

  return (
    <div data-public-shell="true" className={`min-h-screen flex flex-col bg-surface text-ink ${shellOffsetClass}`}>
      {topBanner ? (
        <div key="site-banner" className="contents">
          {topBanner}
        </div>
      ) : null}
      <div key="site-header" className="contents">
        {header}
      </div>
      <main key="site-main" className="flex-1">{page}</main>
      <div key="site-footer" className="contents">
        {footer}
      </div>
    </div>
  );
}
