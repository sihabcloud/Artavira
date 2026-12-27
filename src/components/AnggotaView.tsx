import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  CalendarCheck,
  Camera,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  Flame,
  History,
  KeyRound,
  LayoutDashboard,
  Loader2,
  LogOut,
  MapPin,
  Menu,
  RefreshCw,
  Search,
  Star,
  Target,
  Trophy,
  UserCheck,
  X,
} from 'lucide-react';
import { callApi, ApiError } from '../lib/api';
import {
  KRITERIA_META,
  type AnggotaData,
  type JenisKegiatan,
  type KegiatanAnggota,
} from '../lib/types';
import { Leaderboard } from './Leaderboard';
import { OtpCodeInput } from './OtpCodeInput';
import { InstallPwaButton } from './InstallPwaBanner';
import { PushNotificationButton } from './PushNotificationButton';
import { AvatarPickerModal } from './AvatarPickerModal';
import {
  MateriPreviewModal,
  type MateriPreviewTarget,
} from './MateriPreviewModal';
import { useToast } from './Toast';

export interface AnggotaViewProps {
  nim: string;
  pin: string;
  data: AnggotaData;
  onDataUpdate: (next: AnggotaData) => void;
  onPinChanged?: (newPin: string) => void;
  onLogout: () => void;
}

type AnggotaMenuKey = 'beranda' | 'kegiatan' | 'peringkat' | 'profil';
type StatusFilter = 'semua' | 'hadir' | 'belum' | 'ditutup';

const MENU_ITEMS: Array<{
  key: AnggotaMenuKey;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
}> = [
  { key: 'beranda', label: 'Beranda', shortLabel: 'Beranda', icon: LayoutDashboard },
  { key: 'kegiatan', label: 'Kegiatan', shortLabel: 'Kegiatan', icon: CalendarCheck },
  { key: 'peringkat', label: 'Peringkat', shortLabel: 'Peringkat', icon: Trophy },
  { key: 'profil', label: 'Profil & Riwayat', shortLabel: 'Profil', icon: History },
];

