import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Clock, MapPin } from 'lucide-react';
import { fetchTours } from '@/lib/api';
import { withPublicOrigin } from '@/lib/url';

interface Tour {
  id: number;
  title: string;
  description: string;
  price: number;
  duration?: string;
  location?: string;
  cover_image?: string;
  booking_tag?: string;
  currency_symbol?: string;
  price_suffix?: string;
}

export default async function ToursPage() {
  let tours: Tour[] = [];
  try {
    tours = await fetchTours();
  } catch (error) {
    console.error('Failed to fetch tours:', error);
  }

  return (
    <div className="min-h-[calc(100vh-74px)] bg-[#f2f8f7]/60 py-12 md:py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <header className="fade-up mb-10 max-w-2xl md:mb-12">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#0d9488]">
            Guangzhou Private Routes
          </p>
          <h1 className="font-display mt-3 text-4xl font-extrabold text-slate-900 md:text-5xl">
            Our Tours
          </h1>
          <p className="mt-3 text-base leading-7 text-slate-600 md:text-lg">
            Handpicked private itineraries designed for deep local stories, authentic Cantonese food, and an unhurried pace.
          </p>
        </header>

        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
          {tours.length > 0 ? (
            tours.map((tour) => {
              const coverSrc = tour.cover_image
                ? withPublicOrigin(tour.cover_image)
                : 'https://images.unsplash.com/photo-1527631746610-bca00a040d60?auto=format&fit=crop&w=1200&q=80';
              return (
                <article
                  key={tour.id}
                  className="elevated-card fade-up group flex flex-col overflow-hidden"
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
                    {(tour.location || tour.duration) && (
                      <div className="mb-3 flex flex-wrap items-center gap-3 text-xs font-medium text-slate-500">
                        {tour.location && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin size={13} className="text-[#0d9488]" aria-hidden="true" />
                            {tour.location}
                          </span>
                        )}
                        {tour.duration && (
                          <span className="inline-flex items-center gap-1">
                            <Clock size={13} className="text-[#ea580c]" aria-hidden="true" />
                            {tour.duration}
                          </span>
                        )}
                      </div>
                    )}

                    <h2 className="font-display text-[1.25rem] font-bold leading-snug text-slate-900 line-clamp-2 transition-colors group-hover:text-[#0d9488]">
                      <Link href={`/tours/${tour.id}`}>{tour.title}</Link>
                    </h2>

                    <p className="mt-2.5 mb-6 line-clamp-3 text-sm leading-6 text-slate-600">
                      {tour.description}
                    </p>

                    <div className="mt-auto flex items-center justify-between border-t border-[#e2eceb] pt-4">
                      <div>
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
                        className="btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-sm"
                      >
                        <span>Explore Tour</span>
                        <ArrowRight size={14} aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })
          ) : (
            <div className="col-span-full rounded-2xl border border-[#e2eceb] bg-white py-14 text-center text-slate-500">
              No tours found. Check back later!
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
