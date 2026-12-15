import { useEffect, useRef } from 'react';

/**
 * Lightweight IntersectionObserver-based scroll reveal.
 * Runs only once per element and animates strictly compositor properties (transform, opacity)
 * via CSS transitions, guaranteeing 60fps scroll with zero GSAP layout recalculations.
 */
export function useRevealOnScroll(dependencyKey?: string | number) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    const targets = Array.from(root.querySelectorAll<HTMLElement>('.editorial-reveal'));
    if (targets.length === 0) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || typeof IntersectionObserver === 'undefined') {
      targets.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      {
        threshold: 0.06,
        rootMargin: '0px 0px -36px 0px',
      }
    );

    targets.forEach((el) => {
      if (!el.classList.contains('is-visible')) {
        observer.observe(el);
      }
    });

    return () => observer.disconnect();
  }, [dependencyKey]);

  return containerRef;
}