function formatWaktu(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getInitials(nama: string): string {
  const parts = nama.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function jenisBadgeClass(jenis: KegiatanAnggota['jenis']): string {
  switch (jenis) {
    case 'Proker':
      return 'bg-gold-soft text-gold-dark border-gold/30';
    case 'Kajian':
      return 'bg-navy-soft text-navy border-navy/15';
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200';
  }
}

export function AnggotaView({
  nim,
  pin,
  data,
  onDataUpdate,
  onPinChanged,
  onLogout,
}: AnggotaViewProps) {
  const toast = useToast();
  const [activeMenu, setActiveMenu] = useState<AnggotaMenuKey>('beranda');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [avatarPickerOpen, setAvatarPickerOpen] = useState(false);
  const [materiPreview, setMateriPreview] = useState<MateriPreviewTarget | null>(null);
  const [kodeMap, setKodeMap] = useState<Record<string, string>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const lastSyncRef = useRef<number>(0);

  // Auto-refresh saat PWA dibuka atau kembali ke layar depan agar kegiatan baru langsung muncul
  useEffect(() => {
    const syncSilent = async () => {
      const now = Date.now();
      if (now - lastSyncRef.current < 4000) return;
      lastSyncRef.current = now;
      try {
        const next = await callApi('masuk', { nim, pin });
        onDataUpdate(next);
      } catch {
        // Diamkan error latar belakang agar tidak mengganggu tampilan saat offline sesaat
      }
    };

    void syncSilent();

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void syncSilent();
      }
    };
    const onFocus = () => {
      void syncSilent();
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onFocus);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onFocus);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nim, pin]);

  // Filter & Search kegiatan
  const [searchQuery, setSearchQuery] = useState('');
  const [jenisFilter, setJenisFilter] = useState<'semua' | JenisKegiatan>('semua');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('semua');

  // Ganti PIN state
  const [pinLama, setPinLama] = useState('');
  const [pinBaru, setPinBaru] = useState('');
  const [pinKonfirmasi, setPinKonfirmasi] = useState('');
  const [changingPin, setChangingPin] = useState(false);

  const stats = data.stats_saya;
  const kegiatanTerbuka = data.kegiatan.filter((k) => k.buka);
  const currentTitle =
    MENU_ITEMS.find((m) => m.key === activeMenu)?.label ?? 'Beranda';

  const filteredKegiatan = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.kegiatan.filter((k) => {
      const matchQuery =
        !q ||
        k.judul.toLowerCase().includes(q) ||
        k.tempat.toLowerCase().includes(q);
      const matchJenis = jenisFilter === 'semua' || k.jenis === jenisFilter;
      const matchStatus =
        statusFilter === 'semua' ||
        (statusFilter === 'hadir' && k.sudah_hadir) ||
        (statusFilter === 'belum' && !k.sudah_hadir && k.buka) ||
        (statusFilter === 'ditutup' && !k.buka);
      return matchQuery && matchJenis && matchStatus;
    });
  }, [data.kegiatan, searchQuery, jenisFilter, statusFilter]);

  const handleSelectMenu = (key: AnggotaMenuKey) => {
    setActiveMenu(key);
    setDrawerOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const next = await callApi('masuk', { nim, pin });
      onDataUpdate(next);
      toast.info('Data terbaru berhasil dimuat.');
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : 'Gagal memuat ulang data. Coba lagi.'
      );
    } finally {
      setRefreshing(false);
    }
  };

  const handleAbsen = async (k: KegiatanAnggota, overrideKode?: string) => {
    const kode = (overrideKode ?? kodeMap[k.id] ?? '').trim();
    if (!/^\d{4}$/.test(kode)) {
      toast.error(`Masukkan kode presensi 4 digit untuk "${k.judul}".`);
      return;
    }

    setSubmittingId(k.id);
    try {
      const next = await callApi('absen', { nim, pin, id: k.id, kode });
      onDataUpdate(next);
      setKodeMap((prev) => ({ ...prev, [k.id]: '' }));
      toast.success(`Presensi untuk "${k.judul}" berhasil dicatat.`);
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : 'Kode presensi tidak valid atau gagal disimpan.'
      );
    } finally {
      setSubmittingId(null);
    }
  };

  const handleGantiPin = async (e: FormEvent) => {
    e.preventDefault();
    const lama = pinLama.trim();
    const baru = pinBaru.trim();
    const konf = pinKonfirmasi.trim();

    if (!/^\d{4,12}$/.test(lama)) {
      toast.error('Masukkan PIN lama Anda (minimal 4 digit angka).');
      return;
    }
    if (!/^\d{4,12}$/.test(baru)) {
      toast.error('PIN baru wajib berupa 4 sampai 12 digit angka.');
      return;
    }
    if (baru !== konf) {
      toast.error('Konfirmasi PIN baru tidak cocok.');
      return;
    }
    if (baru === lama) {
      toast.error('PIN baru harus berbeda dari PIN lama.');
      return;
    }

    setChangingPin(true);
    try {
      await callApi('gantiPin', { nim, pin_lama: lama, pin_baru: baru });
      onPinChanged?.(baru);
      setPinLama('');
      setPinBaru('');
      setPinKonfirmasi('');
      toast.success('PIN berhasil diperbarui dan langsung aktif.');
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'Gagal memperbarui PIN.'
      );
    } finally {
      setChangingPin(false);
    }
  };

  const renderKegiatanCard = (k: KegiatanAnggota) => {
    const isBusy = submittingId === k.id;
    const kodeVal = kodeMap[k.id] ?? '';
    return (
      <article key={k.id} className="card-surface p-4 sm:p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${jenisBadgeClass(
                  k.jenis
                )}`}
              >
                {k.jenis}
              </span>
              {k.sudah_hadir ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                  <CheckCircle2 className="w-3 h-3" />
                  Sudah hadir
                </span>
              ) : k.buka ? (
                <span className="inline-flex items-center rounded-full bg-gold-soft border border-gold/30 px-2.5 py-0.5 text-[11px] font-semibold text-gold-dark">
                  Presensi dibuka
                </span>
              ) : (
                <span className="inline-flex items-center rounded-full bg-slate-100 border border-slate-200 px-2.5 py-0.5 text-[11px] font-semibold text-slate-500">
                  Ditutup
                </span>
              )}
            </div>

            <h3 className="text-base font-bold text-navy">{k.judul}</h3>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-slate-400" />
                {formatWaktu(k.waktu)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                {k.tempat}
              </span>
            </div>

            {(k.materi_url || k.maps_url) && (
              <div className="flex flex-wrap items-center gap-2 pt-1.5">
                {k.materi_url && (
                  <button
                    type="button"
                    onClick={() =>
                      setMateriPreview({
                        url: k.materi_url!,
                        nama: k.materi_nama,
                        tipe: k.materi_tipe,
                        judulKegiatan: k.judul,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-navy/20 bg-navy-soft/70 px-3 py-1.5 text-xs font-semibold text-navy transition-colors hover:bg-navy hover:text-white"
                  >
                    <FileText className="h-3.5 w-3.5 shrink-0" />
                    <span className="max-w-[180px] truncate">
                      {k.materi_nama ? `Lihat Materi: ${k.materi_nama}` : 'Lihat Materi'}
                    </span>
                    {k.materi_tipe && (
                      <span className="rounded bg-white/80 px-1.5 py-0.5 text-[10px] font-bold text-navy">
                        {k.materi_tipe}
                      </span>
                    )}
                  </button>
                )}
                {k.maps_url && (
                  <a
                    href={k.maps_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-600 hover:text-white"
                  >
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    <span>Buka Maps</span>
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                )}
              </div>
            )}
          </div>

          {k.buka && !k.sudah_hadir && (
            <div className="flex flex-wrap items-center gap-2.5 md:shrink-0">
              <OtpCodeInput
                value={kodeVal}
                onChange={(next) =>
                  setKodeMap((prev) => ({ ...prev, [k.id]: next }))
                }
                disabled={isBusy}
                ariaLabelPrefix={`Kode ${k.judul} digit`}
              />
              <button
                type="button"
                onClick={() => void handleAbsen(k)}
                disabled={isBusy || kodeVal.length < 4}
                className="btn-gold h-11 whitespace-nowrap"
              >
                {isBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
                <span>Saya hadir</span>
              </button>
            </div>
          )}
        </div>
      </article>
    );
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col">
      {/* Brand */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src="/logo-arthavira.png"
            alt="Logo Arthavira XV"
            className="h-9 w-9 shrink-0 rounded-xl border border-slate-200/70 bg-slate-50 object-contain p-1"
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-extrabold text-navy">
              Arthavira XV
            </p>
            <p className="truncate text-[11px] font-medium text-slate-500">
              Periode {data.periode}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 lg:hidden"
          aria-label="Tutup menu"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Menu Anggota">
        <p className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Menu Kader
        </p>
        {MENU_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeMenu === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => handleSelectMenu(item.key)}
              className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all ${
                active
                  ? 'bg-navy text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-navy'
              }`}
            >
              <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-gold' : ''}`} />
              <span className="truncate">{item.label}</span>
              {item.key === 'kegiatan' && kegiatanTerbuka.length > 0 && (
                <span
                  className={`ml-auto inline-flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[10px] font-bold ${
                    active
                      ? 'bg-gold text-navy-dark'
                      : 'bg-gold-soft text-gold-dark'
                  }`}
                >
                  {kegiatanTerbuka.length}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Install PWA + Push Notif + Profile Footer */}
      <div className="border-t border-slate-100 p-3 space-y-2">
        <PushNotificationButton nim={nim} />
        <InstallPwaButton variant="light" />

        <button
          type="button"
          onClick={() => setAvatarPickerOpen(true)}
          className="flex w-full items-center gap-3 rounded-xl bg-slate-50 p-2.5 text-left transition-colors hover:bg-navy-soft/60"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-navy text-xs font-extrabold text-white">
            {data.avatar_url ? (
              <img
                src={data.avatar_url}
                alt={data.nama}
                className="h-full w-full object-cover"
              />
            ) : (
              getInitials(data.nama)
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold text-slate-900">
              {data.nama}
            </p>
            <p className="truncate text-[11px] font-medium text-slate-500">
              Ubah foto / karakter
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={onLogout}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Keluar</span>
        </button>
      </div>
    </div>
  );

  const streakHadir = stats?.streak_hadir ?? 0;
  const selisihTop5 = stats?.selisih_top5;

  return (
    <div className="min-h-screen flex bg-canvas">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-white border-r border-slate-200/80">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer Overlay */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-50 w-72 max-w-[82vw] bg-white shadow-2xl h-full">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:border-navy/30 hover:text-navy lg:hidden"
              aria-label="Buka menu navigasi"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-slate-500">
                Dashboard Kader
              </p>
              <h1 className="truncate text-base font-extrabold text-navy">
                {currentTitle}
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={refreshing}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:border-navy/30 hover:text-navy"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`}
            />
            <span className="hidden sm:inline">Muat ulang</span>
          </button>
        </header>

        {/* Main Content (extra bottom padding for mobile bottom navbar) */}
        <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 pt-6 pb-24 sm:px-6 lg:pb-10">
          {/* BERANDA */}
          {activeMenu === 'beranda' && (
            <div className="space-y-6">
              {/* Hero Welcome Card */}
              <section className="relative overflow-hidden rounded-3xl bg-navy p-5 text-white shadow-elevated sm:p-6">
                <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-gold/15" />
                <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-gold-light">
                      Selamat datang kembali
                    </p>
                    <h2 className="mt-1 text-xl font-extrabold sm:text-2xl">
                      {data.nama}
                    </h2>
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      {stats?.peringkat ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-xs font-semibold">
                          <Trophy className="h-3 w-3 text-gold" />
                          Peringkat #{stats.peringkat}
                        </span>
                      ) : null}
                      <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-xs font-medium text-slate-200">
                        <UserCheck className="h-3 w-3 text-gold-light" />
                        Periode {data.periode}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5 sm:min-w-[290px]">
                    <div className="rounded-2xl border border-white/10 bg-white/10 px-3 py-3 text-center">
                      <p className="text-[11px] text-slate-200">Total Bintang</p>
                      <p className="mt-0.5 flex items-center justify-center gap-1 text-lg font-extrabold text-gold sm:text-xl">
                        <Star className="h-4 w-4 fill-gold text-gold" />
                        {stats?.total_bintang ?? 0}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-white/10 bg-white/10 px-3 py-3 text-center">
                      <p className="text-[11px] text-slate-200">Hadir</p>
                      <p className="mt-0.5 text-lg font-extrabold text-white sm:text-xl">
                        {stats?.jumlah_hadir ?? 0}
                        {stats?.total_kegiatan ? (
                          <span className="text-xs font-medium text-slate-300">
                            /{stats.total_kegiatan}
                          </span>
                        ) : null}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-white/10 bg-white/10 px-3 py-3 text-center">
                      <p className="text-[11px] text-slate-200">Persentase</p>
                      <p className="mt-0.5 text-lg font-extrabold text-white sm:text-xl">
                        {stats?.persentase_hadir !== undefined
                          ? `${Math.round(stats.persentase_hadir)}%`
                          : '0%'}
                      </p>
                    </div>
                  </div>
                </div>
              </section>

              {/* Motivation Row: Streak & Target 5 Besar */}
              {(streakHadir > 0 || (selisihTop5 !== null && selisihTop5 !== undefined)) && (
                <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="card-surface flex items-center gap-3.5 p-4">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
                      <Flame className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-slate-500">
                        Streak Kehadiran
                      </p>
                      <p className="text-sm font-extrabold text-navy">
                        {streakHadir > 0
                          ? `Hadir ${streakHadir} kegiatan beruntun`
                          : 'Mulai hadir untuk bangun streak'}
                      </p>
                    </div>
                  </div>

                  <div className="card-surface flex items-center gap-3.5 p-4">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-navy-soft text-navy">
                      <Target className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-slate-500">
                        Target 5 Besar
                      </p>
                      <p className="text-sm font-extrabold text-navy">
                        {selisihTop5 && selisihTop5 > 0
                          ? `Selisih ${selisihTop5} bintang lagi menuju Top 5`
                          : 'Kamu sudah berada di jajaran teratas'}
                      </p>
                    </div>
                  </div>
                </section>
              )}

              {/* Quick Open Kegiatan */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-base font-bold text-navy">
                    <CalendarCheck className="h-5 w-5 text-gold-dark" />
                    <span>Kegiatan Terbuka</span>
                  </h2>
                  <button
                    type="button"
                    onClick={() => handleSelectMenu('kegiatan')}
                    className="text-xs font-semibold text-navy hover:text-gold-dark transition-colors"
                  >
                    Lihat semua
                  </button>
                </div>

                {kegiatanTerbuka.length === 0 ? (
                  <div className="card-surface p-6 text-center text-sm text-slate-500">
                    Belum ada kegiatan yang sedang membuka presensi saat ini.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {kegiatanTerbuka.map(renderKegiatanCard)}
                  </div>
                )}
              </section>

              {/* Leaderboard Preview */}
              <Leaderboard
                items={data.top5}
                mode="anggota"
                totalKegiatan={stats?.total_kegiatan}
                updatedAt={data.updated_at}
                title="Leaderboard"
              />
            </div>
          )}

          {/* KEGIATAN (with search & filter) */}
          {activeMenu === 'kegiatan' && (
            <div className="space-y-5">
              {/* Search & Filters */}
              <div className="card-surface p-4 space-y-3">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari judul atau lokasi kegiatan..."
                    className="input-field pl-10"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {(['semua', 'Kajian', 'Rapat', 'Proker'] as const).map((j) => (
                    <button
                      key={j}
                      type="button"
                      onClick={() => setJenisFilter(j)}
                      className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                        jenisFilter === j
                          ? 'border-navy bg-navy text-white'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-navy/30'
                      }`}
                    >
                      {j === 'semua' ? 'Semua Jenis' : j}
                    </button>
                  ))}

                  <span className="mx-1 h-4 w-px bg-slate-200 hidden sm:inline-block" />

                  {(
                    [
                      { key: 'semua', label: 'Semua Status' },
                      { key: 'belum', label: 'Belum Hadir' },
                      { key: 'hadir', label: 'Sudah Hadir' },
                      { key: 'ditutup', label: 'Ditutup' },
                    ] as const
                  ).map((s) => (
                    <button
                      key={s.key}
                      type="button"
                      onClick={() => setStatusFilter(s.key)}
                      className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                        statusFilter === s.key
                          ? 'border-gold bg-gold-soft text-navy-dark'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-gold/50'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredKegiatan.length === 0 ? (
                <div className="card-surface p-8 text-center text-sm text-slate-500">
                  Tidak ada kegiatan yang cocok dengan pencarian atau filter.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredKegiatan.map(renderKegiatanCard)}
                </div>
              )}
            </div>
          )}

          {/* PERINGKAT */}
          {activeMenu === 'peringkat' && (
            <Leaderboard
              items={data.top5}
              mode="anggota"
              totalKegiatan={stats?.total_kegiatan}
              updatedAt={data.updated_at}
              title="Leaderboard"
            />
          )}

          {/* PROFIL, GANTI PIN & RIWAYAT */}
          {activeMenu === 'profil' && (
            <div className="space-y-6">
              <section className="card-surface p-5 sm:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-4">
                    <button
                      type="button"
                      onClick={() => setAvatarPickerOpen(true)}
                      aria-label="Ubah foto atau karakter profil"
                      className="group relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-navy text-lg font-extrabold text-white ring-2 ring-slate-200 transition-all hover:ring-gold"
                    >
                      {data.avatar_url ? (
                        <img
                          src={data.avatar_url}
                          alt={data.nama}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        getInitials(data.nama)
                      )}
                      <span className="absolute inset-0 flex items-center justify-center bg-navy-dark/55 opacity-0 transition-opacity group-hover:opacity-100">
                        <Camera className="h-5 w-5 text-white" />
                      </span>
                    </button>
                    <div>
                      <h2 className="text-lg font-extrabold text-slate-900">
                        {data.nama}
                      </h2>
                      <p className="text-xs text-slate-500">
                        NIM {nim} · Periode {data.periode}
                      </p>
                      <button
                        type="button"
                        onClick={() => setAvatarPickerOpen(true)}
                        className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-navy hover:text-gold-dark transition-colors"
                      >
                        <Camera className="h-3.5 w-3.5" />
                        <span>Pilih karakter (166) atau upload foto asli</span>
                      </button>
                    </div>
                  </div>
                  <div className="inline-flex items-center gap-2 rounded-2xl border border-gold/30 bg-gold-soft px-4 py-2 text-sm font-extrabold text-navy-dark">
                    <Star className="h-4 w-4 fill-gold text-gold" />
                    <span>{stats?.total_bintang ?? 0} total bintang</span>
                  </div>
                </div>

                {stats?.kriteria && (
                  <div className="mt-5 grid grid-cols-1 gap-3 border-t border-slate-100 pt-5 sm:grid-cols-2 lg:grid-cols-3">
                    {KRITERIA_META.map((meta) => {
                      const val = stats.kriteria?.[meta.key] ?? 0;
                      const pct = Math.min(100, Math.max(0, (val / Math.max(val, 5)) * 100));
                      return (
                        <div
                          key={meta.key}
                          className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-bold text-slate-800">
                              {meta.label}
                            </p>
                            <span className="inline-flex items-center gap-1 text-sm font-extrabold text-navy">
                              <Star className="h-3.5 w-3.5 fill-gold text-gold" />
                              {val}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-400">
                            {meta.sumber}
                          </p>
                          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-200/70">
                            <div
                              className="h-full rounded-full bg-navy transition-all duration-500"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Ganti PIN Mandiri */}
              <form
                onSubmit={(e) => void handleGantiPin(e)}
                className="card-surface p-5 sm:p-6 space-y-4"
              >
                <div className="flex items-center gap-2">
                  <KeyRound className="h-5 w-5 text-gold-dark" />
                  <div>
                    <h2 className="text-sm font-bold text-navy">
                      Ganti PIN Mandiri
                    </h2>
                    <p className="text-xs text-slate-500">
                      Perbarui PIN login Anda kapan saja tanpa menunggu reset admin.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <input
                    type="password"
                    inputMode="numeric"
                    value={pinLama}
                    onChange={(e) => setPinLama(e.target.value.replace(/\D/g, '').slice(0, 12))}
                    placeholder="PIN lama"
                    className="input-field"
                    required
                  />
                  <input
                    type="password"
                    inputMode="numeric"
                    value={pinBaru}
                    onChange={(e) => setPinBaru(e.target.value.replace(/\D/g, '').slice(0, 12))}
                    placeholder="PIN baru (min. 4 digit)"
                    className="input-field"
                    required
                  />
                  <input
                    type="password"
                    inputMode="numeric"
                    value={pinKonfirmasi}
                    onChange={(e) =>
                      setPinKonfirmasi(e.target.value.replace(/\D/g, '').slice(0, 12))
                    }
                    placeholder="Ulangi PIN baru"
                    className="input-field"
                    required
                  />
                </div>

                <button
                  type="submit"
                  disabled={changingPin}
                  className="btn-navy text-xs sm:text-sm"
                >
                  {changingPin ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <KeyRound className="h-4 w-4" />
                  )}
                  <span>Simpan PIN Baru</span>
                </button>
              </form>

              <section className="space-y-3">
                <h2 className="text-sm font-bold text-slate-700">
                  Riwayat Kegiatan ({data.kegiatan.length})
                </h2>
                {data.kegiatan.length === 0 ? (
                  <div className="card-surface p-6 text-center text-sm text-slate-500">
                    Belum ada riwayat kegiatan pada periode ini.
                  </div>
                ) : (
                  <div className="card-surface divide-y divide-slate-100">
                    {data.kegiatan.map((k) => (
                      <div
                        key={k.id}
                        className="flex items-center justify-between gap-3 px-4 py-3.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-800">
                            {k.judul}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-slate-500">
                            {k.jenis} &middot; {formatWaktu(k.waktu)} &middot;{' '}
                            {k.tempat}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                            k.sudah_hadir
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : k.buka
                                ? 'border-gold/30 bg-gold-soft text-gold-dark'
                                : 'border-slate-200 bg-slate-100 text-slate-500'
                          }`}
                        >
                          {k.sudah_hadir
                            ? 'Hadir'
                            : k.buka
                              ? 'Dibuka'
                              : 'Ditutup'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}
        </main>
      </div>

      {/* Mobile Bottom Navbar */}
      <nav
        aria-label="Navigasi bawah mobile"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/90 bg-white/95 backdrop-blur lg:hidden"
      >
        <div className="grid grid-cols-4 h-16 px-1">
          {MENU_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeMenu === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleSelectMenu(item.key)}
                className={`relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                  active ? 'text-navy' : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                {active && (
                  <span className="absolute top-0 h-0.5 w-8 rounded-full bg-gold" />
                )}
                <Icon className={`h-5 w-5 ${active ? 'text-navy' : ''}`} />
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
      <AvatarPickerModal
        open={avatarPickerOpen}
        nim={nim}
        pin={pin}
        currentAvatar={data.avatar_url}
        onClose={() => setAvatarPickerOpen(false)}
        onUpdated={(next) => onDataUpdate(next)}
      />

      <MateriPreviewModal
        target={materiPreview}
        onClose={() => setMateriPreview(null)}
      />
    </div>
  );
}

export default AnggotaView;
