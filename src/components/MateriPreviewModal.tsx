import { useEffect, useState } from 'react';
import {
  Download,
  ExternalLink,
  FileText,
  Loader2,
  RefreshCw,
  X,
} from 'lucide-react';

export interface MateriPreviewTarget {
  url: string;
  nama?: string | null;
  tipe?: string | null;
  judulKegiatan?: string;
}

export interface MateriPreviewModalProps {
  target: MateriPreviewTarget | null;
  onClose: () => void;
}

function getExt(target: MateriPreviewTarget): string {
  if (target.tipe) return target.tipe.trim().toLowerCase();
  const source = target.nama || target.url;
  const clean = source.split('?')[0];
  const parts = clean.split('.');
  return parts.length > 1 ? parts.pop()!.toLowerCase() : '';
}

export function MateriPreviewModal({
  target,
  onClose,
}: MateriPreviewModalProps) {
  const [viewerMode, setViewerMode] = useState<'primary' | 'google'>('primary');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!target) return;
    // Microsoft Office Online Viewer jauh lebih presisi & full-width di HP maupun desktop
    setViewerMode('primary');
    setLoading(true);
  }, [target?.url]);

  useEffect(() => {
    if (!target) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [target, onClose]);

  if (!target) return null;

  const ext = getExt(target);
  const isImage = ['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext);
  const isPdf = ext === 'pdf';
  const isOffice = ['ppt', 'pptx', 'doc', 'docx', 'xls', 'xlsx'].includes(ext);
  const displayName = target.nama || 'Materi Kegiatan';

  const iframeSrc = isPdf
    ? viewerMode === 'google'
      ? `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(target.url)}`
      : target.url
    : isOffice
      ? viewerMode === 'google'
        ? `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(target.url)}`
        : `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(target.url)}`
      : '';

  const toggleViewer = () => {
    setLoading(true);
    setViewerMode((prev) => (prev === 'primary' ? 'google' : 'primary'));
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/70 sm:p-5 sm:backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Pratinjau ${displayName}`}
        onClick={(e) => e.stopPropagation()}
        className="flex h-[100dvh] w-full flex-col overflow-hidden bg-white sm:h-[90vh] sm:max-w-5xl sm:rounded-3xl sm:border sm:border-slate-200/80 sm:shadow-2xl"
      >
        {/* Compact Responsive Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200/80 bg-white px-3 py-2.5 sm:px-5 sm:py-3">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <div className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-navy-soft text-navy sm:flex">
              <FileText className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <h2 className="truncate text-sm font-extrabold text-navy sm:text-base">
                  {displayName}
                </h2>
                {ext && (
                  <span className="shrink-0 rounded bg-gold-soft px-1.5 py-0.5 text-[10px] font-bold uppercase text-gold-dark border border-gold/30">
                    {ext}
                  </span>
                )}
              </div>
              {target.judulKegiatan && (
                <p className="truncate text-[11px] text-slate-500">
                  {target.judulKegiatan}
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {(isPdf || isOffice) && (
              <button
                type="button"
                onClick={toggleViewer}
                title={
                  viewerMode === 'google'
                    ? 'Ganti ke Viewer Utama'
                    : 'Ganti ke Google Viewer'
                }
                aria-label="Ganti mode viewer"
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-700 hover:border-navy/30 hover:text-navy transition-colors sm:px-2.5"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span className="hidden md:inline">
                  {viewerMode === 'google' ? 'Viewer Utama' : 'Google Viewer'}
                </span>
              </button>
            )}

            <a
              href={target.url}
              download={target.nama || undefined}
              target="_blank"
              rel="noopener noreferrer"
              title="Unduh file materi"
              className="btn-gold h-9 px-2.5 py-0 text-xs sm:px-3"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Unduh</span>
            </a>

            <a
              href={target.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Buka di tab baru"
              title="Buka di tab baru"
              className="hidden h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:border-navy/30 hover:text-navy transition-colors sm:inline-flex"
            >
              <ExternalLink className="h-4 w-4" />
            </a>

            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pratinjau materi"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:border-red-200 hover:bg-red-50 hover:text-red-600 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Viewer Body */}
        <div className="relative flex-1 overflow-hidden bg-slate-100">
          {isImage ? (
            <div className="flex h-full w-full items-center justify-center overflow-auto p-3 sm:p-5">
              <img
                src={target.url}
                alt={displayName}
                className="max-h-full max-w-full rounded-xl object-contain shadow-sm"
              />
            </div>
          ) : iframeSrc ? (
            <>
              {loading && (
                <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-slate-100/95">
                  <Loader2 className="h-7 w-7 animate-spin text-navy" />
                  <p className="text-xs font-semibold text-slate-600">
                    Memuat pratinjau materi...
                  </p>
                </div>
              )}
              <iframe
                key={iframeSrc}
                src={iframeSrc}
                title={`Pratinjau ${displayName}`}
                onLoad={() => setLoading(false)}
                allowFullScreen
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  display: 'block',
                  border: 0,
                }}
                className="bg-white"
              />
            </>
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-navy shadow-sm">
                <FileText className="h-7 w-7" />
              </div>
              <p className="text-sm font-bold text-navy">{displayName}</p>
              <p className="max-w-sm text-xs text-slate-500">
                Pratinjau langsung belum tersedia untuk format file ini. Silakan
                unduh atau buka di tab baru.
              </p>
              <a
                href={target.url}
                download={target.nama || undefined}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-navy mt-1"
              >
                <Download className="h-4 w-4" />
                <span>Unduh File</span>
              </a>
            </div>
          )}
        </div>

        {/* Slim Mobile Helper Footer */}
        {(isPdf || isOffice) && (
          <div className="flex shrink-0 items-center justify-between gap-2 border-t border-slate-200/80 bg-slate-50 px-3 py-2 text-[11px] text-slate-500 sm:hidden">
            <span>Tampilan kosong?</span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={toggleViewer}
                className="font-bold text-navy"
              >
                Ganti Viewer
              </button>
              <a
                href={target.url}
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-gold-dark"
              >
                Buka Tab Baru
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default MateriPreviewModal;
