'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

const PDF_PATH = '/ramadan_doc.pdf';
const AUTOPLAY_MS = 5000;
const PRERENDER_AHEAD = 3;
const CIRCUMFERENCE = 88;

export default function ViewerPage() {
  const router = useRouter();

  const pdfRef = useRef<any>(null);
  const [totalPages, setTotalPages] = useState(35);
  const [currentPage, setCurrentPage] = useState(1);
  const currentPageRef = useRef(1);
  const renderedRef = useRef<Map<number, HTMLCanvasElement>>(new Map());
  const renderingRef = useRef<Set<number>>(new Set());

  const [displayCanvas, setDisplayCanvas] = useState<HTMLCanvasElement | null>(null);
  const [prevCanvas, setPrevCanvas] = useState<HTMLCanvasElement | null>(null);
  const [transitioning, setTransitioning] = useState(false);

  const [autoplay, setAutoplay] = useState(true);
  const autoplayRef = useRef(true);
  const arcIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const [arcOffset, setArcOffset] = useState(CIRCUMFERENCE);

  const [barVisible, setBarVisible] = useState(true);
  const barTimerRef = useRef<NodeJS.Timeout | null>(null);

  const [loading, setLoading] = useState(true);
  const [loadPct, setLoadPct] = useState(0);
  const [isPortrait, setIsPortrait] = useState(false);

  // ── Orientation
  useEffect(() => {
    const check = () =>
      setIsPortrait(typeof window !== 'undefined' && window.innerWidth < 768 && window.innerHeight > window.innerWidth);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  // ── Load PDF
  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        setLoadPct(10);
        const pdfjs = (await import('pdfjs-dist')).default;
        pdfjs.GlobalWorkerOptions.workerSrc =
          'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

        setLoadPct(20);
        const task = pdfjs.getDocument(PDF_PATH);
        task.onProgress = (p: { loaded: number; total: number }) => {
          if (p.total) setLoadPct(20 + (p.loaded / p.total) * 65);
        };
        const pdf = await task.promise;
        if (cancelled) return;
        pdfRef.current = pdf;
        setTotalPages(pdf.numPages);
        setLoadPct(88);

        await renderPage(pdf, 1);
        if (cancelled) return;

        setLoadPct(100);
        await sleep(200);
        setLoading(false);

        // Show page 1
        const c = renderedRef.current.get(1);
        if (c) setDisplayCanvas(c);

        // Prerender ahead
        for (let i = 2; i <= Math.min(PRERENDER_AHEAD + 1, pdf.numPages); i++) {
          if (!cancelled) renderPage(pdf, i);
        }
      } catch (err) {
        console.error(err);
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, []);

  // ── Render single page
  async function renderPage(pdf: any, pageNum: number): Promise<HTMLCanvasElement | null> {
    if (renderedRef.current.has(pageNum)) return renderedRef.current.get(pageNum)!;
    if (renderingRef.current.has(pageNum)) {
      // Wait for it
      while (renderingRef.current.has(pageNum)) await sleep(50);
      return renderedRef.current.get(pageNum) || null;
    }
    renderingRef.current.add(pageNum);
    try {
      const page = await pdf.getPage(pageNum);
      const vp = page.getViewport({ scale: 1 });
      const dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
      const targetW = typeof window !== 'undefined' ? window.innerWidth * Math.min(dpr, 2) : 1920;
      const scale = targetW / vp.width;
      const scaled = page.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = scaled.width;
      canvas.height = scaled.height;
      const ctx = canvas.getContext('2d')!;
      await page.render({ canvasContext: ctx, viewport: scaled }).promise;
      renderedRef.current.set(pageNum, canvas);
      renderingRef.current.delete(pageNum);
      return canvas;
    } catch {
      renderingRef.current.delete(pageNum);
      return null;
    }
  }

  // ── Navigate to page with fade
  const goTo = useCallback(async (pageNum: number) => {
    const pdf = pdfRef.current;
    const total = pdfRef.current?.numPages || 35;
    if (pageNum < 1) pageNum = total;
    if (pageNum > total) pageNum = 1;
    if (pageNum === currentPageRef.current && renderedRef.current.has(pageNum)) return;

    currentPageRef.current = pageNum;
    setCurrentPage(pageNum);

    let canvas = renderedRef.current.get(pageNum);
    if (!canvas && pdf) canvas = await renderPage(pdf, pageNum) || undefined;
    if (!canvas) return;

    // Fade out current, swap, fade in
    setTransitioning(true);
    setPrevCanvas(c => {
      // Keep old canvas as prev
      return null; // we don't need prev for simple fade
    });
    await sleep(300);
    setDisplayCanvas(canvas);
    setTransitioning(false);

    // Prerender
    if (pdf) {
      for (let i = pageNum + 1; i <= Math.min(pageNum + PRERENDER_AHEAD, pdf.numPages); i++) {
        renderPage(pdf, i);
      }
      if (pageNum > 1) renderPage(pdf, pageNum - 1);
    }
  }, []);

  const next = useCallback(() => {
    const total = pdfRef.current?.numPages || 35;
    const next = currentPageRef.current < total ? currentPageRef.current + 1 : 1;
    goTo(next);
    if (autoplayRef.current) resetArc();
  }, [goTo]);

  const prev = useCallback(() => {
    const prev = currentPageRef.current > 1 ? currentPageRef.current - 1 : 1;
    goTo(prev);
    if (autoplayRef.current) resetArc();
  }, [goTo]);

  // ── Arc
  function startArc() {
    clearArc();
    const start = Date.now();
    arcIntervalRef.current = setInterval(() => {
      const progress = (Date.now() - start) / AUTOPLAY_MS;
      if (progress >= 1) {
        clearArc();
        next();
        if (autoplayRef.current) startArc();
      } else {
        setArcOffset(CIRCUMFERENCE - progress * CIRCUMFERENCE);
      }
    }, 50);
  }

  function clearArc() {
    if (arcIntervalRef.current) clearInterval(arcIntervalRef.current);
    setArcOffset(CIRCUMFERENCE);
  }

  function resetArc() {
    clearArc();
    if (autoplayRef.current) startArc();
  }

  useEffect(() => {
    if (!loading) {
      autoplayRef.current = autoplay;
      if (autoplay) startArc();
      else clearArc();
    }
    return clearArc;
  }, [loading, autoplay]);

  const toggleAutoplay = () => {
    setAutoplay(v => {
      autoplayRef.current = !v;
      return !v;
    });
  };

  // ── Bar show on move
  const showBar = useCallback(() => {
    setBarVisible(true);
    if (barTimerRef.current) clearTimeout(barTimerRef.current);
    barTimerRef.current = setTimeout(() => setBarVisible(false), 2500);
  }, []);

  // ── Keyboard
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') prev();
      if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') next();
      if (e.key === 'Escape') router.push('/');
      if (e.key === ' ') { e.preventDefault(); toggleAutoplay(); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [next, prev, router]);

  // ── Touch
  const touchX = useRef(0);

  const progress = ((currentPage - 1) / Math.max(totalPages - 1, 1)) * 100;

  return (
    <div
      className="fixed inset-0 bg-black overflow-hidden"
      onMouseMove={showBar}
      onTouchStart={e => { touchX.current = e.touches[0].clientX; }}
      onTouchEnd={e => {
        const dx = e.changedTouches[0].clientX - touchX.current;
        if (Math.abs(dx) > 40) dx > 0 ? prev() : next();
      }}
    >
      {/* Loading */}
      {loading && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-5"
          style={{ background: 'var(--bg-deep)' }}>
          <div className="logo-spin grid gap-1" style={{ gridTemplateColumns: 'repeat(4,1fr)' }}>
            {Array.from({ length: 12 }).map((_, i) => (
              <span key={i} className="block" style={{
                width: 14, height: 14,
                background: 'var(--green)',
                clipPath: 'polygon(50% 0%,100% 100%,0% 100%)',
                opacity: i % 2 === 0 ? 0.5 : 1,
                transform: i % 2 === 0 ? 'scale(0.7)' : 'scale(1)',
              }} />
            ))}
          </div>
          <p className="text-sm font-medium" style={{ color: 'var(--text-muted)' }}>جارٍ تحميل العرض...</p>
          <div className="w-40 h-0.5 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,0.1)' }}>
            <div className="h-full rounded-full" style={{ width: `${loadPct}%`, background: 'var(--green)', transition: 'width 0.2s ease' }} />
          </div>
        </div>
      )}

      {/* Portrait warning */}
      {isPortrait && (
        <div className="fixed inset-0 z-40 flex flex-col items-center justify-center gap-4 text-center p-8"
          style={{ background: 'rgba(0,0,0,0.92)' }}>
          <svg className="rotate-hint" width="48" height="48" viewBox="0 0 24 24" fill="var(--green)">
            <path d="M16.48 2.52c3.27 1.55 5.61 4.72 5.97 8.48h1.5C23.44 4.84 18.29 0 12 0l-.66.03 3.81 3.81 1.33-1.32zm-6.25-.77c-.59-.59-1.54-.59-2.12 0L1.75 8.11c-.59.59-.59 1.54 0 2.12l12.02 12.02c.59.59 1.54.59 2.12 0l6.36-6.36c.59-.59.59-1.54 0-2.12L10.23 1.75zm4.6 19.44L2.81 9.17l6.36-6.36 12.02 12.02-6.36 6.36zm-7.31.29C4.25 19.94 1.91 16.76 1.55 13H.05C.56 19.16 5.71 24 12 24l.66-.03-3.81-3.81-1.33 1.32z" />
          </svg>
          <h3 className="text-xl font-bold">يرجى تدوير الجهاز</h3>
          <p className="text-sm" style={{ color: 'var(--text-muted)' }}>للحصول على أفضل تجربة عرض، يرجى استخدام الوضع الأفقي</p>
        </div>
      )}

      {/* Top bar */}
      <div
        className={`viewer-bar ${barVisible ? 'visible' : ''} absolute top-0 left-0 right-0 z-30 flex items-center justify-between px-5`}
        style={{ height: 52, background: 'linear-gradient(to bottom, rgba(0,0,0,0.85), transparent)' }}
      >
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push('/')}
            className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
            style={{ background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.12)', color: 'rgba(255,255,255,0.8)', backdropFilter: 'blur(8px)', cursor: 'pointer' }}
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
              <path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z" />
            </svg>
            رجوع
          </button>
          <span className="text-xs font-medium hidden sm:block" style={{ color: 'rgba(255,255,255,0.5)' }}>
            أمانة منطقة حائل — البرامج التحولية
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs font-medium" style={{ color: 'rgba(255,255,255,0.5)' }}>
            {currentPage} / {totalPages}
          </span>
          <button
            onClick={toggleAutoplay}
            className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
            style={{
              background: autoplay ? 'rgba(46,204,113,0.12)' : 'rgba(255,255,255,0.06)',
              border: `1px solid ${autoplay ? 'rgba(46,204,113,0.3)' : 'rgba(255,255,255,0.1)'}`,
              color: autoplay ? 'var(--green)' : 'rgba(255,255,255,0.6)',
              backdropFilter: 'blur(8px)',
              cursor: 'pointer',
            }}
          >
            {autoplay
              ? <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" /></svg>
              : <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
            }
            {autoplay ? 'إيقاف' : 'تشغيل'}
          </button>
        </div>
      </div>

      {/* Canvas display */}
      <CanvasDisplay canvas={displayCanvas} transitioning={transitioning} visible={!loading} />

      {/* Left nav zone (RTL = prev) */}
      <button
        className="nav-zone absolute top-0 bottom-0 left-0 z-20 flex items-center"
        onClick={prev}
        aria-label="الشريحة السابقة"
        style={{ width: '50%', background: 'transparent', border: 'none', cursor: 'pointer', paddingLeft: 20 }}
      >
        <div className="nav-hint flex items-center justify-center rounded-full"
          style={{ width: 44, height: 44, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', backdropFilter: 'blur(12px)', opacity: 0, transform: 'scale(0.8)', transition: 'opacity 0.25s ease, transform 0.25s ease' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="rgba(255,255,255,0.7)">
            <path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z" />
          </svg>
        </div>
      </button>

      {/* Right nav zone (next) */}
      <button
        className="nav-zone absolute top-0 bottom-0 right-0 z-20 flex items-center justify-end"
        onClick={next}
        aria-label="الشريحة التالية"
        style={{ width: '50%', background: 'transparent', border: 'none', cursor: 'pointer', paddingRight: 20 }}
      >
        <div className="nav-hint flex items-center justify-center rounded-full"
          style={{ width: 44, height: 44, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', backdropFilter: 'blur(12px)', opacity: 0, transform: 'scale(0.8)', transition: 'opacity 0.25s ease, transform 0.25s ease' }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="rgba(255,255,255,0.7)">
            <path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z" />
          </svg>
        </div>
      </button>

      {/* Progress bar */}
      <div className="absolute bottom-0 left-0 right-0 z-30" style={{ height: 2, background: 'rgba(255,255,255,0.08)' }}>
        <div className="progress-bar h-full" style={{ width: `${progress}%`, background: 'var(--green)' }} />
      </div>

      {/* Arc timer */}
      {autoplay && !loading && (
        <div
          className="absolute bottom-5 left-1/2 z-30 pointer-events-none"
          style={{ transform: 'translateX(-50%)', opacity: barVisible ? 1 : 0, transition: 'opacity 0.3s' }}
        >
          <svg width="36" height="36" viewBox="0 0 36 36" style={{ transform: 'rotate(-90deg)' }}>
            <circle cx="18" cy="18" r="14" fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth="2" />
            <circle
              className="arc-circle"
              cx="18" cy="18" r="14"
              fill="none"
              stroke="var(--green)"
              strokeWidth="2"
              strokeLinecap="round"
              style={{ strokeDashoffset: arcOffset }}
            />
          </svg>
        </div>
      )}
    </div>
  );
}

function CanvasDisplay({
  canvas,
  transitioning,
  visible,
}: {
  canvas: HTMLCanvasElement | null;
  transitioning: boolean;
  visible: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !canvas) return;
    while (el.firstChild) el.removeChild(el.firstChild);
    canvas.style.cssText = `
      max-width: 100vw;
      max-height: 100vh;
      width: 100vw;
      height: 100vh;
      object-fit: contain;
      display: block;
    `;
    el.appendChild(canvas);
  }, [canvas]);

  return (
    <div
      ref={ref}
      className="absolute inset-0 flex items-center justify-center"
      style={{
        opacity: visible ? (transitioning ? 0 : 1) : 0,
        transition: 'opacity 600ms ease',
        background: '#000',
      }}
    />
  );
}

function sleep(ms: number) {
  return new Promise<void>(r => setTimeout(r, ms));
}
