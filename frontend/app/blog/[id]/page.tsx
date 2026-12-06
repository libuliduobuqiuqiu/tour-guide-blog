import { fetchPost } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { notFound } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import ContentRenderer from '@/components/ContentRenderer';
import { withPublicOrigin } from '@/lib/url';

export default async function BlogPostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let post;
  try {
    post = await fetchPost(String(id));
  } catch (error) {
    console.error('Failed to fetch post:', error);
    return notFound();
  }

  const coverUrl = post.cover_image ? withPublicOrigin(post.cover_image) : '';
  const authorCard = (
    <footer className="pt-2">
      <div className="rounded-[1.5rem] border border-[#e2eceb] bg-white p-6 shadow-[0_18px_46px_-34px_rgba(15,23,42,0.22)]">
        <div className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-[#0d9488]">Written By</div>
        <div className="flex items-center gap-4">
          <div className="font-display flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#0d9488] text-xl font-bold text-white">
            {post.author ? post.author.charAt(0).toUpperCase() : 'J'}
          </div>
          <div>
            <div className="font-semibold text-slate-950">{post.author || 'Janet'}</div>
            <div className="text-sm text-slate-500">Private Tour Guide &amp; Travel Writer in Guangzhou</div>
          </div>
        </div>
      </div>
    </footer>
  );

  return (
    <div className="min-h-[calc(100vh-74px)] bg-[#f2f8f7]/60">
      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 md:pt-8 lg:px-8">
        <div className="reveal-down relative overflow-hidden rounded-[1.75rem] border border-[#e2eceb] bg-slate-200 shadow-[0_26px_70px_-46px_rgba(15,23,42,0.38)]">
          <div className="relative aspect-[16/10] min-h-[260px] sm:aspect-[16/9] md:aspect-[2/1] md:min-h-[420px]">
            {post.cover_image ? (
              <Image
                src={coverUrl}
                alt={post.title}
                fill
                unoptimized
                priority
                className="object-cover object-center"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-slate-400">No Image</div>
            )}
            <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(15,23,42,0.06)_0%,rgba(15,36,36,0.28)_100%)]" />
          </div>
        </div>
      </div>

      <div className="mx-auto -mt-12 max-w-5xl px-4 pt-0 sm:-mt-16 sm:px-6 lg:px-8">
        <header className="scale-in relative z-10 mb-10 rounded-[1.75rem] border border-[#e2eceb] bg-white/96 px-5 py-7 text-center shadow-[0_24px_64px_-42px_rgba(15,23,42,0.3)] backdrop-blur md:mb-12 md:px-10 md:py-9">
          <div className="mb-4 flex flex-wrap items-center justify-center gap-3 text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
            {post.category && (
              <span className="rounded-full border border-[#99f6e4] bg-[#f0fdfa] px-3 py-1 text-[#0f766e]">
                {post.category}
              </span>
            )}
            <span>{formatDate(post.created_at)}</span>
          </div>
          <h1 className="font-display mx-auto mb-5 max-w-4xl text-[clamp(1.6rem,1.15rem+1.45vw,2.65rem)] font-extrabold leading-[1.14] text-slate-950">
            {post.title}
          </h1>
          {post.tags && (
            <div className="flex flex-wrap items-center justify-center gap-2">
              {post.tags
                .split(',')
                .map((tag: string) => tag.trim())
                .filter(Boolean)
                .map((tag: string) => (
                  <Link
                    key={tag}
                    href={`/blog?tag=${encodeURIComponent(tag)}`}
                    className="rounded-full border border-[#e2eceb] bg-[#f2f8f7] px-3 py-1 text-xs font-medium text-slate-600 transition-colors hover:border-[#0d9488]/40 hover:text-[#0f766e]"
                  >
                    #{tag}
                  </Link>
                ))}
            </div>
          )}
        </header>
      </div>

      <ContentRenderer content={post.content} tocTitle="On This Page" variant="tour" footer={authorCard} />
    </div>
  );
}
