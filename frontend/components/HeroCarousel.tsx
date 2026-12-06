'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, MapPin } from 'lucide-react';
import { HOME_HERO_IMAGE_OBJECT_POSITION } from '@/lib/hero-image';
import { withPublicOrigin } from '@/lib/url';

interface HeroCarouselProps {
  defaultSettings: {
    title: string;
    subtitle: string;
    image?: string;
  };
}

export default function HeroCarousel({ defaultSettings }: HeroCarouselProps) {
  const heroImage = defaultSettings.image
    ? withPublicOrigin(defaultSettings.image)
    : 'https://images.unsplash.com/photo-1535598745644-bc791f07d6a5?auto=format&fit=crop&w=1800&q=80';

  return (
    <section className="relative w-full overflow-hidden bg-slate-900">
      <div className="relative aspect-[4/5] min-h-[540px] w-full sm:aspect-[5/4] sm:min-h-[600px] md:aspect-[1920/760] md:min-h-[560px]">
        {heroImage && (
          <Image
            src={heroImage}
            alt={defaultSettings.title}
            fill
            unoptimized
            className="object-cover"
            style={{ objectPosition: HOME_HERO_IMAGE_OBJECT_POSITION }}
            priority
          />
        )}

        {/* Balanced coastal-slate scrim for crisp WCAG text legibility */}
        <div
          className="pointer-events-none absolute inset-0 z-10"
          style={{
            backgroundImage:
              'linear-gradient(180deg, rgba(15, 23, 42, 0.38) 0%, rgba(15, 23, 42, 0.3) 42%, rgba(15, 36, 36, 0.72) 100%)',
          }}
          aria-hidden="true"
        />

        <div className="absolute inset-0 z-20 flex items-end justify-center px-4 pb-12 pt-20 sm:px-6 sm:pb-16 md:items-center md:px-8 md:pb-0 md:pt-0">
          <div className="mx-auto max-w-4xl text-center text-white">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/25 bg-slate-950/35 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-[#99f6e4] backdrop-blur-sm">
              <MapPin size={13} aria-hidden="true" />
              <span>Guangzhou · Private Guided Experiences</span>
            </div>

            <h1 className="font-display text-[clamp(2.15rem,5.2vw,3.8rem)] font-extrabold leading-[1.08] text-white drop-shadow-[0_4px_20px_rgba(0,0,0,0.32)]">
              {defaultSettings.title}
            </h1>

            <p className="mx-auto mt-5 max-w-[22rem] text-base leading-7 text-slate-100/95 drop-shadow-[0_2px_10px_rgba(0,0,0,0.32)] sm:max-w-xl sm:text-lg md:mt-6 md:max-w-2xl md:text-xl md:leading-8">
              {defaultSettings.subtitle}
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5 sm:gap-4">
              <Link
                href="/tours"
                className="btn-primary inline-flex min-h-12 items-center gap-2 rounded-full px-7 py-3.5 text-sm sm:px-8 sm:text-base"
              >
                <span>Explore Tours</span>
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
              <Link
                href="/contact"
                className="inline-flex min-h-12 items-center rounded-full border border-white/50 bg-slate-950/30 px-7 py-3.5 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:border-white hover:bg-white hover:text-slate-900 sm:px-8 sm:text-base"
              >
                Plan a Custom Trip
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
