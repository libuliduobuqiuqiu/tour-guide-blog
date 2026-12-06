'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { LoaderCircle, Star, Upload, X } from 'lucide-react';
import { submitReview, uploadReviewPhoto } from '@/lib/api';

const MAX_REVIEW_PHOTOS = 3;
const MAX_REVIEW_PHOTO_SIZE = 4 * 1024 * 1024;

type ReviewFormState = {
  username: string;
  country: string;
  content: string;
  rating: number;
  website: string;
};

type SelectedPhoto = {
  file: File;
  previewUrl: string;
};

const initialFormState: ReviewFormState = {
  username: '',
  country: '',
  content: '',
  rating: 5,
  website: '',
};

export default function ReviewSubmissionModal({
  onClose,
}: {
  onClose: () => void;
}) {
  const [formData, setFormData] = useState<ReviewFormState>(initialFormState);
  const [photos, setPhotos] = useState<SelectedPhoto[]>([]);
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const photosRef = useRef<SelectedPhoto[]>([]);

  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      photosRef.current.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    };
  }, [onClose]);

  const ratingStars = useMemo(() => Array.from({ length: 5 }), []);

  const updateField = <K extends keyof ReviewFormState>(key: K, value: ReviewFormState[K]) => {
    setFormData((current) => ({ ...current, [key]: value }));
  };

  const handleAddPhotos = (fileList: FileList | null) => {
    if (!fileList) return;

    const incoming = Array.from(fileList);
    if (photos.length + incoming.length > MAX_REVIEW_PHOTOS) {
      setStatus('error');
      setMessage(`You can upload up to ${MAX_REVIEW_PHOTOS} photos.`);
      return;
    }

    const oversized = incoming.find((file) => file.size > MAX_REVIEW_PHOTO_SIZE);
    if (oversized) {
      setStatus('error');
      setMessage('Each photo must be 4MB or smaller.');
      return;
    }

    setStatus('idle');
    setMessage('');
    setPhotos((current) => [
      ...current,
      ...incoming.map((file) => ({
        file,
        previewUrl: URL.createObjectURL(file),
      })),
    ]);
  };

  const removePhoto = (index: number) => {
    setPhotos((current) => {
      const next = [...current];
      const [removed] = next.splice(index, 1);
      if (removed) URL.revokeObjectURL(removed.previewUrl);
      return next;
    });
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setStatus('submitting');
    setMessage('');

    try {
      const uploadedPhotos: string[] = [];
      for (const item of photos) {
        const uploaded = await uploadReviewPhoto(item.file);
        uploadedPhotos.push(uploaded.url);
      }

      await submitReview({
        username: formData.username,
        country: formData.country,
        content: formData.content,
        rating: formData.rating,
        photos: uploadedPhotos,
        website: formData.website,
      });

      setStatus('success');
      setMessage('Review submitted. It will appear after approval.');
    } catch (error: unknown) {
      setStatus('error');
      setMessage(error instanceof Error ? error.message : 'Failed to submit review.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="review-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-[1.5rem] border border-[#e2eceb] bg-white p-6 shadow-[0_28px_80px_-30px_rgba(15,23,42,0.52)] md:p-8"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full border border-[#e2eceb] bg-white p-2 text-slate-500 transition-colors hover:border-slate-400 hover:text-slate-900"
          aria-label="Close review form"
        >
          <X size={18} aria-hidden="true" />
        </button>

        <div className="pr-10">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#0d9488]">Guestbook</p>
          <h2 id="review-modal-title" className="font-display mt-1.5 text-2xl font-bold text-slate-900 sm:text-3xl">
            Share Your Review
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Tell fellow travelers about your Guangzhou tour. Reviews are published after approval.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <input
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={formData.website}
            onChange={(event) => updateField('website', event.target.value)}
            className="hidden"
            aria-hidden="true"
          />

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label htmlFor="review-username" className="mb-2 block text-sm font-semibold text-slate-800">
                Name
              </label>
              <input
                id="review-username"
                type="text"
                required
                minLength={2}
                maxLength={100}
                value={formData.username}
                onChange={(event) => updateField('username', event.target.value)}
                className="field-input"
                placeholder="Your name"
              />
            </div>

            <div>
              <label htmlFor="review-country" className="mb-2 block text-sm font-semibold text-slate-800">
                Country
              </label>
              <input
                id="review-country"
                type="text"
                required
                minLength={2}
                maxLength={100}
                value={formData.country}
                onChange={(event) => updateField('country', event.target.value)}
                className="field-input"
                placeholder="Where are you visiting from?"
              />
            </div>
          </div>

          <div>
            <label htmlFor="review-content" className="mb-2 block text-sm font-semibold text-slate-800">
              Your Story
            </label>
            <textarea
              id="review-content"
              required
              minLength={10}
              maxLength={2000}
              rows={5}
              value={formData.content}
              onChange={(event) => updateField('content', event.target.value)}
              className="field-input"
              placeholder="Tell other travelers what stood out during your tour."
            />
            <p className="mt-1.5 text-xs text-slate-500">{formData.content.length}/2000</p>
          </div>

          <div>
            <span className="mb-2 block text-sm font-semibold text-slate-800">Rating</span>
            <div className="flex flex-wrap gap-2">
              {ratingStars.map((_, index) => {
                const value = index + 1;
                const selected = value <= formData.rating;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => updateField('rating', value)}
                    className={`rounded-full border px-3.5 py-2 transition ${
                      selected
                        ? 'border-amber-300 bg-amber-50 text-[#f59e0b]'
                        : 'border-[#e2eceb] bg-white text-slate-400 hover:border-slate-400'
                    }`}
                    aria-label={`${value} star`}
                    aria-pressed={selected}
                  >
                    <Star size={18} aria-hidden="true" className={selected ? 'fill-current' : ''} />
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="mb-2 block text-sm font-semibold text-slate-800">Photos (optional)</span>
            <div className="rounded-2xl border border-dashed border-[#c6d8d6] bg-[#f2f8f7]/70 p-4">
              <div className="flex flex-wrap items-center gap-3">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[#c6d8d6] bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:border-[#0d9488] hover:text-[#0f766e]">
                  <Upload size={16} aria-hidden="true" />
                  <span>Upload Photos</span>
                  <input
                    type="file"
                    className="hidden"
                    accept=".jpg,.jpeg,.png,.gif,.webp"
                    multiple
                    onChange={(event) => {
                      handleAddPhotos(event.target.files);
                      event.target.value = '';
                    }}
                  />
                </label>
                <p className="text-xs text-slate-500">Up to 3 photos, 4MB each.</p>
              </div>

              {photos.length > 0 && (
                <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {photos.map((item, index) => (
                    <div key={`${item.file.name}-${index}`} className="relative overflow-hidden rounded-2xl border border-[#e2eceb] bg-white">
                      <img src={item.previewUrl} alt={item.file.name} className="h-28 w-full object-cover" />
                      <button
                        type="button"
                        onClick={() => removePhoto(index)}
                        className="absolute right-2 top-2 rounded-full bg-slate-950/70 p-1 text-white"
                        aria-label="Remove photo"
                      >
                        <X size={14} aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {message && (
            <p className={`text-sm font-medium ${status === 'error' ? 'text-[#dc2626]' : 'text-[#0f766e]'}`}>
              {message}
            </p>
          )}

          <div className="flex flex-wrap justify-end gap-3 pt-1">
            <button type="button" onClick={onClose} className="btn-secondary px-5 py-2.5 text-sm">
              Cancel
            </button>
            <button
              type="submit"
              disabled={status === 'submitting'}
              className="btn-primary inline-flex items-center gap-2 px-6 py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-70"
            >
              {status === 'submitting' && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />}
              <span>{status === 'submitting' ? 'Submitting...' : 'Submit Review'}</span>
            </button>
          </div>
        </form>

        {status === 'success' && (
          <div className="mt-6 rounded-2xl border border-[#99f6e4] bg-[#f0fdfa] p-4 text-sm text-[#0f766e]">
            Your review is saved for moderation. You can close this window now.
          </div>
        )}
      </div>
    </div>
  );
}
