'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Wordmark } from '@/components/brand/Wordmark';

const TABS = [
  { href: '/dashboard', label: 'Today' },
  { href: '/dashboard/menu', label: 'Menu' },
  { href: '/dashboard/reports', label: 'Reports' },
  { href: '/dashboard/settings', label: 'Settings' },
];

// MESAi shell: wordmark + four text tabs, hairline underline on active (spec §11).
export function DashboardNav() {
  const pathname = usePathname();

  return (
    <header className="border-b border-line">
      <div className="mx-auto flex max-w-4xl items-center justify-between px-6 pt-6">
        <Wordmark variant="mesai" size="sm" />
        <form action="/api/auth/signout" method="post">
          <button
            type="submit"
            className="font-mono text-[10px] uppercase tracking-eyebrow text-bone-mid hover:text-bone"
          >
            Sign out
          </button>
        </form>
      </div>
      <nav className="mx-auto flex max-w-4xl gap-6 px-6">
        {TABS.map((tab) => {
          const active =
            tab.href === '/dashboard'
              ? pathname === '/dashboard'
              : pathname.startsWith(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`-mb-px border-b-2 py-4 font-body text-sm transition-colors ${
                active
                  ? 'border-terracotta text-bone'
                  : 'border-transparent text-bone-mid hover:text-bone'
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
