import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Compass, HeartHandshake, MapPin, Route } from 'lucide-react';
import { fetchTours, fetchConfig, fetchReviews, fetchSocialFeed } from '@/lib/api';
import HeroCarousel from '@/components/HeroCarousel';
import Reveal from '@/components/Reveal';
import ReviewCards from '@/components/ReviewCards';
import SocialShowcase from '@/components/SocialShowcase';
import { withPublicOrigin } from '@/lib/url';
import type { Review } from '@/lib/reviews';
import type { SocialFeed } from '@/lib/social';

interface WhyChooseMeCard {
  title: string;
  description: string;
}

interface Tour {
  id: number;
  title: string;
  description: string;
  cover_image?: string;
  price: number;
  duration?: string;
  location?: string;
  booking_tag?: string;
  currency_symbol?: string;
  price_suffix?: string;
}

const defaultWhyChooseMeCards: WhyChooseMeCard[] = [
  {
    title: 'Local Insider, Deeper Access',
    description: 'I grew up here and stay current with the city’s hidden lanes, best viewpoints, and real local food spots.',
  },
  {
    title: 'Smart, Flexible Itineraries',
    description: 'Routes are built around your pace and interests, with real-time adjustments to weather, crowds, and energy.',
  },
  {
    title: 'Service That Feels Personal',
    description: 'Clear communication, thoughtful details, and a calm, friendly pace so you feel cared for at every step.',
  },
];

function normalizeWhyChooseMeCards(value: unknown): WhyChooseMeCard[] {
  const rawCards = Array.isArray(value) ? value : [];
  const cards = rawCards.slice(0, 3).map((item, index) => {
    const fallback = defaultWhyChooseMeCards[index];
    return {
      title: typeof item?.title === 'string' ? item.title : fallback.title,
      description: typeof item?.description === 'string' ? item.description : fallback.description,
    };
  });

  while (cards.length < 3) {
    cards.push(defaultWhyChooseMeCards[cards.length]);
  }

  return cards;
}

function normalizeSocialFeed(value: Partial<SocialFeed> | null | undefined): SocialFeed {
  return {
    instagram: Array.isArray(value?.instagram) ? value.instagram : [],
    tiktok: Array.isArray(value?.tiktok) ? value.tiktok : [],
  };
}

