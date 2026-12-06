import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, MapPin } from 'lucide-react';
import { getServerApiBaseUrl } from '@/lib/server-api';
import { withPublicOrigin } from '@/lib/url';

type AboutPayload = {
  name?: string;
  bio?: string;
  image?: string;
};

export default async function About() {
  const API_BASE_URL = getServerApiBaseUrl();
  let about: AboutPayload = {
    name: 'Janet',
    bio: 'A local private tour guide in Guangzhou dedicated to authentic Cantonese food, historic alleys, and calm, tailored journeys.',
    image: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=900&q=80',
  };

  try {
    const res = await fetch(`${API_BASE_URL}/about`, { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as AboutPayload;
      about = { ...about, ...data };
    }
  } catch {
    // keep defaults
  }

  const imageSrc = about.image
    ? withPublicOrigin(about.image)
    : 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=900&q=80';

  const bioParagraphs = (about.bio || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  return (
    <div className="min-h-[calc(100vh-74px)] bg-[#f2f8f7]/60 py-12 md:py-16">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <header className="fade-up mb-10 max-w-2xl md:mb-12">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#0d9488]">
            Meet Your Local Guide
          </p>
          <h1 className="font-display mt-3 text-4xl font-extrabold text-slate-900 md:text-5xl">
            About {about.name || 'Janet'}
          </h1>
          <p className="mt-3 text-base leading-7 text-slate-600 md:text-lg">
            Local perspective, unhurried hospitality, and custom-designed private experiences in Guangzhou.
          </p>
        </header>

        <div className="grid grid-cols-1 items-start gap-8 md:grid-cols-12 md:gap-10">
          <div className="md:col-span-5">
            <div className="elevated-card overflow-hidden p-2.5">
              <div className="relative aspect-[4/5] overflow-hidden rounded-xl bg-slate-100">
                <Image
                  src={imageSrc}
                  alt={about.name ? `${about.name} portrait` : 'Tour guide portrait'}
                  fill
                  className="object-cover"
                  unoptimized
                />
              </div>
              <div className="flex items-center justify-between px-2 pt-3 pb-1 text-sm">
                <span className="font-display font-bold text-slate-900">{about.name || 'Janet'}</span>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0d9488]">
                  <MapPin size={13} aria-hidden="true" />
                  Guangzhou, China
                </span>
              </div>
            </div>
          </div>

          <div className="elevated-card fade-up p-7 md:col-span-7 md:p-9">
            <div className="space-y-5 text-[0.98rem] leading-8 text-slate-700">
              {bioParagraphs.length > 0 ? (
                bioParagraphs.map((line, index) => (
                  <p key={`${line}-${index}`}>{line}</p>
                ))
              ) : (
                <p>
                  Hi, I&apos;m <strong>{about.name || 'Janet'}</strong>, your personal private tour guide in Guangzhou.
                  I specialize in crafting calm, personalized walks through old Xiguan neighborhoods, local dim sum tables,
                  and Pearl River sights so you experience the real pulse of the city.
                </p>
              )}
            </div>

            <div className="mt-8 flex flex-wrap gap-3 border-t border-[#e2eceb] pt-6">
              <Link href="/tours" className="btn-primary inline-flex items-center gap-2 px-6 py-3 text-sm">
                <span>Explore Private Tours</span>
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
              <Link href="/contact" className="btn-secondary inline-flex items-center px-6 py-3 text-sm">
                Send an Inquiry
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
