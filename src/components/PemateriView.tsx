import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Brain,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Loader2,
  MapPin,
  RefreshCw,
  RotateCcw,
  Star,
  Users,
} from 'lucide-react';
import { callApi, ApiError } from '../lib/api';
import type { PemateriData } from '../lib/types';
import {
  MateriPreviewModal,
  type MateriPreviewTarget,
} from './MateriPreviewModal';
import { useToast } from './Toast';

export interface PemateriViewProps {
  token: string;
}

type StatusFilter = 'semua' | 'belum' | 'sudah';

function formatWaktu(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function PemateriView({ token }: PemateriViewProps) {
  const toast = useToast();
  const [data, setData] = useState<PemateriData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('semua');
  const [savingNim, setSavingNim] = useState<string | null>(null);
  const [savedNim, setSavedNim] = useState<string | null>(null);
  const [materiPreview, setMateriPreview] = useState<MateriPreviewTarget | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await callApi('pemateri', { token });
      setData(res);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Tautan penilaian tidak valid atau gagal memuat data.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const handleRate = async (nim: string, nama: string, bintang: number) => {
    setSavingNim(nim);
    setSavedNim(null);
    try {
      const res = await callApi('nilai', { token, nim, bintang });
      setData(res);
      setSavedNim(nim);
      toast.success(`Nilai ${bintang} bintang untuk ${nama} tersimpan.`);
      window.setTimeout(() => {
        setSavedNim((current) => (current === nim ? null : current));
      }, 2200);
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'Gagal menyimpan nilai bintang.'
      );
    } finally {
      setSavingNim(null);
    }
  };

  const handleReset = async (nim: string, nama: string) => {
    setSavingNim(nim);
    setSavedNim(null);
    try {
      const res = await callApi('resetNilai', { token, nim });
      setData(res);
      toast.info(`Nilai untuk ${nama} dikosongkan.`);
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'Gagal mereset nilai peserta.'
      );
    } finally {
      setSavingNim(null);
    }
  };

  const filteredPeserta = useMemo(() => {
    if (!data) return [];
    if (statusFilter === 'belum') {
      return data.peserta.filter((p) => p.bintang === null);
    }
    if (statusFilter === 'sudah') {
      return data.peserta.filter((p) => p.bintang !== null);
    }
    return data.peserta;
  }, [data, statusFilter]);

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-4">
        <Loader2 className="w-8 h-8 animate-spin text-navy mb-3" />
        <p className="text-sm font-medium text-slate-600">
          Memuat halaman penilaian pemateri...
        </p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4 py-10">
        <div className="card-surface max-w-md w-full p-6 text-center">
          <div className="w-12 h-12 rounded-2xl bg-red-50 border border-red-200 flex items-center justify-center mx-auto mb-3">
            <AlertCircle className="w-6 h-6 text-red-600" />
          </div>
          <h1 className="text-lg font-bold text-navy">Tautan Tidak Dapat Dibuka</h1>
          <p className="text-sm text-slate-600 mt-1.5">
            {error ?? 'Data penilaian tidak ditemukan.'}
          </p>
          <button
            type="button"
            onClick={() => void loadData()}
            className="btn-navy mt-5 w-full"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Coba Muat Ulang</span>
          </button>
        </div>
      </div>
    );
  }

  const totalPeserta = data.peserta.length;
  const sudahDinilai = data.peserta.filter((p) => p.bintang !== null).length;
  const belumDinilai = totalPeserta - sudahDinilai;
  const progressPct =
    totalPeserta > 0 ? Math.round((sudahDinilai / totalPeserta) * 100) : 0;

  return (
    <div className="min-h-screen pb-14">
      <header className="sticky top-0 z-20 bg-white/90 backdrop-blur border-b border-slate-200/80">
        <div className="max-w-3xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/logo-arthavira.png"
              alt="Logo Arthavira XV"
              className="w-9 h-9 rounded-xl object-contain bg-slate-50 border border-slate-200/70 p-1 shrink-0"
            />
            <div className="min-w-0">
              <p className="text-sm font-bold text-navy truncate">
                Penilaian Pemateri
              </p>
              <p className="text-xs text-slate-500 truncate">
                Kriteria Intelektualitas &middot; Arthavira XV
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 h-9 text-xs font-semibold text-slate-700 hover:text-navy hover:border-navy/30 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Muat ulang</span>
          </button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-6 space-y-5">
        {/* Kegiatan Card */}
        <section className="rounded-3xl bg-navy text-white p-5 sm:p-6 shadow-elevated">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-gold/20 border border-gold/40 px-3 py-1 text-xs font-semibold text-gold-light mb-3">
            <Brain className="w-3.5 h-3.5" />
            <span>{data.kegiatan.jenis} &middot; Periode {data.kegiatan.periode}</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold">
            {data.kegiatan.judul}
          </h1>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs sm:text-sm text-slate-200">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-gold" />
              {formatWaktu(data.kegiatan.waktu)}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-gold" />
              {data.kegiatan.tempat}
            </span>
          </div>

          {(data.kegiatan.materi_url || data.kegiatan.maps_url) && (
            <div className="mt-3 flex flex-wrap gap-2">
              {data.kegiatan.materi_url && (
                <button
                  type="button"
                  onClick={() =>
                    setMateriPreview({
                      url: data.kegiatan.materi_url!,
                      nama: data.kegiatan.materi_nama,
                      tipe: data.kegiatan.materi_tipe,
                      judulKegiatan: data.kegiatan.judul,
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20 transition-colors"
                >
                  <FileText className="w-3.5 h-3.5 text-gold" />
                  <span className="max-w-[200px] truncate">
                    {data.kegiatan.materi_nama ?? 'Lihat Materi'}
                  </span>
                </button>
              )}
              {data.kegiatan.maps_url && (
                <a
                  href={data.kegiatan.maps_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-gold/40 bg-gold/15 px-3 py-1.5 text-xs font-semibold text-gold-light hover:bg-gold/25 transition-colors"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>Buka Lokasi Maps</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          )}

          <div className="mt-4 pt-4 border-t border-white/10 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 text-slate-200">
                <Users className="w-4 h-4 text-gold-light" />
                Progres Penilaian ({sudahDinilai}/{totalPeserta})
              </span>
              <span className="font-bold text-gold-light">{progressPct}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-gold transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </section>

        {/* Filter Chips */}
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { key: 'semua', label: `Semua (${totalPeserta})` },
              { key: 'belum', label: `Belum Dinilai (${belumDinilai})` },
              { key: 'sudah', label: `Sudah Dinilai (${sudahDinilai})` },
            ] as const
          ).map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setStatusFilter(f.key)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                statusFilter === f.key
                  ? 'border-navy bg-navy text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-navy/30 hover:text-navy'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Participants List */}
        {filteredPeserta.length === 0 ? (
          <div className="card-surface p-8 text-center">
            <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">
              {totalPeserta === 0
                ? 'Belum ada peserta yang melakukan presensi.'
                : 'Tidak ada peserta pada filter ini.'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {totalPeserta === 0
                ? 'Tekan tombol Muat ulang setelah peserta mulai hadir.'
                : 'Pilih filter "Semua" untuk melihat seluruh peserta hadir.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredPeserta.map((peserta, idx) => {
              const isSaving = savingNim === peserta.nim;
              const isSaved = savedNim === peserta.nim;
              const current = peserta.bintang ?? 0;

              return (
                <article
                  key={peserta.nim}
                  className="card-surface p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-navy-soft text-navy text-xs font-bold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-sm font-bold text-navy truncate">
                        {peserta.nama}
                      </h2>
                      <p className="text-xs text-slate-500">{peserta.nim}</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-2">
                    <div
                      className="flex items-center gap-1"
                      role="group"
                      aria-label={`Nilai Intelektualitas untuk ${peserta.nama}`}
                    >
                      {[1, 2, 3, 4, 5].map((value) => {
                        const active = value <= current;
                        return (
                          <button
                            key={value}
                            type="button"
                            disabled={isSaving}
                            onClick={() => void handleRate(peserta.nim, peserta.nama, value)}
                            aria-label={`${value} bintang`}
                            className={`p-1.5 rounded-lg transition-transform active:scale-95 disabled:opacity-50 ${
                              active
                                ? 'bg-gold-soft text-gold-dark'
                                : 'bg-slate-100 text-slate-400 hover:bg-slate-200/80 hover:text-gold-dark'
                            }`}
                          >
                            <Star
                              className={`w-5 h-5 ${
                                active ? 'fill-gold text-gold' : ''
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>

                    {current > 0 && (
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => void handleReset(peserta.nim, peserta.nama)}
                        title="Reset nilai peserta"
                        aria-label={`Reset nilai ${peserta.nama}`}
                        className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-400 hover:text-red-600 hover:border-red-200 transition-colors disabled:opacity-50"
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>
                    )}

                    <div className="w-16 text-right shrink-0">
                      {isSaving ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        </span>
                      ) : isSaved ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Simpan
                        </span>
                      ) : (
                        <span className="text-xs font-bold text-navy">
                          {current > 0 ? `${current}/5` : 'Belum'}
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      <MateriPreviewModal
        target={materiPreview}
        onClose={() => setMateriPreview(null)}
      />
    </div>
  );
}

export default PemateriView;