export default async function Home() {
  let tours: Tour[] = [];
  let reviews: Review[] = [];
  let socialFeed: SocialFeed = { instagram: [], tiktok: [] };
  let settings = {
    home_hero_title: 'Private Tour Guide in Guangzhou',
    home_hero_subtitle: 'Explore historic Cantonese alleys, Pearl River views, and authentic local food at your own pace.',
    home_static_image: '',
    home_featured_review_ids: [] as number[],
    why_choose_me_cards: defaultWhyChooseMeCards,
  };

  try {
    const [toursData, settingsRes, reviewsData, socialFeedData] = await Promise.all([
      fetchTours(),
      fetchConfig('site_settings').catch(() => null),
      fetchReviews().catch(() => []),
      fetchSocialFeed().catch(() => ({ instagram: [], tiktok: [] })),
    ]);
    tours = toursData.slice(0, 3);
    reviews = reviewsData;
    socialFeed = normalizeSocialFeed(socialFeedData);
    if (settingsRes) {
      settings = {
        ...settings,
        ...settingsRes,
        why_choose_me_cards: normalizeWhyChooseMeCards(settingsRes?.why_choose_me_cards),
      };
    }
  } catch (error) {
    console.error('Failed to fetch data:', error);
  }

  const whyChooseMeCards = normalizeWhyChooseMeCards(settings.why_choose_me_cards);

  const selectedReviewIds = Array.isArray(settings.home_featured_review_ids)
    ? Array.from(
        new Set(
          settings.home_featured_review_ids
            .map((value) => Number(value))
            .filter((value) => Number.isInteger(value) && value > 0)
        )
      )
    : [];

  const activeReviews = reviews.filter((review) => review.is_active !== false);

  const selectedReviews = selectedReviewIds
    .map((id) => activeReviews.find((review) => review.id === id))
    .filter((review): review is Review => Boolean(review));

  const homeReviews = [
    ...selectedReviews,
    ...activeReviews.filter((review) => !selectedReviewIds.includes(review.id)),
  ].slice(0, 4);

  const sectionShellClass = 'mx-auto max-w-7xl px-4 sm:px-6 lg:px-8';

  const pillarIcons = [
    {
      delay: 60,
      badgeClassName: 'bg-[#f0fdfa] text-[#0d9488] ring-1 ring-[#99f6e4]',
      icon: <Compass size={26} aria-hidden="true" />,
    },
    {
      delay: 140,
      badgeClassName: 'bg-[#fff7ed] text-[#ea580c] ring-1 ring-[#fed7aa]',
      icon: <Route size={26} aria-hidden="true" />,
    },
    {
      delay: 220,
      badgeClassName: 'bg-[#eff6ff] text-[#0284c7] ring-1 ring-[#bae6fd]',
      icon: <HeartHandshake size={26} aria-hidden="true" />,
    },
  ];

  return (
    <div className="flex flex-col items-center">
      {/* Hero Section */}
      <HeroCarousel
        defaultSettings={{
          title: settings.home_hero_title,
          subtitle: settings.home_hero_subtitle,
          image: settings.home_static_image,
        }}
      />

      {/* Featured Tours */}
      <section className="w-full bg-white">
        <div className={`${sectionShellClass} py-16 md:py-24`}>
          <Reveal as="div" className="mx-auto mb-12 max-w-2xl text-center md:mb-14">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#0d9488]">
              Curated Experiences
            </p>
            <h2 className="font-display mt-3 text-3xl font-extrabold text-slate-900 md:text-4xl lg:text-[2.65rem]">
              Featured Tours
            </h2>
            <p className="mt-3 text-base leading-7 text-slate-600 md:text-lg">
              Thoughtfully paced private routes with local Cantonese insight and warm personal care.
            </p>
          </Reveal>

          <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
            {tours.length > 0 ? (
              tours.map((tour, index) => {
                const coverSrc = tour.cover_image
                  ? withPublicOrigin(tour.cover_image)
                  : 'https://images.unsplash.com/photo-1535598745644-bc791f07d6a5?auto=format&fit=crop&w=1200&q=80';
                return (
                  <Reveal
                    key={tour.id}
                    as="article"
                    className="elevated-card group flex flex-col overflow-hidden"
                    delay={index * 100}
                  >
                    <Link href={`/tours/${tour.id}`} className="relative block aspect-[16/10] w-full overflow-hidden bg-slate-100">
                      <Image
                        src={coverSrc}
                        alt={tour.title}
                        fill
                        unoptimized
                        className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                      />
                      {tour.booking_tag?.trim() && (
                        <span className="absolute left-4 top-4 rounded-full border border-white/80 bg-white/95 px-3 py-1 text-xs font-semibold text-[#0f766e] shadow-sm backdrop-blur-sm">
                          {tour.booking_tag.trim()}
                        </span>
                      )}
                    </Link>

                    <div className="flex flex-1 flex-col p-6">
                      {(tour.duration || tour.location) && (
                        <div className="mb-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-slate-500">
                          {tour.location && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin size={13} className="text-[#0d9488]" aria-hidden="true" />
                              {tour.location}
                            </span>
                          )}
                          {tour.duration && <span>· {tour.duration}</span>}
                        </div>
                      )}

                      <h3 className="font-display text-[1.22rem] font-bold leading-snug text-slate-900 transition-colors group-hover:text-[#0d9488]">
                        <Link href={`/tours/${tour.id}`}>{tour.title}</Link>
                      </h3>

                      <p className="mt-2.5 mb-6 line-clamp-2 text-sm leading-6 text-slate-600">
                        {tour.description}
                      </p>

                      <div className="mt-auto flex items-center justify-between border-t border-[#e2eceb] pt-4">
                        <div className="text-slate-900">
                          <span className="text-lg font-extrabold text-[#0f766e]">
                            {tour.currency_symbol?.trim() || ''}{tour.price}
                          </span>
                          {tour.price_suffix?.trim() && (
                            <span className="ml-1 text-xs font-medium text-slate-500">
                              {tour.price_suffix.trim()}
                            </span>
                          )}
                        </div>
                        <Link
                          href={`/tours/${tour.id}`}
                          className="btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm"
                        >
                          <span>Explore Tour</span>
                          <ArrowRight size={14} aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  </Reveal>
                );
              })
            ) : (
              <div className="col-span-3 rounded-2xl border border-[#e2eceb] bg-white py-12 text-center text-slate-500">
                No tours available at the moment.
              </div>
            )}
          </div>

          <Reveal as="div" className="mt-12 flex justify-center" delay={120}>
            <Link href="/tours" className="btn-primary inline-flex items-center gap-2 px-7 py-3.5 text-sm sm:text-base">
              <span>View All Tours</span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* Why Choose Me */}
      <section className="w-full border-y border-[#e2eceb] bg-[#f2f8f7]">
        <div className={`${sectionShellClass} py-16 md:py-24`}>
          <Reveal as="div" className="mx-auto mb-12 max-w-2xl text-center md:mb-14">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#0d9488]">
              The Private Guide Difference
            </p>
            <h2 className="font-display mt-3 text-3xl font-extrabold text-slate-900 md:text-4xl lg:text-[2.65rem]">
              Why Travel With Janet
            </h2>
            <p className="mt-3 text-base leading-7 text-slate-600 md:text-lg">
              From planning to on-the-ground support, every detail is shaped around your pace and curiosity.
            </p>
          </Reveal>

          <div className="grid grid-cols-1 gap-7 md:grid-cols-3">
            {whyChooseMeCards.map((card, index) => {
              const pillar = pillarIcons[index] ?? pillarIcons[0];
              return (
                <Reveal
                  key={`${card.title}-${index}`}
                  as="article"
                  className="elevated-card flex flex-col gap-5 p-7 md:p-8"
                  delay={pillar.delay}
                >
                  <div className={`flex h-14 w-14 items-center justify-center rounded-2xl ${pillar.badgeClassName}`}>
                    {pillar.icon}
                  </div>
                  <div>
                    <h3 className="font-display text-xl font-bold text-slate-900">{card.title}</h3>
                    <p className="mt-3 text-sm leading-7 text-slate-600 md:text-[0.95rem]">{card.description}</p>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* Guest Reviews */}
      <section className="w-full bg-white">
        <div className={`${sectionShellClass} py-16 md:py-24`}>
          <Reveal as="div" className="mx-auto mb-12 max-w-2xl text-center md:mb-14">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#0d9488]">
              Traveler Stories
            </p>
            <h2 className="font-display mt-3 text-3xl font-extrabold text-slate-900 md:text-4xl lg:text-[2.65rem]">
              Guest Reviews
            </h2>
            <p className="mt-3 text-base leading-7 text-slate-600 md:text-lg">
              Real notes from travelers who explored Guangzhou with local stories, authentic food, and zero rush.
            </p>
          </Reveal>

          <ReviewCards items={homeReviews} columns="grid-cols-1 md:grid-cols-2 xl:grid-cols-4" />

          {homeReviews.length > 0 && (
            <Reveal as="div" className="mt-12 flex justify-center" delay={120}>
              <Link href="/reviews" className="btn-secondary inline-flex items-center gap-2 px-7 py-3.5 text-sm sm:text-base">
                <span>Read All Reviews</span>
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </Reveal>
          )}
        </div>
      </section>

      {/* Social Feed */}
      <section className="w-full border-t border-[#e2eceb] bg-[#f2f8f7]">
        <div className={`${sectionShellClass} py-16 md:py-24`}>
          <Reveal as="div" className="mx-auto mb-10 max-w-2xl text-center md:mb-12">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#0d9488]">
              Daily Snapshots
            </p>
            <h2 className="font-display mt-3 text-3xl font-extrabold text-slate-900 md:text-4xl">
              On the Streets of Guangzhou
            </h2>
            <p className="mt-3 text-base leading-7 text-slate-600">
              Recent moments from private walks, tea houses, and evening skyline strolls.
            </p>
          </Reveal>

          <Reveal as="div" delay={80}>
            <SocialShowcase
              instagramItems={socialFeed.instagram}
              tiktokItems={socialFeed.tiktok}
            />
          </Reveal>
        </div>
      </section>

      {/* Closing Concierge CTA */}
      <section className="w-full bg-white py-16 md:py-20">
        <div className={sectionShellClass}>
          <Reveal
            as="div"
            className="relative overflow-hidden rounded-[2rem] border border-teal-950 bg-[#0f2424] px-6 py-12 text-center text-white shadow-[0_30px_70px_-40px_rgba(15,36,36,0.75)] sm:px-10 md:py-16"
          >
            <div
              className="pointer-events-none absolute inset-0 opacity-85"
              style={{
                backgroundImage:
                  'radial-gradient(circle at 16% 18%, rgba(13, 148, 136, 0.36), transparent 44%), radial-gradient(circle at 86% 84%, rgba(234, 88, 12, 0.24), transparent 42%)',
              }}
              aria-hidden="true"
            />
            <div className="relative mx-auto max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#5eead4]">
                Tailored Private Guiding
              </p>
              <h2 className="font-display mt-4 text-3xl font-extrabold leading-tight text-white md:text-4xl lg:text-[2.6rem]">
                Ready to Experience Guangzhou at Your Own Pace?
              </h2>
              <p className="mt-4 text-base leading-7 text-slate-300 md:text-lg">
                Share your dates, group size, and favorite interests—whether dim sum lanes, heritage architecture, or Canton Fair logistics—and I&apos;ll craft a personalized itinerary.
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
                <Link
                  href="/contact"
                  className="btn-primary inline-flex min-h-12 items-center gap-2 rounded-full px-8 py-3.5 text-sm sm:text-base"
                >
                  <span>Start Planning Your Tour</span>
                  <ArrowRight size={17} aria-hidden="true" />
                </Link>
                <Link
                  href="/tours"
                  className="inline-flex min-h-12 items-center rounded-full border border-teal-700/80 px-7 py-3.5 text-sm font-semibold text-slate-100 transition-colors hover:border-white hover:bg-white/10 sm:text-base"
                >
                  Browse All Tours
                </Link>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </div>
  );
}
