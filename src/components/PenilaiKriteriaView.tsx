import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  CheckCircle2,
  HandCoins,
  HeartHandshake,
  Loader2,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Star,
  Users,
} from 'lucide-react';
import { callApi, ApiError } from '../lib/api';
import type { KriteriaPenilaiKey, PenilaiKriteriaData } from '../lib/types';
import { useToast } from './Toast';

export interface PenilaiKriteriaViewProps {
  token: string;
}

type FilterStatus = 'semua' | 'belum' | 'selesai';

interface KriteriaConfig {
  key: KriteriaPenilaiKey;
  label: string;
  deskripsi: string;
  icon: typeof ShieldCheck;
}

const KRITERIA_PENILAI: KriteriaConfig[] = [
  {
    key: 'integritas',
    label: 'Integritas',
    deskripsi: 'Kejujuran, tanggung jawab, dan konsistensi sikap.',
    icon: ShieldCheck,
  },
  {
    key: 'loyalitas',
    label: 'Loyalitas',
    deskripsi: 'Komitmen terhadap organisasi dan kebersamaan angkatan.',
    icon: Award,
  },
  {
    key: 'kontribusi',
    label: 'Kontribusi',
    deskripsi: 'Inisiatif nyata dan peran aktif dalam setiap agenda.',
    icon: HandCoins,
  },
  {
    key: 'solidaritas',
    label: 'Solidaritas',
    deskripsi: 'Kepedulian, kerja sama tim, dan dukungan antaranggota.',
    icon: HeartHandshake,
  },
];

