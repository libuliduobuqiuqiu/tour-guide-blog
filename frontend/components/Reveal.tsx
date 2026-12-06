'use client';

import { useEffect, useRef } from 'react';
import type { CSSProperties, ElementType, ReactNode } from 'react';

type RevealProps = {
  children: ReactNode;
  className?: string;
  delay?: number;
  as?: ElementType;
  style?: CSSProperties;
};

export default function Reveal({
  children,
  className = '',
  delay = 0,
  as,
  style,
}: RevealProps) {
  const ref = useRef<HTMLElement | null>(null);
  const Component = as ?? 'div';

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
      node.setAttribute('data-reveal', 'visible');
      return;
    }

    const rect = node.getBoundingClientRect();
    // Elements already in or above the viewport stay immediately visible.
    if (rect.top < window.innerHeight * 0.95) {
      node.setAttribute('data-reveal', 'visible');
      return;
    }

    node.setAttribute('data-reveal', 'hidden');

    const revealNow = () => {
      node.setAttribute('data-reveal', 'visible');
      node.classList.add('is-visible');
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting || entry.boundingClientRect.top < window.innerHeight) {
          window.requestAnimationFrame(revealNow);
          observer.unobserve(entry.target);
        }
      },
      {
        root: null,
        rootMargin: '0px 0px 60px 0px',
        threshold: 0.01,
      },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <Component
      ref={ref}
      className={`reveal ${className}`.trim()}
      style={{ ...style, transitionDelay: `${Math.min(delay, 260)}ms` }}
    >
      {children}
    </Component>
  );
}
