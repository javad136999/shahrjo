'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

/** Storefront routes render their own shop header and must not show city navigation. */
export function isStorefrontRoute(pathname: string) {
  return pathname === '/' || pathname === '/cart' || pathname === '/checkout' ||
    pathname.startsWith('/products/') || pathname.startsWith('/order/') ||
    pathname.startsWith('/orders/') || pathname.startsWith('/payment/') || pathname === '/login';
}

/**
 * Routes that run as full-screen rooms: no public site header, no footer and
 * no bottom navigation — the room brings its own top bar and composer.
 */
const FULLSCREEN_ROUTES = ['/wall'];

/**
 * Chrome gate for the root layout. The city wall is a chat room (Telegram
 * style), so the site frame steps aside there; `body.wall-screen` also frees
 * the page padding and scroll height those bars were occupying. Storefront
 * pages can hide only the legacy header while keeping the shared footer.
 */
export function SiteChrome({ children, hideOnStorefront = false }: { children: React.ReactNode; hideOnStorefront?: boolean }) {
  const pathname = usePathname();
  const fullscreen = FULLSCREEN_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`));
  const storefront = isStorefrontRoute(pathname);

  useEffect(() => {
    document.body.classList.toggle('wall-screen', fullscreen);
    return () => document.body.classList.remove('wall-screen');
  }, [fullscreen]);

  if (fullscreen || (hideOnStorefront && storefront)) return null;
  return <>{children}</>;
}
