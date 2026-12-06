'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowUpRight, Compass, Menu, X } from 'lucide-react';

const navItems = [
  { href: '/tours', label: 'Tours' },
  { href: '/reviews', label: 'Reviews' },
  { href: '/blog', label: 'Blog' },
  { href: '/about', label: 'About' },
  { href: '/contact', label: 'Contact' },
];

export default function Navbar() {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isActivePath = (href: string) => {
    if (!pathname) return false;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <header className="glass-nav sticky top-0 z-40">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex h-16 items-center justify-between gap-4 md:h-[74px]">
          <Link
            href="/"
            className="group flex items-center gap-3 rounded-full pr-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]/40"
            onClick={() => setMobileMenuOpen(false)}
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0d9488] text-white shadow-[0_10px_20px_-10px_rgba(13,148,136,0.7)] transition-transform duration-200 group-hover:scale-105">
              <Compass size={19} aria-hidden="true" />
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-display text-[1.3rem] font-extrabold text-slate-900">
                Tour<span className="text-[#0d9488]">Janet</span>
              </span>
              <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                Guangzhou Private Guide
              </span>
            </span>
          </Link>

          <nav aria-label="Primary navigation" className="hidden items-center gap-1 md:flex">
            {navItems.map((item) => {
              const active = isActivePath(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors duration-200 ${
                    active
                      ? 'bg-[#f0fdfa] text-[#0f766e]'
                      : 'text-slate-600 hover:bg-[#f2f8f7] hover:text-slate-950'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="hidden items-center md:flex">
            <Link
              href="/contact"
              className="btn-primary inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-sm"
            >
              <span>Plan a Tour</span>
              <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#d6e4e2] bg-white text-slate-800 transition-colors hover:border-[#0d9488] hover:text-[#0d9488] md:hidden"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-primary-nav"
          >
            {mobileMenuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <nav
            id="mobile-primary-nav"
            aria-label="Mobile navigation"
            className="border-t border-[#e2eceb] py-4 md:hidden"
          >
            <div className="flex flex-col gap-1">
              {navItems.map((item) => {
                const active = isActivePath(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex min-h-11 items-center justify-between rounded-xl px-4 py-2.5 text-base font-semibold transition-colors ${
                      active
                        ? 'bg-[#f0fdfa] text-[#0f766e]'
                        : 'text-slate-800 hover:bg-[#f2f8f7]'
                    }`}
                  >
                    <span>{item.label}</span>
                    {active && <span className="h-2 w-2 rounded-full bg-[#0d9488]" aria-hidden="true" />}
                  </Link>
                );
              })}
              <Link
                href="/contact"
                onClick={() => setMobileMenuOpen(false)}
                className="btn-primary mt-3 inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 py-3 text-sm"
              >
                <span>Plan a Private Tour</span>
                <ArrowUpRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </nav>
        )}
      </div>
    </header>
  );
}
