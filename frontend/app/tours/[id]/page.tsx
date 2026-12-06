import { fetchTour } from '@/lib/api';
import { notFound } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Clock, MapPin } from 'lucide-react';
import ContentRenderer from '@/components/ContentRenderer';
import TourRouteTimeline from '@/components/TourRouteTimeline';
import TourAvailabilityButton from '@/components/TourAvailabilityButton';
import { splitPolicyLines } from '@/lib/tour-settings';
import { withPublicOrigin } from '@/lib/url';

interface TourRoutePoint {
  title: string;
  content: string;
  image: string;
}

function renderInfoPanel(highlights: string[], places: string[], cancellationPolicy: string) {
  const policyLines = splitPolicyLines(cancellationPolicy);
  const sections = [
    { title: 'Highlights', items: highlights },
    { title: 'Places to Visit', items: places },
    { title: 'Cancellation Policy', items: policyLines },
  ].filter((section) => section.items.length > 0);

  if (sections.length === 0) {
    return null;
  }

  return (
    <section className="fade-up rounded-[1.5rem] border border-[#e2eceb] bg-white px-5 py-6 shadow-[0_18px_46px_-34px_rgba(15,23,42,0.18)] md:px-8 md:py-7">
      <div className="grid gap-6 lg:grid-cols-3">
        {sections.map((section, sectionIndex) => (
          <div
            key={section.title}
            className={`min-w-0 ${
              sectionIndex < sections.length - 1 ? 'border-b border-[#e2eceb] pb-5 lg:border-b-0 lg:border-r lg:pb-0 lg:pr-6' : ''
            }`}
          >
            <div
              className={`mb-3 text-xs font-bold uppercase tracking-[0.18em] md:text-[13px] ${
                section.title === 'Cancellation Policy'
                  ? 'text-[#dc2626]'
                  : section.title === 'Highlights'
                    ? 'text-[#ea580c]'
                    : 'text-[#0d9488]'
              }`}
            >
              {section.title}
            </div>
            <ul className="space-y-2">
              {section.items.map((item, index) => (
                <li key={`${section.title}-${index}`} className="text-sm leading-6 text-slate-700 md:text-[15px] md:leading-6">
                  {item}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

function renderBookingCard() {
  return (
    <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
      <div className="fade-up relative overflow-hidden rounded-[2rem] border border-teal-950 bg-[#0f2424] px-6 py-10 text-center text-white shadow-[0_28px_60px_-38px_rgba(15,36,36,0.75)] md:px-10 md:py-12">
        <div
          className="pointer-events-none absolute inset-0 opacity-85"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 20%, rgba(13, 148, 136, 0.36), transparent 44%), radial-gradient(circle at 80% 80%, rgba(234, 88, 12, 0.24), transparent 42%)',
          }}
          aria-hidden="true"
        />
        <div className="relative flex flex-col items-center gap-5">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#5eead4]">
            Private Booking
          </p>
          <p className="font-display max-w-xl text-2xl font-bold leading-snug text-white md:text-3xl">
            Interested in this route? Contact me to reserve your preferred date.
          </p>
          <Link
            href="/contact"
            className="btn-primary inline-flex min-h-12 items-center gap-2 rounded-full px-9 py-3.5 text-sm font-bold uppercase tracking-[0.1em] md:text-base"
          >
            <span>Book Now</span>
            <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}

export default async function TourDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let tour;
  try {
    tour = await fetchTour(String(id));
  } catch (error) {
    console.error('Failed to fetch tour:', error);
    return notFound();
  }

  const routePoints = Array.isArray(tour.route_points)
    ? tour.route_points.filter((point: TourRoutePoint) => point && (point.title || point.content || point.image))
    : [];
  const highlights = Array.isArray(tour.highlights) ? tour.highlights.filter(Boolean) : [];
  const places = Array.isArray(tour.places) ? tour.places.filter(Boolean) : [];
  const bookingTag = typeof tour.booking_tag === 'string' ? tour.booking_tag.trim() : '';
  const bookingNote = typeof tour.booking_note === 'string' ? tour.booking_note.trim() : '';
  const currencySymbol = typeof tour.currency_symbol === 'string' ? tour.currency_symbol.trim() : '';
  const priceSuffix = typeof tour.price_suffix === 'string' ? tour.price_suffix.trim() : '';
  const minimumNotice = typeof tour.minimum_notice === 'string' ? tour.minimum_notice.trim() : '';
  const cancellationPolicy = typeof tour.cancellation_policy === 'string' ? tour.cancellation_policy.trim() : '';
  const infoPanel = renderInfoPanel(highlights, places, cancellationPolicy);

  return (
    <div className="min-h-[calc(100vh-74px)] bg-[#f2f8f7]/60">
      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 md:pt-8 lg:px-8">
        <div className="reveal-down relative overflow-hidden rounded-[1.75rem] border border-[#e2eceb] bg-slate-200 shadow-[0_26px_70px_-46px_rgba(15,23,42,0.38)]">
          <div className="relative aspect-[16/10] min-h-[260px] sm:aspect-[16/9] md:aspect-[2/1] md:min-h-[440px]">
            {tour.cover_image ? (
              <Image
                src={withPublicOrigin(tour.cover_image || '')}
                alt={tour.title}
                fill
                unoptimized
                className="object-cover object-center"
                priority
              />
            ) : (
              <div className="flex h-full items-center justify-center text-slate-400">No Image</div>
            )}
            <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(15,23,42,0.06)_0%,rgba(15,36,36,0.32)_100%)]" />
          </div>
        </div>
      </div>

      <div className="mx-auto -mt-14 max-w-6xl px-4 sm:-mt-24 sm:px-6 md:-mt-32 lg:px-8">
        <section className="scale-in relative z-10 rounded-[1.75rem] border border-[#e2eceb] bg-white/96 px-5 py-7 shadow-[0_26px_70px_-44px_rgba(15,23,42,0.32)] backdrop-blur md:px-8 md:py-9">
          <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end lg:gap-10">
            <div className="max-w-2xl">
              {bookingTag && (
                <span className="mb-3 inline-flex rounded-full border border-[#99f6e4] bg-[#f0fdfa] px-3.5 py-1 text-xs font-semibold text-[#0f766e]">
                  {bookingTag}
                </span>
              )}
              <h1 className="font-display text-[clamp(1.6rem,1.15rem+1.55vw,2.7rem)] font-extrabold leading-[1.12] text-slate-950">
                {tour.title}
              </h1>
              {tour.description && (
                <p className="mt-4 max-w-3xl text-[0.95rem] leading-7 text-slate-600 md:text-base md:leading-7">
                  {tour.description}
                </p>
              )}
            </div>

            <div className="flex flex-col items-start border-t border-[#e2eceb] pt-5 lg:min-w-[330px] lg:items-end lg:border-t-0 lg:pt-0">
              <div className="text-[2.2rem] font-extrabold leading-none text-slate-950 md:text-[2.85rem]">
                <span className="text-[#0f766e]">{currencySymbol}{tour.price}</span>
                {priceSuffix && (
                  <span className="ml-2 text-sm font-semibold text-slate-500 md:text-base">{priceSuffix}</span>
                )}
              </div>
              {bookingNote && <div className="mt-2.5 text-sm text-slate-600 md:text-[0.95rem]">{bookingNote}</div>}
              {minimumNotice && (
                <div className="mt-2 text-sm font-semibold text-[#dc2626] lg:whitespace-nowrap">{minimumNotice}</div>
              )}

              <div className="mt-5 flex flex-wrap items-center gap-3 lg:justify-end">
                <TourAvailabilityButton availability={tour.availability} />
                <Link
                  href="/contact"
                  className="btn-primary inline-flex min-h-11 items-center gap-1.5 rounded-full px-6 py-2.5 text-sm"
                >
                  <span>Book Tour</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>

          <div className="mt-7 flex flex-wrap gap-3 border-t border-[#e2eceb] pt-5 text-slate-700">
            {tour.duration && (
              <span className="inline-flex items-center gap-2 rounded-full border border-[#e2eceb] bg-[#f2f8f7] px-4 py-2 text-sm font-medium">
                <Clock size={15} className="text-[#ea580c]" aria-hidden="true" />
                Duration: {tour.duration}
              </span>
            )}
            {tour.location && (
              <span className="inline-flex items-center gap-2 rounded-full border border-[#e2eceb] bg-[#f2f8f7] px-4 py-2 text-sm font-medium">
                <MapPin size={15} className="text-[#0d9488]" aria-hidden="true" />
                Location: {tour.location}
              </span>
            )}
          </div>
        </section>
      </div>

      {infoPanel ? (
        <div className="pt-6 md:pt-7">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">{infoPanel}</div>
        </div>
      ) : null}

      <div className="pt-6 md:pt-8">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          {routePoints.length > 0 ? (
            <TourRouteTimeline routePoints={routePoints} />
          ) : (
            <ContentRenderer content={tour.content || ''} toc={false} variant="tour" />
          )}
        </div>
      </div>

      <div className="pb-16 pt-10 md:pb-20 md:pt-12">{renderBookingCard()}</div>
    </div>
  );
}
