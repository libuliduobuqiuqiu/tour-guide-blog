'use client';

import { useState } from 'react';
import { PenLine } from 'lucide-react';
import GuestReviewsGrid from '@/components/GuestReviewsGrid';
import ReviewSubmissionModal from '@/components/ReviewSubmissionModal';
import type { Review } from '@/lib/reviews';

export default function ReviewsPageClient({ reviews }: { reviews: Review[] }) {
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <div className="min-h-[calc(100vh-74px)] bg-[#f2f8f7]/60 py-12 md:py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <header className="fade-up mb-10 flex flex-col gap-5 md:mb-12 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#0d9488]">
              Traveler Stories
            </p>
            <h1 className="font-display mt-3 text-4xl font-extrabold text-slate-900 md:text-5xl">
              Guest Reviews
            </h1>
            <p className="mt-3 text-base leading-7 text-slate-600 md:text-lg">
              Read authentic notes and photos shared by travelers after exploring Guangzhou together.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="btn-primary inline-flex min-h-11 items-center gap-2 self-start rounded-full px-6 py-3 text-sm md:self-auto"
          >
            <PenLine size={16} aria-hidden="true" />
            <span>Share Your Review</span>
          </button>
        </header>

        <GuestReviewsGrid items={reviews} />
      </div>

      {modalOpen && <ReviewSubmissionModal onClose={() => setModalOpen(false)} />}
    </div>
  );
}
