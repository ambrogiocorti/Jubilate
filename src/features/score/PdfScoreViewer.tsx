import { useEffect, useRef, useState } from 'react';
import { Alert, Spinner } from '../../components/ui/Feedback';

/** Renders every page of a PDF score as stacked images (pdf.js, in the browser). */
export function PdfScoreViewer({ resolveUrl, scale, label }: { resolveUrl: () => Promise<string>; scale: number; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [data, setData] = useState<ArrayBuffer | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');

  useEffect(() => {
    let live = true;
    setState('loading');
    resolveUrl()
      .then((url) => fetch(url))
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); })
      .then((b) => { if (live) setData(b); })
      .catch(() => { if (live) setState('error'); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const el = box.current;
    if (!data || !el) return;
    let cancelled = false;
    (async () => {
      try {
        const pdfjs = await import('pdfjs-dist');
        pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
        const doc = await pdfjs.getDocument({ data: data.slice(0) }).promise;
        const width = el.clientWidth || 800;
        const nodes: HTMLCanvasElement[] = [];
        for (let i = 1; i <= doc.numPages && !cancelled; i++) {
          const page = await doc.getPage(i);
          const base = page.getViewport({ scale: 1 });
          const cssWidth = width * Math.min(1.5, scale / 40);
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const viewport = page.getViewport({ scale: (cssWidth / base.width) * dpr });
          const canvas = document.createElement('canvas');
          canvas.width = Math.floor(viewport.width);
          canvas.height = Math.floor(viewport.height);
          canvas.style.width = `${cssWidth}px`;
          canvas.style.maxWidth = scale > 40 ? 'none' : '100%';
          canvas.style.display = 'block';
          canvas.style.margin = '0 auto var(--space-4)';
          canvas.style.background = '#fff';
          canvas.setAttribute('aria-hidden', 'true');
          await page.render({ canvas, viewport }).promise;
          nodes.push(canvas);
        }
        if (!cancelled) { el.replaceChildren(...nodes); setState('ready'); }
      } catch {
        if (!cancelled) setState('error');
      }
    })();
    return () => { cancelled = true; };
  }, [data, scale]);

  return (
    <div role="img" aria-label={label} style={{ overflowX: 'auto' }}>
      {state === 'loading' && <Spinner label="Caricamento dello spartito…" />}
      {state === 'error' && <Alert tone="danger">Non è stato possibile aprire lo spartito PDF.</Alert>}
      <div ref={box} />
    </div>
  );
}
