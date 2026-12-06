'use client';

import type { CSSProperties } from 'react';
import Link from 'next/link';
import { SocialIcon, type SocialPlatform } from '@/components/SocialIcons';
import type { SocialFeedItem } from '@/lib/social';
import { withSocialImageProxy } from '@/lib/url';

interface LoopFeedItem extends SocialFeedItem {
  loopKey: string;
}

function normalizeItems(items: SocialFeedItem[] | null | undefined) {
  return Array.isArray(items) ? items : [];
}

function buildLoopItems(items: SocialFeedItem[] | null | undefined, minimumCount = 8) {
  const normalizedItems = normalizeItems(items);
  if (normalizedItems.length === 0) return [];

  const loopItems: LoopFeedItem[] = [];
  const cycles = Math.max(2, Math.ceil(minimumCount / normalizedItems.length));

  for (let cycle = 0; cycle < cycles; cycle += 1) {
    normalizedItems.forEach((item) => {
      loopItems.push({
        ...item,
        loopKey: `${item.id}-${cycle}`,
      });
    });
  }

  return loopItems;
}

function getMarqueeDuration(itemsCount: number) {
  const secondsPerItem = 6;
  const minSeconds = 48;
  return `${Math.max(minSeconds, itemsCount * secondsPerItem)}s`;
}

function SocialTile({ item }: { item: LoopFeedItem }) {
  const imageUrl = withSocialImageProxy(item.thumbnail_url || item.media_url);
  const tileClass = 'w-[190px] sm:w-[220px] lg:w-[240px]';
  const ratioClass = item.platform === 'tiktok' ? 'aspect-[9/16]' : 'aspect-[4/5]';

  return (
    <Link
      href={item.permalink || '#'}
      target="_blank"
      rel="noreferrer"
      className={`group block shrink-0 overflow-hidden rounded-[1.15rem] border border-[#e2eceb] bg-slate-100 transition duration-300 hover:-translate-y-1 ${tileClass}`}
      aria-label={`Open ${item.platform} post`}
    >
      <div className={`relative bg-slate-100 ${ratioClass}`}>
        {imageUrl ? (
          <img
            src={imageUrl}
            alt=""
            className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.04]"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-slate-500">No Media</div>
        )}
      </div>
    </Link>
  );
}

function SocialRow({
  items,
  direction,
  duration,
}: {
  items: LoopFeedItem[];
  direction: 'left' | 'right';
  duration: string;
}) {
  if (items.length === 0) return null;

  const trackClass =
    direction === 'left' ? 'social-marquee-track social-marquee-left' : 'social-marquee-track social-marquee-right';
  const style = { '--social-duration': duration } as CSSProperties;

  return (
    <div className="social-marquee-mask">
      <div className={trackClass} style={style}>
        {[0, 1].map((copyIndex) => (
          <div key={`${direction}-${copyIndex}`} className="flex w-max shrink-0 gap-3 pr-3 sm:gap-4 sm:pr-4">
            {items.map((item) => (
              <SocialTile key={`${item.loopKey}-${copyIndex}`} item={item} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function PlatformWall({
  title,
  items,
  accentClass,
  platform,
}: {
  title: string;
  items: SocialFeedItem[] | null | undefined;
  accentClass: string;
  platform: SocialPlatform;
}) {
  const normalizedItems = normalizeItems(items);
  const rowItems = buildLoopItems(items);

  return (
    <article className="overflow-hidden rounded-[1.5rem] border border-[#e2eceb] bg-white shadow-[0_18px_46px_-34px_rgba(15,23,42,0.2)]">
      <div className="flex items-center justify-between gap-4 border-b border-[#e2eceb] px-5 py-4 sm:px-6 sm:py-5">
        <div className="flex items-center gap-3.5">
          <div className={`flex h-10 w-10 items-center justify-center rounded-xl text-white shadow-sm ${accentClass}`}>
            <SocialIcon platform={platform} className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-slate-900 sm:text-xl">{title}</h3>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-500">Latest Moments</p>
          </div>
        </div>
      </div>

      {normalizedItems.length > 0 ? (
        <div className="px-3 py-4 sm:px-4 sm:py-5 lg:px-5 lg:py-6">
          <SocialRow items={rowItems} direction="left" duration={getMarqueeDuration(rowItems.length)} />
        </div>
      ) : (
        <div className="flex min-h-[120px] items-center justify-center px-6 py-8 text-center text-sm text-slate-500">
          No synced {title} posts yet.
        </div>
      )}
    </article>
  );
}

export default function SocialShowcase({
  instagramItems,
  tiktokItems,
}: {
  instagramItems: SocialFeedItem[] | null | undefined;
  tiktokItems: SocialFeedItem[] | null | undefined;
}) {
  return (
    <div className="space-y-6">
      <PlatformWall
        title="Instagram"
        items={instagramItems}
        accentClass="bg-[linear-gradient(135deg,#f97316_0%,#ec4899_58%,#8b5cf6_100%)]"
        platform="instagram"
      />
      <PlatformWall
        title="TikTok"
        items={tiktokItems}
        accentClass="bg-[#0f172a]"
        platform="tiktok"
      />
    </div>
  );
}
