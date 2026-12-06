import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, X } from 'lucide-react';
import { fetchPosts } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { withPublicOrigin } from '@/lib/url';

interface Post {
  id: number;
  title: string;
  summary: string;
  cover_image?: string;
  author?: string;
  category?: string;
  tags?: string;
  created_at: string;
}

interface BlogPageProps {
  searchParams: Promise<{ tag?: string }>;
}

export default async function BlogPage({ searchParams }: BlogPageProps) {
  const { tag } = await searchParams;
  let posts: Post[] = [];
  try {
    posts = await fetchPosts(tag);
  } catch (error) {
    console.error('Failed to fetch posts:', error);
  }

  return (
    <div className="min-h-[calc(100vh-74px)] bg-[#f2f8f7]/60 py-12 md:py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <header className="fade-up mb-10 max-w-2xl md:mb-12">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#0d9488]">
            Guangzhou Travel Journal
          </p>
          <h1 className="font-display mt-3 text-4xl font-extrabold text-slate-900 md:text-5xl">
            {tag ? `Stories Tagged “${tag}”` : 'Travel Blog'}
          </h1>
          <p className="mt-3 text-base leading-7 text-slate-600 md:text-lg">
            Local stories, Cantonese food notes, and practical guides to help you explore Guangzhou with confidence.
          </p>
          {tag && (
            <div className="mt-5">
              <Link href="/blog" className="btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-sm">
                <X size={14} aria-hidden="true" />
                <span>Clear Filter · View All Posts</span>
              </Link>
            </div>
          )}
        </header>

        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
          {posts.length > 0 ? (
            posts.map((post) => {
              const coverSrc = post.cover_image
                ? withPublicOrigin(post.cover_image)
                : 'https://images.unsplash.com/photo-1495435229349-e86db7bfa013?auto=format&fit=crop&w=900&q=80';
              return (
                <article
                  key={post.id}
                  className="elevated-card fade-up group flex flex-col overflow-hidden"
                >
                  <Link href={`/blog/${post.id}`} className="relative block aspect-[16/10] w-full overflow-hidden bg-slate-100">
                    <Image
                      src={coverSrc}
                      alt={post.title}
                      fill
                      unoptimized
                      className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                    {post.category && (
                      <span className="absolute left-4 top-4 rounded-full border border-white/80 bg-white/95 px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-[#0f766e] shadow-sm backdrop-blur-sm">
                        {post.category}
                      </span>
                    )}
                  </Link>

                  <div className="flex flex-1 flex-col p-6">
                    <div className="mb-2 flex items-center justify-between gap-2 text-xs font-medium text-slate-500">
                      <span>{formatDate(post.created_at)}</span>
                      {post.author && <span>By {post.author}</span>}
                    </div>

                    <h2 className="font-display text-[1.28rem] font-bold leading-snug text-slate-900 transition-colors group-hover:text-[#0d9488]">
                      <Link href={`/blog/${post.id}`}>{post.title}</Link>
                    </h2>

                    <p className="mt-2.5 mb-5 line-clamp-3 text-sm leading-6 text-slate-600">
                      {post.summary}
                    </p>

                    {post.tags && (
                      <div className="mb-5 flex flex-wrap gap-1.5">
                        {post.tags
                          .split(',')
                          .map((t) => t.trim())
                          .filter(Boolean)
                          .map((t) => (
                            <Link
                              key={t}
                              href={`/blog?tag=${encodeURIComponent(t)}`}
                              className="rounded-full border border-[#e2eceb] bg-[#f2f8f7] px-2.5 py-1 text-xs font-medium text-slate-600 transition-colors hover:border-[#0d9488]/40 hover:bg-[#f0fdfa] hover:text-[#0f766e]"
                            >
                              #{t}
                            </Link>
                          ))}
                      </div>
                    )}

                    <div className="mt-auto border-t border-[#e2eceb] pt-4">
                      <Link
                        href={`/blog/${post.id}`}
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0d9488] transition-colors hover:text-[#0f766e]"
                      >
                        <span>Read Story</span>
                        <ArrowRight size={15} aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })
          ) : (
            <div className="col-span-full rounded-2xl border border-[#e2eceb] bg-white py-14 text-center text-slate-500">
              No blog posts found{tag ? ` for tag "${tag}"` : ''}.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
