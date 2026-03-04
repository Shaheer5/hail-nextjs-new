'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

const TOTAL_PAGES = 35;
const PDF_PATH = '/ramadan_doc.pdf';

export default function HomePage() {
  const router = useRouter();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [previewReady, setPreviewReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function renderPreview() {
      try {
        const pdfjsLib = (await import('pdfjs-dist')).default;
        pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js`;

        const pdf = await pdfjsLib.getDocument(PDF_PATH).promise;
        if (cancelled) return;

        const page = await pdf.getPage(1);
        if (cancelled || !canvasRef.current) return;

        const viewport = page.getViewport({ scale: 1 });
        const scale = 900 / viewport.width;
        const scaled = page.getViewport({ scale });

        const canvas = canvasRef.current;
        canvas.width = scaled.width;
        canvas.height = scaled.height;
        await page.render({ canvasContext: canvas.getContext('2d')!, viewport: scaled }).promise;
        if (!cancelled) setPreviewReady(true);
      } catch (e) {
        console.error('Preview render failed:', e);
      } finally {
        if (!cancelled) setLoaded(true);
      }
    }

    renderPreview();
    return () => { cancelled = true; };
  }, []);

  const openViewer = () => router.push('/viewer');

  return (
    <main
      className="relative w-screen h-screen flex items-center justify-center overflow-auto"
      style={{ background: 'var(--bg-deep)' }}
    >
      {/* Mesh background */}
      <div
        className="fixed inset-0 pointer-events-none mesh-bg"
        style={{
          background: `
            radial-gradient(ellipse 80% 60% at 20% 50%, rgba(46,204,113,0.07) 0%, transparent 60%),
            radial-gradient(ellipse 60% 80% at 80% 20%, rgba(26,138,74,0.06) 0%, transparent 60%),
            radial-gradient(ellipse 40% 40% at 60% 80%, rgba(46,204,113,0.04) 0%, transparent 50%)
          `,
        }}
      />

      <div className="relative w-full max-w-[860px] px-6 py-10 flex flex-col items-center gap-10">
        {/* Header */}
        <header className="flex flex-col items-center gap-4 text-center">
          <div
            className="inline-flex items-center gap-2 rounded-full px-5 py-1.5 text-xs font-semibold tracking-widest uppercase"
            style={{
              background: 'rgba(46,204,113,0.1)',
              border: '1px solid rgba(46,204,113,0.25)',
              color: 'var(--green)',
            }}
          >
            <span
              className="w-1.5 h-1.5 rounded-full blink"
              style={{ background: 'var(--green)', boxShadow: '0 0 8px var(--green)' }}
            />
            2026 — 2030 | رؤية السعودية
          </div>

          <h1
            className="text-4xl sm:text-5xl font-black leading-tight"
            style={{
              background: 'linear-gradient(135deg, #fff 30%, var(--green) 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text',
            }}
          >
            محفظة برامج أمانة منطقة حائل
          </h1>

          <p className="text-sm sm:text-base max-w-md leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            البرامج التحولية للأمانة 2026–2030 — الإدارة العامة للتميز المؤسسي والحوكمة
          </p>
        </header>

        {/* PDF Card */}
        <article
          className="pdf-card relative w-full max-w-2xl rounded-2xl overflow-hidden cursor-pointer"
          style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border)',
          }}
          onClick={openViewer}
          role="button"
          aria-label="فتح العرض التقديمي"
        >
          {/* Preview */}
          <div
            className="relative w-full overflow-hidden"
            style={{ aspectRatio: '16/9', background: 'linear-gradient(135deg,#0a1a2e,#061020 50%,#081a14)' }}
          >
            <canvas
              ref={canvasRef}
              className="w-full h-full object-cover"
              style={{ display: previewReady ? 'block' : 'none' }}
            />

            {/* Fallback logo when no PDF */}
            {!previewReady && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
                <TriangleLogo />
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  أمانة منطقة حائل
                </p>
              </div>
            )}

            {/* Slide count badge */}
            <div
              className="absolute top-3 right-3 rounded-lg px-2.5 py-1 text-xs font-medium"
              style={{
                background: 'rgba(0,0,0,0.6)',
                backdropFilter: 'blur(8px)',
                border: '1px solid rgba(255,255,255,0.1)',
                color: 'rgba(255,255,255,0.7)',
              }}
            >
              {TOTAL_PAGES} شريحة
            </div>

            {/* Play overlay */}
            <div className="play-overlay absolute inset-0 flex items-center justify-center" style={{ background: 'transparent', transition: 'background 0.3s' }}>
              <div
                className="play-circle flex items-center justify-center rounded-full"
                style={{
                  width: 64,
                  height: 64,
                  background: 'rgba(46,204,113,0.15)',
                  border: '2px solid rgba(46,204,113,0.6)',
                  backdropFilter: 'blur(8px)',
                  opacity: 0,
                  transform: 'scale(0.7)',
                  transition: 'opacity 0.3s ease, transform 0.3s cubic-bezier(.175,.885,.32,1.275)',
                }}
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="var(--green)" style={{ marginRight: -3 }}>
                  <path d="M8 5v14l11-7z" />
                </svg>
              </div>
            </div>
          </div>

          {/* Card footer */}
          <div
            className="flex items-center justify-between px-6 py-5"
            style={{ borderTop: '1px solid var(--border)' }}
          >
            <div>
              <h2 className="text-base font-bold" style={{ color: 'var(--text)' }}>
                البرامج التحولية للأمانة
              </h2>
              <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                {TOTAL_PAGES} شريحة · عرض تقديمي تفاعلي · 2025
              </p>
            </div>

            <button
              className="flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all"
              style={{
                background: 'rgba(46,204,113,0.1)',
                border: '1px solid rgba(46,204,113,0.3)',
                color: 'var(--green)',
              }}
              onClick={(e) => { e.stopPropagation(); openViewer(); }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                <path d="M8 5v14l11-7z" />
              </svg>
              عرض الآن
            </button>
          </div>
        </article>

        {/* Stats */}
        <div className="flex items-center gap-8">
          {[
            { num: '7', label: 'برامج تحولية' },
            null,
            { num: '35', label: 'شريحة' },
            null,
            { num: '2030', label: 'مستهدف الرؤية' },
          ].map((s, i) =>
            s === null ? (
              <div key={i} className="w-px h-10" style={{ background: 'var(--border)' }} />
            ) : (
              <div key={i} className="text-center">
                <div className="text-2xl sm:text-3xl font-black" style={{ color: 'var(--green)', lineHeight: 1 }}>
                  {s.num}
                </div>
                <div className="text-xs mt-1 font-medium" style={{ color: 'var(--text-muted)' }}>
                  {s.label}
                </div>
              </div>
            )
          )}
        </div>
      </div>
    </main>
  );
}

function TriangleLogo() {
  return (
    <div className="grid gap-1.5 opacity-40" style={{ gridTemplateColumns: 'repeat(4,1fr)' }}>
      {Array.from({ length: 12 }).map((_, i) => (
        <span
          key={i}
          className="block"
          style={{
            width: 16,
            height: 16,
            background: 'var(--green)',
            clipPath: 'polygon(50% 0%,100% 100%,0% 100%)',
            opacity: i % 2 === 0 ? 0.6 : 1,
            transform: i % 2 === 0 ? 'scale(0.7)' : 'scale(1)',
          }}
        />
      ))}
    </div>
  );
}
