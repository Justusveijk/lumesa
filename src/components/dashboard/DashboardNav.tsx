'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const TABS = [
  { href: '/dashboard', label: 'Today' },
  { href: '/dashboard/menu', label: 'Menu' },
  { href: '/dashboard/reports', label: 'Reports' },
  { href: '/dashboard/settings', label: 'Settings' },
];

// MESAi shell topbar + tabs, matching mesai-dashboard-v1-mock.html.
export function DashboardNav({
  restaurantName,
  pilotLabel,
  initials,
}: {
  restaurantName: string;
  pilotLabel: string;
  initials: string;
}) {
  const pathname = usePathname();

  return (
    <>
      <div className="dash-topbar">
        <Link href="/dashboard" className="dash-brand" aria-label="MESAi home">
          MESA<span className="i">i</span>
        </Link>
        <div className="dash-top-right">
          <span>{restaurantName}</span>
          <span className="font-mono" style={{ fontSize: 12 }}>
            {pilotLabel}
          </span>
          <Link href="/dashboard/settings" className="dash-avatar" aria-label="Account and settings">
            {initials}
          </Link>
        </div>
      </div>
      <div className="dash-tabs">
        {TABS.map((tab) => {
          const active =
            tab.href === '/dashboard'
              ? pathname === '/dashboard'
              : pathname.startsWith(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={`dash-tab${active ? ' active' : ''}`}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>
    </>
  );
}
