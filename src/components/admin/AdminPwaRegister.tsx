'use client';

import { useEffect, useRef } from 'react';
import { useSession } from 'next-auth/react';
import useSWR from 'swr';

const statsFetcher = async (url: string) => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Request failed with status ${response.status}`);
  return response.json() as Promise<{ totalOrders?: number }>;
};

export default function AdminPwaRegister() {
  const { data: session, status } = useSession();
  const lastOrderCountRef = useRef<number | null>(null);
  const isAdmin = status === 'authenticated' && Boolean(session?.user?.isAdmin);

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
    if (process.env.NODE_ENV !== 'production') {
      void navigator.serviceWorker.getRegistrations().then((registrations) =>
        Promise.all(registrations.map((registration) => registration.unregister())),
      );
      if ('caches' in window) {
        void caches.keys().then((keys) => Promise.all(keys.map((key) => caches.delete(key))));
      }
    }
  }, []);

  useEffect(() => {
    if (!isAdmin || typeof window === 'undefined') {
      return;
    }

    if ('Notification' in window && Notification.permission === 'default') {
      void Notification.requestPermission();
    }
  }, [isAdmin]);

  // Share the exact SWR cache key with AdminDashboard so /api/admin/stats is never duplicated on mount.
  const { data: stats } = useSWR<{ totalOrders?: number }>(
    isAdmin ? '/api/admin/stats' : null,
    statsFetcher,
    {
      refreshInterval: 60_000,
      dedupingInterval: 30_000,
      revalidateOnFocus: false,
    },
  );

  useEffect(() => {
    if (!isAdmin || !stats || typeof stats.totalOrders !== 'number') return;
    const orderCount = stats.totalOrders;
    if (lastOrderCountRef.current !== null && orderCount > lastOrderCountRef.current) {
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        new Notification('New order received', {
          body: 'Open Orders in your studio dashboard to review it.',
          tag: 'artist-site-order',
        });
      }
    }
    lastOrderCountRef.current = orderCount;
  }, [isAdmin, stats]);

  return null;
}