export function PenilaiKriteriaView({ token }: PenilaiKriteriaViewProps) {
  const toast = useToast();
  const [data, setData] = useState<PenilaiKriteriaData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('semua');
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [savedKey, setSavedKey] = useState<string | null>(null);
  const [resettingNim, setResettingNim] = useState<string | null>(null);
  const [catatanDraft, setCatatanDraft] = useState<Record<string, string>>({});
  const [savingCatatanNim, setSavingCatatanNim] = useState<string | null>(null);
  const [savedCatatanNim, setSavedCatatanNim] = useState<string | null>(null);

  const syncDrafts = (res: PenilaiKriteriaData) => {
    setCatatanDraft((prev) => {
      const next = { ...prev };
      for (const a of res.anggota) {
        if (next[a.nim] === undefined) {
          next[a.nim] = a.catatan ?? '';
        }
      }
      return next;
    });
  };

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await callApi('penilai', { token });
      setData(res);
      const initialDrafts: Record<string, string> = {};
      for (const a of res.anggota) {
        initialDrafts[a.nim] = a.catatan ?? '';
      }
      setCatatanDraft(initialDrafts);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Tautan penilaian khusus tidak valid atau gagal memuat data.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const countFilled = (nilai: Partial<Record<KriteriaPenilaiKey, number | null>>) =>
    KRITERIA_PENILAI.filter(
      (k) => typeof nilai[k.key] === 'number' && (nilai[k.key] ?? 0) >= 1
    ).length;

  const filteredAnggota = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.anggota.filter((a) => {
      const matchQuery =
        !q ||
        a.nama.toLowerCase().includes(q) ||
        a.nim.toLowerCase().includes(q);
      const filled = countFilled(a.nilai);
      const matchStatus =
        filterStatus === 'semua' ||
        (filterStatus === 'selesai' && filled === 4) ||
        (filterStatus === 'belum' && filled < 4);
      return matchQuery && matchStatus;
    });
  }, [data, search, filterStatus]);

  const handleRate = async (
    nim: string,
    nama: string,
    kriteria: KriteriaPenilaiKey,
    bintang: number
  ) => {
    const cellKey = `${nim}:${kriteria}`;
    setSavingKey(cellKey);
    setSavedKey(null);
    try {
      const res = await callApi('nilaiKriteria', {
        token,
        nim,
        kriteria,
        bintang,
      });
      setData(res);
      syncDrafts(res);
      setSavedKey(cellKey);
      toast.success(`${kriteria} (${bintang}/5) untuk ${nama} tersimpan.`);
      window.setTimeout(() => {
        setSavedKey((curr) => (curr === cellKey ? null : curr));
      }, 1800);
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : 'Gagal menyimpan penilaian kriteria.'
      );
    } finally {
      setSavingKey(null);
    }
  };

  const handleResetMember = async (nim: string, nama: string) => {
    setResettingNim(nim);
    try {
      const res = await callApi('resetNilaiKriteria', { token, nim });
      setData(res);
      syncDrafts(res);
      toast.info(`Seluruh nilai kriteria ${nama} direset.`);
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : 'Gagal mereset nilai anggota.'
      );
    } finally {
      setResettingNim(null);
    }
  };

  const handleSaveCatatan = async (nim: string, nama: string) => {
    const catatan = (catatanDraft[nim] ?? '').trim();
    setSavingCatatanNim(nim);
    setSavedCatatanNim(null);
    try {
      const res = await callApi('catatanPenilai', { token, nim, catatan });
      setData(res);
      setCatatanDraft((prev) => ({ ...prev, [nim]: catatan }));
      setSavedCatatanNim(nim);
      toast.success(`Catatan untuk ${nama} tersimpan.`);
      window.setTimeout(() => {
        setSavedCatatanNim((curr) => (curr === nim ? null : curr));
      }, 2000);
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'Gagal menyimpan catatan.'
      );
    } finally {
      setSavingCatatanNim(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-4">
        <Loader2 className="w-8 h-8 animate-spin text-navy mb-3" />
        <p className="text-sm font-medium text-slate-600">
          Memuat lembar penilaian kriteria...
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
          <h1 className="text-lg font-bold text-navy">Tautan Tidak Valid</h1>
          <p className="text-sm text-slate-600 mt-1.5">
            {error ?? 'Tautan penilai sudah dinonaktifkan atau tidak ditemukan.'}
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

  const peranLabel =
    data.penilai.peran === 'ketua' ? 'Ketua Angkatan' : 'Pengurus Angkatan';

  const totalAnggota = data.anggota.length;
  const anggotaSelesai = data.anggota.filter(
    (a) => countFilled(a.nilai) === 4
  ).length;
  const anggotaBelum = totalAnggota - anggotaSelesai;
  const progressPct =
    totalAnggota > 0 ? Math.round((anggotaSelesai / totalAnggota) * 100) : 0;

  return (
    <div className="min-h-screen pb-14">
      <header className="sticky top-0 z-20 bg-white/90 backdrop-blur border-b border-slate-200/80">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/logo-arthavira.png"
              alt="Logo Arthavira XV"
              className="w-9 h-9 rounded-xl object-contain bg-slate-50 border border-slate-200/70 p-1 shrink-0"
            />
            <div className="min-w-0">
              <p className="text-sm font-bold text-navy truncate">
                Penilaian {peranLabel}
              </p>
              <p className="text-xs text-slate-500 truncate">
                {data.penilai.label} &middot; Periode {data.penilai.periode}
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

      <main className="max-w-4xl mx-auto px-4 pt-6 space-y-5">
        {/* Role Header + Progress Bar */}
        <section className="rounded-3xl bg-navy text-white p-5 sm:p-6 shadow-elevated space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-gold/20 border border-gold/40 px-3 py-1 text-xs font-semibold text-gold-light mb-2.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                {peranLabel}
              </span>
              <h1 className="text-xl sm:text-2xl font-extrabold">
                {data.penilai.label}
              </h1>
              <p className="text-xs sm:text-sm text-slate-200 mt-1">
                Periode {data.penilai.periode} &middot; Beri nilai 1–5 bintang
                untuk 4 kriteria &amp; catatan singkat opsional.
              </p>
            </div>

            <div className="rounded-2xl bg-white/10 border border-white/15 px-4 py-3 sm:text-right shrink-0">
              <p className="text-[11px] uppercase tracking-wider text-slate-200">
                Anggota Selesai
              </p>
              <p className="text-xl font-extrabold text-gold mt-0.5">
                {anggotaSelesai}
                <span className="text-sm font-medium text-slate-300">
                  /{totalAnggota}
                </span>
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-200">
              <span>Progres keseluruhan</span>
              <span className="font-bold text-gold-light">{progressPct}%</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-gold transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </section>

        {/* Search & Filter */}
        <div className="space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama atau NIM anggota..."
              className="input-field pl-10 bg-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { key: 'semua', label: `Semua (${totalAnggota})` },
                { key: 'belum', label: `Belum Selesai (${anggotaBelum})` },
                { key: 'selesai', label: `Selesai (${anggotaSelesai})` },
              ] as const
            ).map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilterStatus(f.key)}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  filterStatus === f.key
                    ? 'border-navy bg-navy text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-navy/30 hover:text-navy'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Member Cards */}
        {filteredAnggota.length === 0 ? (
          <div className="card-surface p-8 text-center">
            <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">
              Anggota tidak ditemukan.
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Coba ubah kata kunci pencarian atau filter status Anda.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredAnggota.map((anggota) => {
              const filledCount = countFilled(anggota.nilai);
              const isResetting = resettingNim === anggota.nim;
              const isSavingNote = savingCatatanNim === anggota.nim;
              const isSavedNote = savedCatatanNim === anggota.nim;
              const draftVal = catatanDraft[anggota.nim] ?? '';
              const isNoteDirty = draftVal.trim() !== (anggota.catatan ?? '').trim();

              return (
                <article key={anggota.nim} className="card-surface p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-3 pb-3.5 mb-3.5 border-b border-slate-100">
                    <div className="min-w-0">
                      <h2 className="text-base font-bold text-navy truncate">
                        {anggota.nama}
                      </h2>
                      <p className="text-xs text-slate-500">{anggota.nim}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {filledCount > 0 && (
                        <button
                          type="button"
                          disabled={isResetting}
                          onClick={() => void handleResetMember(anggota.nim, anggota.nama)}
                          title="Reset semua nilai kriteria anggota ini"
                          aria-label={`Reset nilai ${anggota.nama}`}
                          className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600 transition-colors disabled:opacity-50"
                        >
                          {isResetting ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <RotateCcw className="w-3 h-3" />
                          )}
                          <span className="hidden sm:inline">Reset</span>
                        </button>
                      )}
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                          filledCount === 4
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            : 'bg-slate-100 border-slate-200 text-slate-600'
                        }`}
                      >
                        {filledCount}/4 kriteria
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {KRITERIA_PENILAI.map((kriteria) => {
                      const Icon = kriteria.icon;
                      const cellKey = `${anggota.nim}:${kriteria.key}`;
                      const isSaving = savingKey === cellKey;
                      const isSaved = savedKey === cellKey;
                      const current = anggota.nilai[kriteria.key] ?? 0;

                      return (
                        <div
                          key={kriteria.key}
                          className="rounded-xl border border-slate-200/75 bg-slate-50/70 p-3 flex flex-col gap-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <Icon className="w-4 h-4 text-navy shrink-0" />
                              <span className="text-xs font-bold text-navy truncate">
                                {kriteria.label}
                              </span>
                            </div>
                            <span className="text-[11px] font-semibold text-slate-500 shrink-0">
                              {isSaving ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin text-navy" />
                              ) : isSaved ? (
                                <span className="inline-flex items-center gap-1 text-emerald-700">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  Tersimpan
                                </span>
                              ) : current > 0 ? (
                                `${current}/5`
                              ) : (
                                'Belum'
                              )}
                            </span>
                          </div>

                          <div className="flex items-center gap-1">
                            {[1, 2, 3, 4, 5].map((value) => {
                              const active = value <= current;
                              return (
                                <button
                                  key={value}
                                  type="button"
                                  disabled={isSaving}
                                  onClick={() =>
                                    void handleRate(
                                      anggota.nim,
                                      anggota.nama,
                                      kriteria.key,
                                      value
                                    )
                                  }
                                  aria-label={`${kriteria.label} ${value} bintang untuk ${anggota.nama}`}
                                  className={`p-1.5 rounded-lg transition-transform active:scale-95 disabled:opacity-50 ${
                                    active
                                      ? 'bg-gold-soft text-gold-dark'
                                      : 'bg-white border border-slate-200/80 text-slate-300 hover:text-gold-dark hover:border-gold/40'
                                  }`}
                                >
                                  <Star
                                    className={`w-4 h-4 ${
                                      active ? 'fill-gold text-gold' : ''
                                    }`}
                                  />
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Catatan Singkat Penilai (Opsional) */}
                  <div className="mt-3.5 pt-3.5 border-t border-slate-100">
                    <label
                      htmlFor={`catatan-${anggota.nim}`}
                      className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 mb-1.5"
                    >
                      <MessageSquare className="w-3.5 h-3.5 text-navy" />
                      <span>Catatan Singkat (Opsional)</span>
                      {isSavedNote && (
                        <span className="ml-auto inline-flex items-center gap-1 text-emerald-700 font-semibold">
                          <CheckCircle2 className="w-3 h-3" />
                          Tersimpan
                        </span>
                      )}
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        id={`catatan-${anggota.nim}`}
                        type="text"
                        maxLength={300}
                        value={draftVal}
                        onChange={(e) =>
                          setCatatanDraft((prev) => ({
                            ...prev,
                            [anggota.nim]: e.target.value,
                          }))
                        }
                        placeholder="Alasan singkat penilaian (opsional)..."
                        className="input-field py-2 text-xs bg-white"
                      />
                      <button
                        type="button"
                        disabled={isSavingNote || !isNoteDirty}
                        onClick={() => void handleSaveCatatan(anggota.nim, anggota.nama)}
                        className="btn-navy py-2 px-3.5 text-xs shrink-0 disabled:opacity-40"
                      >
                        {isSavingNote ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Save className="w-3.5 h-3.5" />
                        )}
                        <span>Simpan Catatan</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

export default PenilaiKriteriaView;
