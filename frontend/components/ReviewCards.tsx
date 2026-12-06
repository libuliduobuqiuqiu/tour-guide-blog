'use client';

import { useEffect, useMemo, useState } from 'react';
import { Camera, Star, X, ZoomIn } from 'lucide-react';
import type { Review } from '@/lib/reviews';
import { formatReviewMonth, getReviewInitial } from '@/lib/reviews';
import { withPublicOrigin } from '@/lib/url';

function renderStars(rating: number, size: number) {
  return Array.from({ length: 5 }).map((_, idx) => (
    <Star
      key={idx}
      size={size}
      aria-hidden="true"
      className={idx < rating ? 'fill-current' : 'text-slate-300'}
    />
  ));
}

export default function ReviewCards({
  items,
  columns = 'grid-cols-1 md:grid-cols-2 lg:grid-cols-4',
}: {
  items: Review[];
  columns?: string;
}) {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [zoomedPhoto, setZoomedPhoto] = useState<string | null>(null);

  const selected = useMemo(() => {
    if (selectedId === null) return null;
    return items.find((item) => item.id === selectedId) || null;
  }, [items, selectedId]);

  useEffect(() => {
    if (!selected && !zoomedPhoto) {
      return;
    }

    const { body } = document;
    const previousOverflow = body.style.overflow;
    body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (zoomedPhoto) {
          setZoomedPhoto(null);
        } else {
          setSelectedId(null);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selected, zoomedPhoto]);

  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-[#e2eceb] bg-white p-10 text-center text-slate-500">
        No guest reviews available yet.
      </div>
    );
  }

  return (
    <>
      <div className={`grid ${columns} gap-6`}>
        {items.map((item, index) => (
          <article
            key={item.id}
            className="elevated-card fade-up group relative flex cursor-pointer flex-col overflow-hidden rounded-[1.25rem] p-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d9488]/50"
            style={{ animationDelay: `${index * 90}ms` }}
            onClick={() => setSelectedId(item.id)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                setSelectedId(item.id);
              }
            }}
            role="button"
            tabIndex={0}
            aria-label={`Read review by ${item.username}`}
          >
            <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#0d9488] via-[#14b8a6] to-[#ea580c]" />

            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="font-display flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#0d9488] text-base font-bold text-white">
                  {getReviewInitial(item.username)}
                </div>
                <div className="min-w-0">
                  <h3 className="truncate text-base font-bold text-slate-900">{item.username}</h3>
                  <p className="truncate text-xs text-slate-500">{item.country || 'Traveler'}</p>
                </div>
              </div>

              <div className="flex shrink-0 flex-col items-end gap-1.5">
                <div className="flex gap-0.5 text-[#f59e0b]" aria-label={`${item.rating} out of 5 stars`}>
                  {renderStars(item.rating, 14)}
                </div>
                <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-slate-400">
                  {formatReviewMonth(item.review_date)}
                </p>
              </div>
            </div>

            <p className="line-clamp-4 text-sm leading-7 text-slate-600">
              {item.content}
            </p>

            <div className="mt-auto flex items-center justify-between gap-2 border-t border-[#e2eceb] pt-4 text-xs font-semibold">
              <span className="text-[#0d9488] transition-colors group-hover:text-[#0f766e]">
                Read full story →
              </span>
              {item.photos && item.photos.length > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#f2f8f7] px-2.5 py-0.5 text-slate-600 ring-1 ring-[#e2eceb]">
                  <Camera size={12} aria-hidden="true" />
                  {item.photos.length}
                </span>
              )}
            </div>
          </article>
        ))}
      </div>

      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Review by ${selected.username}`}
          className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/65 p-3 backdrop-blur-[2px] sm:p-4"
          onClick={() => setSelectedId(null)}
        >
          <div
            className="relative mx-auto my-4 flex min-h-[calc(100vh-1.5rem)] w-full max-w-5xl items-center sm:my-6 sm:min-h-[calc(100vh-2rem)]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="relative max-h-[calc(100vh-1.5rem)] w-full overflow-y-auto overscroll-contain rounded-[1.5rem] border border-[#e2eceb] bg-white shadow-[0_28px_90px_-34px_rgba(15,23,42,0.58)] sm:max-h-[calc(100vh-2rem)] sm:rounded-[1.75rem]">
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="absolute right-4 top-4 z-20 rounded-full border border-[#e2eceb] bg-white/95 p-2 text-slate-500 transition-colors hover:border-slate-400 hover:text-slate-900 sm:right-5 sm:top-5"
                aria-label="Close review"
              >
                <X size={18} aria-hidden="true" />
              </button>

              <div className={selected.photos?.length ? 'grid gap-0 lg:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.8fr)]' : 'block'}>
                <div className={`bg-white p-5 sm:p-7 md:p-10 ${selected.photos?.length ? 'border-b border-[#e2eceb] lg:border-b-0 lg:border-r' : ''}`}>
                  <div className="mb-6 flex items-start justify-between gap-4 pr-10 sm:mb-8 sm:gap-6 sm:pr-12">
                    <div className="flex min-w-0 items-center gap-3 sm:gap-4">
                      <div className="font-display flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#0d9488] text-base font-bold text-white sm:h-16 sm:w-16 sm:text-xl">
                        {getReviewInitial(selected.username)}
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-display text-2xl font-bold text-slate-900 sm:text-3xl">{selected.username}</h3>
                        <p className="mt-1 text-sm text-slate-500 sm:mt-1.5 sm:text-base">{selected.country || 'Traveler'}</p>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-2">
                      <div className="flex gap-1 text-[#f59e0b]">
                        {renderStars(selected.rating, 18)}
                      </div>
                      <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-slate-400 sm:text-xs">
                        {formatReviewMonth(selected.review_date)}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-[1.25rem] border border-[#e2eceb] bg-[#f2f8f7]/75 px-5 py-6 sm:px-6 sm:py-7">
                    <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.2em] text-[#0d9488] sm:mb-4 sm:text-xs">
                      Guest Story
                    </p>
                    <div className="space-y-4 text-[0.96rem] leading-7 text-slate-700 sm:space-y-5 sm:text-[1.02rem] sm:leading-8">
                      {selected.content
                        .split(/\n+/)
                        .map((paragraph) => paragraph.trim())
                        .filter(Boolean)
                        .map((paragraph, index) => (
                          <p key={`${selected.id}-${index}`}>{paragraph}</p>
                        ))}
                    </div>
                  </div>
                </div>

                {selected.photos?.length ? (
                  <div className="bg-[#f2f8f7] p-5 sm:p-7 md:p-10">
                    <div className="mb-4">
                      <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#0d9488]">Trip Photos</p>
                      <p className="mt-1.5 text-sm text-slate-600">
                        Click any photo to view full size.
                      </p>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      {selected.photos.map((photo, photoIndex) => (
                        <button
                          key={`${selected.id}-${photoIndex}`}
                          type="button"
                          onClick={() => setZoomedPhoto(withPublicOrigin(photo))}
                          className="group relative overflow-hidden rounded-[1.15rem] border border-[#e2eceb] bg-white text-left shadow-sm"
                        >
                          <img
                            src={withPublicOrigin(photo)}
                            alt={`${selected.username} review photo ${photoIndex + 1}`}
                            className="h-52 w-full object-cover transition duration-300 group-hover:scale-[1.03] sm:h-56"
                          />
                          <div className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-transparent px-4 py-3.5 text-white">
                            <span className="text-sm font-medium">Photo {photoIndex + 1}</span>
                            <span className="inline-flex items-center gap-1 text-xs uppercase tracking-[0.16em] text-white/90">
                              <ZoomIn size={14} aria-hidden="true" />
                              Expand
                            </span>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      )}

      {zoomedPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Enlarged review photo"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/90 p-4"
          onClick={() => setZoomedPhoto(null)}
        >
          <button
            type="button"
            onClick={() => setZoomedPhoto(null)}
            className="absolute right-5 top-5 rounded-full border border-white/25 bg-white/10 p-2.5 text-white transition-colors hover:bg-white/20"
            aria-label="Close enlarged image"
          >
            <X size={18} aria-hidden="true" />
          </button>
          <img
            src={zoomedPhoto}
            alt="Enlarged review photo"
            className="max-h-[92vh] max-w-[92vw] rounded-xl object-contain"
          />
        </div>
      )}
    </>
  );
}
