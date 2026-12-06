import Link from 'next/link';
import { Compass } from 'lucide-react';
import { getServerApiBaseUrl } from '@/lib/server-api';
import { SocialIcon, type SocialPlatform } from '@/components/SocialIcons';

type SiteSettings = {
  social_tiktok?: string;
  social_instagram?: string;
  social_xiaohongshu?: string;
  social_youtube?: string;
  social_x?: string;
  footer_title?: string;
  footer_description?: string;
  icp_number?: string;
  public_security_beian?: string;
};

function PoliceBadgeIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" className="shrink-0 fill-current">
      <path d="M12 2.5 4.8 5.3v5.56c0 4.61 2.84 8.7 7.2 10.64 4.36-1.94 7.2-6.03 7.2-10.64V5.3L12 2.5Zm0 2.1 5.1 1.98v4.28c0 3.55-2.05 6.75-5.1 8.39-3.05-1.64-5.1-4.84-5.1-8.39V6.58L12 4.6Zm-.94 3.34v2.42H8.64v1.88h2.42v2.42h1.88v-2.42h2.42v-1.88h-2.42V7.94h-1.88Z" />
    </svg>
  );
}

const quickLinks = [
  { href: '/tours', label: 'Private Tours' },
  { href: '/reviews', label: 'Guest Stories' },
  { href: '/blog', label: 'Guangzhou Journal' },
  { href: '/about', label: 'About Janet' },
  { href: '/contact', label: 'Inquire & Book' },
];

const Footer = async () => {
  const API_BASE_URL = getServerApiBaseUrl();
  let settings: SiteSettings = {};

  try {
    const res = await fetch(`${API_BASE_URL}/config/site_settings`, { cache: 'no-store' });
    if (res.ok) {
      settings = (await res.json()) as SiteSettings;
    }
  } catch {
    // ignore and keep defaults
  }

  const allSocials: Array<{ key: string; label: string; platform: SocialPlatform; href?: string }> = [
    { key: 'social_instagram', label: 'Instagram', platform: 'instagram', href: settings.social_instagram },
    { key: 'social_tiktok', label: 'TikTok', platform: 'tiktok', href: settings.social_tiktok },
    { key: 'social_youtube', label: 'YouTube', platform: 'youtube', href: settings.social_youtube },
    { key: 'social_x', label: 'X', platform: 'x', href: settings.social_x },
    { key: 'social_xiaohongshu', label: 'Xiaohongshu', platform: 'xiaohongshu', href: settings.social_xiaohongshu },
  ];
  const socials = allSocials.filter((item) => item.href);

  const footerTitle = settings.footer_title?.trim() || 'Private tours with clear local guidance.';
  const footerDescription =
    settings.footer_description?.trim() || 'Your personal private tour guide in Guangzhou — hidden lanes, local Cantonese food, and calm, tailored itineraries.';

  return (
    <footer className="relative overflow-hidden border-t border-teal-950 bg-[#0b1b1b] text-slate-100">
      <div
        className="pointer-events-none absolute inset-0 opacity-75"
        style={{
          backgroundImage:
            'radial-gradient(circle at 12% 0%, rgba(13, 148, 136, 0.28), transparent 36%), radial-gradient(circle at 88% 12%, rgba(234, 88, 12, 0.16), transparent 34%)',
        }}
        aria-hidden="true"
      />

      <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 md:py-16 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-5">
            <Link href="/" className="inline-flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0d9488] text-white">
                <Compass size={18} aria-hidden="true" />
              </span>
              <span className="font-display text-2xl font-extrabold text-white">
                Tour<span className="text-[#5eead4]">Janet</span>
              </span>
            </Link>
            <h2 className="font-display mt-5 text-2xl font-bold leading-snug text-white md:text-[1.7rem]">
              {footerTitle}
            </h2>
            <p className="mt-3 max-w-md text-sm leading-7 text-slate-300 md:text-[0.95rem]">
              {footerDescription}
            </p>
          </div>

          <div className="lg:col-span-3">
            <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#5eead4]">
              Explore
            </div>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-300">
              {quickLinks.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="inline-block py-0.5 transition-colors hover:text-white"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-4">
            <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#5eead4]">
              Follow Janet
            </div>
            {socials.length > 0 ? (
              <div className="mt-4 flex flex-wrap gap-2.5">
                {socials.map((item) => (
                  <a
                    key={item.key}
                    href={item.href}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-11 items-center gap-2.5 rounded-full border border-teal-900/80 bg-teal-950/60 px-4 py-2 text-sm font-medium text-slate-100 transition-colors hover:border-[#5eead4]/60 hover:bg-teal-900/60 hover:text-white"
                    aria-label={item.label}
                  >
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-[#5eead4]">
                      <SocialIcon platform={item.platform} className="h-4 w-4" />
                    </span>
                    <span>{item.label}</span>
                  </a>
                ))}
              </div>
            ) : (
              <p className="mt-4 text-sm leading-7 text-slate-400">
                Private walking tours, Cantonese culinary stops, and local tips across Guangzhou.
              </p>
            )}
          </div>
        </div>

        <div className="mt-12 border-t border-teal-950 pt-6">
          <div className="flex flex-col gap-3 text-sm text-slate-400 md:flex-row md:items-center md:justify-between">
            <p>© {new Date().getFullYear()} Tour Janet · Guangzhou. All rights reserved.</p>

            {(settings.icp_number || settings.public_security_beian) && (
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                {settings.icp_number && (
                  <a
                    href="https://beian.miit.gov.cn/"
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-slate-300 transition-colors hover:text-white"
                  >
                    {settings.icp_number}
                  </a>
                )}

                {settings.public_security_beian && (
                  <a
                    href="https://beian.mps.gov.cn/"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 font-medium text-slate-300 transition-colors hover:text-white"
                  >
                    <PoliceBadgeIcon />
                    <span>{settings.public_security_beian}</span>
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
