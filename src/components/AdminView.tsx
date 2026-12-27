import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Award,
  Bell,
  CalendarPlus,
  Check,
  ClipboardCopy,
  Clock,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  KeyRound,
  LayoutDashboard,
  Link2,
  Loader2,
  LogOut,
  MapPin,
  Menu,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Star,
  Trash2,
  Trophy,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { callApi, ApiError } from '../lib/api';
import type {
  AdminData,
  DaftarHadirResponse,
  ImporAnggotaRow,
  JenisKegiatan,
  KegiatanAdmin,
  PeranPenilai,
} from '../lib/types';
import { Leaderboard } from './Leaderboard';
import { ConfirmModal } from './ConfirmModal';
import { InstallPwaButton } from './InstallPwaBanner';
import {
  MateriPreviewModal,
  type MateriPreviewTarget,
} from './MateriPreviewModal';
import { useToast } from './Toast';

export interface AdminViewProps {
  password: string;
  data: AdminData;
  onDataUpdate: (next: AdminData) => void;
  onLogout: () => void;
}

type AdminSection =
  | 'ringkasan'
  | 'kegiatan'
  | 'peringkat'
  | 'penilai'
  | 'prestasi'
  | 'impor';

const NAV_ITEMS: {
  id: AdminSection;
  label: string;
  icon: typeof LayoutDashboard;
}[] = [
  { id: 'ringkasan', label: 'Ringkasan', icon: LayoutDashboard },
  { id: 'kegiatan', label: 'Kegiatan', icon: CalendarPlus },
  { id: 'peringkat', label: 'Peringkat & Rekap', icon: Trophy },
  { id: 'penilai', label: 'Penilai Khusus', icon: Link2 },
  { id: 'prestasi', label: 'Prestasi', icon: Award },
  { id: 'impor', label: 'Impor Anggota', icon: FileSpreadsheet },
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

function getBaseUrl(): string {
  return `${window.location.origin}${window.location.pathname}`;
}

function sanitizeCsvCell(value: string | number | null | undefined): string {
  const raw = String(value ?? '');
  const trimmed = raw.replace(/\r?\n/g, ' ');
  const safe = /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
  if (/[",]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function parseCsvRows(text: string): ImporAnggotaRow[] {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const rows: ImporAnggotaRow[] = [];
  for (const line of lines) {
    const delimiter = line.includes(';') ? ';' : ',';
    const parts = line
      .split(delimiter)
      .map((part) => part.trim().replace(/^"|"$/g, ''));
    if (parts.length < 2) continue;

    const nim = parts[0].trim();
    const nama = parts.slice(1).join(' ').trim();
    if (!nim || !nama) continue;

    const lowerNim = nim.toLowerCase();
    const lowerNama = nama.toLowerCase();
    if (lowerNim === 'nim' && lowerNama === 'nama') continue;

    rows.push({ nim, nama });
  }
  return rows;
}

export function AdminView({
  password,
  data,
  onDataUpdate,
  onLogout,
}: AdminViewProps) {
  const toast = useToast();
  const [section, setSection] = useState<AdminSection>('ringkasan');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const lastSyncRef = useRef<number>(0);

  useEffect(() => {
    const syncSilent = async () => {
      const now = Date.now();
      if (now - lastSyncRef.current < 4000) return;
      lastSyncRef.current = now;
      try {
        const next = await callApi('admin', { password });
        onDataUpdate(next);
      } catch {
        // Diamkan error latar belakang
      }
    };
    void syncSilent();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void syncSilent();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [password]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Confirm modal state (replaces window.confirm)
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    action: () => Promise<void>;
  } | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  // Edit kegiatan modal state
  const [editTarget, setEditTarget] = useState<KegiatanAdmin | null>(null);
  const [editJudul, setEditJudul] = useState('');
  const [editJenis, setEditJenis] = useState<JenisKegiatan>('Rapat');
  const [editWaktu, setEditWaktu] = useState('');
  const [editTempat, setEditTempat] = useState('');
  const [editMapsUrl, setEditMapsUrl] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingKegiatanId, setDeletingKegiatanId] = useState<string | null>(null);

  // Kegiatan form state
  const [judul, setJudul] = useState('');
  const [jenis, setJenis] = useState<JenisKegiatan>('Rapat');
  const [waktu, setWaktu] = useState('');
  const [tempat, setTempat] = useState('');
  const [mapsUrl, setMapsUrl] = useState('');
  const [creatingKegiatan, setCreatingKegiatan] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [uploadingMateriId, setUploadingMateriId] = useState<string | null>(null);
  const [deletingMateriId, setDeletingMateriId] = useState<string | null>(null);
  const [testingPush, setTestingPush] = useState(false);
  const [materiPreview, setMateriPreview] = useState<MateriPreviewTarget | null>(null);

  // Daftar hadir modal state
  const [hadirModal, setHadirModal] = useState<DaftarHadirResponse | null>(null);
  const [loadingHadirId, setLoadingHadirId] = useState<string | null>(null);

  // Peringkat filter state
  const [rankSearch, setRankSearch] = useState('');
  const [rankKategori, setRankKategori] = useState<string>('semua');

  // Penilai khusus state
  const [peranPenilai, setPeranPenilai] = useState<PeranPenilai>('ketua');
  const [labelPenilai, setLabelPenilai] = useState('');
  const [creatingPenilai, setCreatingPenilai] = useState(false);
  const [deletingPenilaiId, setDeletingPenilaiId] = useState<string | null>(null);

  // Prestasi state
  const [prestasiNim, setPrestasiNim] = useState('');
  const [prestasiJudul, setPrestasiJudul] = useState('');
  const [prestasiTanggal, setPrestasiTanggal] = useState('');
  const [prestasiKeterangan, setPrestasiKeterangan] = useState('');
  const [savingPrestasi, setSavingPrestasi] = useState(false);
  const [deletingPrestasiId, setDeletingPrestasiId] = useState<string | null>(null);

  // Impor anggota & Reset PIN state
  const [csvText, setCsvText] = useState('');
  const [importing, setImporting] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');
  const [resettingNim, setResettingNim] = useState<string | null>(null);

  const showNotice = (type: 'success' | 'error', message: string) => {
    if (type === 'success') toast.success(message);
    else toast.error(message);
  };

  const toDatetimeLocal = (iso: string): string => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
      d.getHours()
    )}:${pad(d.getMinutes())}`;
  };

  const handleOpenEditKegiatan = (k: KegiatanAdmin) => {
    setEditTarget(k);
    setEditJudul(k.judul);
    setEditJenis(k.jenis);
    setEditWaktu(toDatetimeLocal(k.waktu));
    setEditTempat(k.tempat);
    setEditMapsUrl(k.maps_url ?? '');
  };

  const handleSaveEditKegiatan = async (e: FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    if (!editJudul.trim() || !editWaktu || !editTempat.trim()) {
      showNotice('error', 'Lengkapi judul, waktu, dan tempat kegiatan.');
      return;
    }
    setSavingEdit(true);
    try {
      const next = await callApi('editKegiatan', {
        password,
        id: editTarget.id,
        judul: editJudul.trim(),
        jenis: editJenis,
        waktu: new Date(editWaktu).toISOString(),
        tempat: editTempat.trim(),
        maps_url: editMapsUrl.trim() || undefined,
      });
      onDataUpdate(next);
      setEditTarget(null);
      showNotice('success', 'Detail kegiatan berhasil diperbarui.');
    } catch (err) {
      showNotice(
        'error',
        err instanceof ApiError ? err.message : 'Gagal memperbarui kegiatan.'
      );
    } finally {
      setSavingEdit(false);
    }
  };

  const handleUploadMateri = async (
    k: KegiatanAdmin,
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      showNotice('error', 'Ukuran file materi maksimal 10 MB.');
      return;
    }

    setUploadingMateriId(k.id);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') resolve(reader.result);
          else reject(new Error('Gagal membaca file.'));
        };
        reader.onerror = () => reject(new Error('Gagal membaca file.'));
        reader.readAsDataURL(file);
      });

      const next = await callApi('uploadMateri', {
        password,
        id: k.id,
        filename: file.name,
        content_type: file.type || 'application/octet-stream',
        base64,
      });
      onDataUpdate(next);
      showNotice('success', `Materi "${file.name}" berhasil diunggah.`);
    } catch (err) {
      showNotice(
        'error',
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Gagal mengunggah materi.'
      );
    } finally {
      setUploadingMateriId(null);
    }
  };

  const handleHapusMateri = (k: KegiatanAdmin) => {
    setConfirmState({
      title: 'Hapus File Materi?',
      description: `File materi "${k.materi_nama ?? 'Materi'}" pada kegiatan "${k.judul}" akan dihapus.`,
      confirmLabel: 'Hapus Materi',
      action: async () => {
        setDeletingMateriId(k.id);
        try {
          const next = await callApi('hapusMateri', { password, id: k.id });
          onDataUpdate(next);
          showNotice('success', 'File materi berhasil dihapus.');
        } catch (err) {
          showNotice(
            'error',
            err instanceof ApiError ? err.message : 'Gagal menghapus materi.'
          );
        } finally {
          setDeletingMateriId(null);
        }
      },
    });
  };

  const handleHapusKegiatan = (k: KegiatanAdmin) => {
    setConfirmState({
      title: 'Hapus Kegiatan?',
      description: `Kegiatan "${k.judul}" beserta seluruh data kehadiran dan nilai pemateri terkait akan dihapus permanen.`,
      confirmLabel: 'Hapus Kegiatan',
      action: async () => {
        setDeletingKegiatanId(k.id);
        try {
          const next = await callApi('hapusKegiatan', { password, id: k.id });
          onDataUpdate(next);
          showNotice('success', `Kegiatan "${k.judul}" berhasil dihapus.`);
        } catch (err) {
          showNotice(
            'error',
            err instanceof ApiError ? err.message : 'Gagal menghapus kegiatan.'
          );
        } finally {
          setDeletingKegiatanId(null);
        }
      },
    });
  };

  const copyText = async (key: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      showNotice('success', `${label} berhasil disalin ke papan klip.`);
      window.setTimeout(() => {
        setCopiedKey((curr) => (curr === key ? null : curr));
      }, 2000);
    } catch {
      showNotice('error', `Gagal menyalin ${label}. Salin secara manual.`);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const next = await callApi('admin', { password });
      onDataUpdate(next);
      showNotice('success', 'Data dashboard berhasil diperbarui.');
    } catch (err) {
      showNotice(
        'error',
        err instanceof ApiError ? err.message : 'Gagal memperbarui data.'
      );
    } finally {
      setRefreshing(false);
    }
  };

  const handleBuatKegiatan = async (e: FormEvent) => {
    e.preventDefault();
    if (!judul.trim() || !waktu || !tempat.trim()) {
      showNotice('error', 'Lengkapi judul, waktu, dan tempat kegiatan.');
      return;
    }

    setCreatingKegiatan(true);
    try {
      const isoWaktu = new Date(waktu).toISOString();
      const next = await callApi('buat', {
        password,
        judul: judul.trim(),
        jenis,
        waktu: isoWaktu,
        tempat: tempat.trim(),
        maps_url: mapsUrl.trim() || undefined,
      });
      onDataUpdate(next);
      setJudul('');
      setWaktu('');
      setTempat('');
      setMapsUrl('');
      if (next.push_sent && next.push_sent > 0) {
        showNotice(
          'success',
          `Kegiatan dibuat & notifikasi dikirim ke ${next.push_sent} perangkat PWA.`
        );
      } else {
        showNotice(
          'success',
          'Kegiatan baru berhasil dibuat beserta kode 4 digit. Anda dapat unggah file materi (PDF/PPT) langsung di kartu kegiatan.'
        );
      }
    } catch (err) {
      showNotice(
        'error',
        err instanceof ApiError ? err.message : 'Gagal membuat kegiatan.'
      );
    } finally {
      setCreatingKegiatan(false);
    }
  };

  const handleToggleKegiatan = async (k: KegiatanAdmin) => {
    setTogglingId(k.id);
    try {
      const next = await callApi('status', {
        password,
        id: k.id,
        buka: !k.buka,
      });
      onDataUpdate(next);
      showNotice(
        'success',
        `Presensi "${k.judul}" ${!k.buka ? 'dibuka' : 'ditutup'}.`
      );
    } catch (err) {
      showNotice(
        'error',
        err instanceof ApiError ? err.message : 'Gagal mengubah status kegiatan.'
      );
    } finally {
      setTogglingId(null);
    }
  };

  const handleTestPush = async () => {
    setTestingPush(true);
    try {
      const res = await callApi('testPush', { password });
      if (!res.configured) {
        showNotice('error', res.last_error || 'VAPID belum diatur di Secrets Supabase.');
      } else if (res.total_subs === 0) {
        showNotice(
          'error',
          'Belum ada perangkat yang terdaftar. Klik "Aktifkan Notifikasi" dulu di dashboard Anggota.'
        );
      } else if (res.sent > 0) {
        showNotice(
          'success',
          `Tes notifikasi terkirim ke ${res.sent}/${res.total_subs} perangkat!`
        );
      } else {
        showNotice(
          'error',
          `Gagal kirim ke ${res.failed}/${res.total_subs} perangkat. Error: ${res.last_error || 'tidak diketahui'}`
        );
      }
    } catch (err) {
      showNotice(
        'error',
        err instanceof ApiError ? err.message : 'Gagal mengirim tes notifikasi.'
      );
    } finally {
      setTestingPush(false);
    }
  };

  const handleOpenDaftarHadir = async (id: string) => {
    setLoadingHadirId(id);
    try {
      const res = await callApi('daftarHadir', { password, id });
      setHadirModal(res);
    } catch (err) {
      showNotice(
        'error',
        err instanceof ApiError ? err.message : 'Gagal memuat daftar hadir.'
      );
    } finally {
      setLoadingHadirId(null);
    }
  };

  const handleBuatPenilai = async (e: FormEvent) => {
    e.preventDefault();
    if (!labelPenilai.trim()) {
      showNotice('error', 'Isi label penilai terlebih dahulu.');
      return;
    }

    setCreatingPenilai(true);
    try {
      const next = await callApi('buatPenilai', {
        password,
        peran: peranPenilai,
        label: labelPenilai.trim(),
      });
      onDataUpdate(next);
      setLabelPenilai('');
      showNotice('success', 'Tautan penilai khusus berhasil dibuat.');
    } catch (err) {
      showNotice(
        'error',
        err instanceof ApiError ? err.message : 'Gagal membuat tautan penilai.'
      );
    } finally {
      setCreatingPenilai(false);
    }
  };

  const handleHapusPenilai = (id: string, label: string) => {
    setConfirmState({
      title: 'Hapus Tautan Penilai?',
      description: `Tautan penilai "${label}" beserta nilai yang diberikan melalui tautan tersebut akan dihapus.`,
      confirmLabel: 'Hapus Tautan',
      action: async () => {
        setDeletingPenilaiId(id);
        try {
          const next = await callApi('hapusPenilai', { password, id });
          onDataUpdate(next);
          showNotice('success', `Tautan penilai "${label}" telah dihapus.`);
        } catch (err) {
          showNotice(
            'error',
            err instanceof ApiError ? err.message : 'Gagal menghapus tautan penilai.'
          );
        } finally {
          setDeletingPenilaiId(null);
        }
      },
    });
  };

  const handleTambahPrestasi = async (e: FormEvent) => {
    e.preventDefault();
    if (!prestasiNim.trim() || !prestasiJudul.trim() || !prestasiTanggal) {
      showNotice('error', 'Lengkapi NIM, judul prestasi, dan tanggal.');
      return;
    }

    setSavingPrestasi(true);
    try {
      const next = await callApi('prestasi', {
        password,
        nim: prestasiNim.trim(),
        judul: prestasiJudul.trim(),
        tanggal: prestasiTanggal,
        keterangan: prestasiKeterangan.trim() || undefined,
      });
      onDataUpdate(next);
      setPrestasiNim('');
      setPrestasiJudul('');
      setPrestasiTanggal('');
      setPrestasiKeterangan('');
      showNotice('success', 'Data prestasi berhasil ditambahkan.');
    } catch (err) {
      showNotice(
        'error',
        err instanceof ApiError ? err.message : 'Gagal menyimpan prestasi.'
      );
    } finally {
      setSavingPrestasi(false);
    }
  };

  const handleHapusPrestasi = (id: string, judulItem: string) => {
    setConfirmState({
      title: 'Hapus Prestasi?',
      description: `Catatan prestasi "${judulItem}" akan dihapus permanen dari periode ini.`,
      confirmLabel: 'Hapus Prestasi',
      action: async () => {
        setDeletingPrestasiId(id);
        try {
          const next = await callApi('hapusPrestasi', { password, id });
          onDataUpdate(next);
          showNotice('success', `Prestasi "${judulItem}" telah dihapus.`);
        } catch (err) {
          showNotice(
            'error',
            err instanceof ApiError ? err.message : 'Gagal menghapus prestasi.'
          );
        } finally {
          setDeletingPrestasiId(null);
        }
      },
    });
  };

  const parsedCsv = useMemo(() => parseCsvRows(csvText), [csvText]);

  const handleCsvFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCsvText(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleImporAnggota = async () => {
    if (parsedCsv.length === 0) {
      showNotice('error', 'Tidak ada baris anggota valid (format: nim,nama).');
      return;
    }

    setImporting(true);
    try {
      const next = await callApi('imporAnggota', { password, rows: parsedCsv });
      onDataUpdate(next);
      setCsvText('');
      showNotice(
        'success',
        `${parsedCsv.length} data anggota berhasil diimpor / diperbarui.`
      );
    } catch (err) {
      showNotice(
        'error',
        err instanceof ApiError ? err.message : 'Gagal mengimpor data anggota.'
      );
    } finally {
      setImporting(false);
    }
  };

  const handleResetPin = (nim: string, nama: string) => {
    setConfirmState({
      title: 'Reset PIN Anggota?',
      description: `PIN untuk ${nama} (${nim}) akan dikosongkan. Anggota akan diminta membuat PIN baru saat masuk berikutnya.`,
      confirmLabel: 'Reset PIN',
      action: async () => {
        setResettingNim(nim);
        try {
          const next = await callApi('resetPin', { password, nim });
          onDataUpdate(next);
          showNotice('success', `PIN untuk ${nama} (${nim}) berhasil direset.`);
        } catch (err) {
          showNotice(
            'error',
            err instanceof ApiError ? err.message : 'Gagal mereset PIN anggota.'
          );
        } finally {
          setResettingNim(null);
        }
      },
    });
  };

  const handleExportRekapCsv = () => {
    const headers = [
      'Peringkat',
      'NIM',
      'Nama',
      'Total Bintang',
      'Jumlah Hadir',
      'Persentase Hadir',
      'Kategori',
      'Integritas',
      'Intelektualitas',
      'Loyalitas',
      'Kontribusi',
      'Solidaritas',
      'Keaktifan',
    ];
    const lines = [
      headers.map(sanitizeCsvCell).join(','),
      ...data.peringkat.map((item, idx) =>
        [
          item.peringkat ?? idx + 1,
          item.nim ?? '',
          item.nama,
          item.total_bintang,
          item.jumlah_hadir,
          item.persentase_hadir !== undefined
            ? `${item.persentase_hadir.toFixed(1)}%`
            : '0%',
          item.kategori ?? '',
          item.kriteria.integritas,
          item.kriteria.intelektualitas,
          item.kriteria.loyalitas,
          item.kriteria.kontribusi,
          item.kriteria.solidaritas,
          item.kriteria.keaktifan,
        ]
          .map(sanitizeCsvCell)
          .join(',')
      ),
    ];

    const blob = new Blob([lines.join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `rekap-arthavira-${data.periode}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const filteredRank = useMemo(() => {
    const q = rankSearch.trim().toLowerCase();
    return data.peringkat.filter((item) => {
      const matchQuery =
        !q ||
        item.nama.toLowerCase().includes(q) ||
        (item.nim ?? '').toLowerCase().includes(q);
      const matchKat =
        rankKategori === 'semua' || item.kategori === rankKategori;
      return matchQuery && matchKat;
    });
  }, [data.peringkat, rankSearch, rankKategori]);

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return data.peringkat;
    return data.peringkat.filter(
      (item) =>
        item.nama.toLowerCase().includes(q) ||
        (item.nim ?? '').toLowerCase().includes(q)
    );
  }, [data.peringkat, memberSearch]);

  const activeKegiatanCount = data.kegiatan.filter((k) => k.buka).length;
  const currentNav = NAV_ITEMS.find((item) => item.id === section);

  const selectSection = (id: AdminSection) => {
    setSection(id);
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex bg-canvas">
      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-navy-dark/40 backdrop-blur-[1px] lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Left Sidebar Navigation */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-navy text-white flex flex-col transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white p-1 shrink-0">
              <img
                src="/logo-arthavira.png"
                alt="Logo Arthavira XV"
                className="w-full h-full object-contain rounded-lg"
              />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-extrabold tracking-tight truncate">
                Arthavira XV
              </p>
              <p className="text-[11px] text-gold-light truncate">
                Panel Admin &middot; {data.periode}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Tutup menu navigasi"
            className="lg:hidden p-1.5 rounded-lg text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Menu Pengelolaan
          </p>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectSection(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                  active
                    ? 'bg-gold text-navy-dark shadow-sm'
                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10 shrink-0 space-y-2">
          <InstallPwaButton variant="dark" />
          <div className="rounded-xl bg-white/5 px-3 py-2.5">
            <p className="text-xs font-semibold text-white">Pengurus Admin</p>
            <p className="text-[11px] text-slate-300">PMII Komnivpam</p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 hover:bg-red-500/20 hover:border-red-400/40 px-3 py-2 text-xs font-semibold text-slate-200 hover:text-white transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Keluar Dashboard</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-20 h-16 bg-white/90 backdrop-blur border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-xl border border-slate-200 bg-white text-navy hover:bg-slate-50"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-xs text-slate-500 truncate">
                Dashboard Admin / {currentNav?.label}
              </p>
              <h1 className="text-base sm:text-lg font-extrabold text-navy truncate">
                {currentNav?.label}
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleRefresh()}
            disabled={refreshing}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 h-9 text-xs font-semibold text-slate-700 hover:text-navy hover:border-navy/30 transition-colors shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Muat ulang</span>
          </button>
        </header>

        <main className="flex-1 p-4 pb-24 sm:p-6 lg:pb-10 max-w-6xl w-full mx-auto space-y-6">

          {/* RINGKASAN */}
          {section === 'ringkasan' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="card-surface p-4 sm:p-5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-slate-500">
                      Total Anggota
                    </p>
                    <div className="w-8 h-8 rounded-lg bg-navy-soft text-navy flex items-center justify-center">
                      <Users className="w-4 h-4" />
                    </div>
                  </div>
                  <p className="text-2xl font-extrabold text-navy mt-2">
                    {data.peringkat.length}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Terdaftar periode {data.periode}
                  </p>
                </div>

                <div className="card-surface p-4 sm:p-5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-slate-500">
                      Kegiatan
                    </p>
                    <div className="w-8 h-8 rounded-lg bg-gold-soft text-gold-dark flex items-center justify-center">
                      <CalendarPlus className="w-4 h-4" />
                    </div>
                  </div>
                  <p className="text-2xl font-extrabold text-navy mt-2">
                    {data.kegiatan.length}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    {activeKegiatanCount} presensi sedang dibuka
                  </p>
                </div>

                <div className="card-surface p-4 sm:p-5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-slate-500">
                      Penilai Khusus
                    </p>
                    <div className="w-8 h-8 rounded-lg bg-navy-soft text-navy flex items-center justify-center">
                      <ShieldCheck className="w-4 h-4" />
                    </div>
                  </div>
                  <p className="text-2xl font-extrabold text-navy mt-2">
                    {data.penilai.length}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Tautan Ketua &amp; Pengurus
                  </p>
                </div>

                <div className="card-surface p-4 sm:p-5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-slate-500">
                      Prestasi
                    </p>
                    <div className="w-8 h-8 rounded-lg bg-gold-soft text-gold-dark flex items-center justify-center">
                      <Award className="w-4 h-4" />
                    </div>
                  </div>
                  <p className="text-2xl font-extrabold text-navy mt-2">
                    {data.prestasi.length}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Capaian kader tercatat
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">
                <div className="xl:col-span-3">
                  <Leaderboard
                    items={data.peringkat.slice(0, 5)}
                    mode="admin"
                    totalKegiatan={data.total_kegiatan ?? data.kegiatan.length}
                    updatedAt={data.updated_at}
                    title="5 Peringkat Tertinggi"
                  />
                </div>

                <div className="xl:col-span-2 card-surface p-5 flex flex-col gap-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-navy">
                      Kegiatan Terbaru
                    </h2>
                    <button
                      type="button"
                      onClick={() => selectSection('kegiatan')}
                      className="text-xs font-semibold text-navy hover:text-gold-dark"
                    >
                      Kelola semua
                    </button>
                  </div>

                  {data.kegiatan.length === 0 ? (
                    <p className="text-sm text-slate-500 py-4 text-center">
                      Belum ada kegiatan. Buat kegiatan pertama Anda di menu Kegiatan.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {data.kegiatan.slice(0, 4).map((k) => (
                        <div
                          key={k.id}
                          className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-navy truncate">
                              {k.judul}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {k.jenis} &middot; Kode{' '}
                              <span className="font-mono font-bold text-navy">
                                {k.kode}
                              </span>
                            </p>
                          </div>
                          <span
                            className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                              k.buka
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                : 'bg-slate-100 border-slate-200 text-slate-600'
                            }`}
                          >
                            {k.buka ? 'Dibuka' : 'Ditutup'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => selectSection('kegiatan')}
                      className="btn-navy flex-1 text-xs py-2"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Buat Kegiatan</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => selectSection('penilai')}
                      className="btn-gold flex-1 text-xs py-2"
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      <span>Link Penilai</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* KEGIATAN */}
          {section === 'kegiatan' && (
            <div className="space-y-6">
              <form
                onSubmit={handleBuatKegiatan}
                className="card-surface p-5 sm:p-6 space-y-4"
              >
                <div className="flex items-center gap-2">
                  <CalendarPlus className="w-5 h-5 text-gold-dark" />
                  <h2 className="text-base font-bold text-navy">
                    Buat Kegiatan Baru
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="kegiatan-judul"
                      className="block text-xs font-semibold text-slate-600 mb-1"
                    >
                      Judul Kegiatan
                    </label>
                    <input
                      id="kegiatan-judul"
                      type="text"
                      value={judul}
                      onChange={(e) => setJudul(e.target.value)}
                      placeholder="Contoh: Kajian Rutin Aswaja"
                      className="input-field"
                      required
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="kegiatan-jenis"
                      className="block text-xs font-semibold text-slate-600 mb-1"
                    >
                      Jenis
                    </label>
                    <select
                      id="kegiatan-jenis"
                      value={jenis}
                      onChange={(e) => setJenis(e.target.value as JenisKegiatan)}
                      className="input-field"
                    >
                      <option value="Rapat">Rapat</option>
                      <option value="Kajian">Kajian</option>
                      <option value="Proker">Proker</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="kegiatan-waktu"
                      className="block text-xs font-semibold text-slate-600 mb-1"
                    >
                      Waktu
                    </label>
                    <input
                      id="kegiatan-waktu"
                      type="datetime-local"
                      value={waktu}
                      onChange={(e) => setWaktu(e.target.value)}
                      className="input-field"
                      required
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="kegiatan-tempat"
                      className="block text-xs font-semibold text-slate-600 mb-1"
                    >
                      Tempat
                    </label>
                    <input
                      id="kegiatan-tempat"
                      type="text"
                      value={tempat}
                      onChange={(e) => setTempat(e.target.value)}
                      placeholder="Contoh: Sekretariat PMII Komnivpam"
                      className="input-field"
                      required
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="kegiatan-maps"
                      className="block text-xs font-semibold text-slate-600 mb-1"
                    >
                      Link Google Maps (Opsional)
                    </label>
                    <input
                      id="kegiatan-maps"
                      type="url"
                      value={mapsUrl}
                      onChange={(e) => setMapsUrl(e.target.value)}
                      placeholder="https://maps.google.com/..."
                      className="input-field"
                    />
                  </div>

                  <div className="sm:col-span-2 lg:col-span-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-1">
                    <p className="text-[11px] text-slate-500">
                      File materi (PDF, PPT/PPTX, DOC/DOCX, gambar, maks. 10 MB) dapat langsung diunggah pada kartu kegiatan setelah dibuat.
                    </p>
                    <button
                      type="submit"
                      disabled={creatingKegiatan}
                      className="btn-navy sm:w-auto w-full py-2.5 px-6 shrink-0"
                    >
                      {creatingKegiatan ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Plus className="w-4 h-4" />
                      )}
                      <span>Buat &amp; Terbitkan</span>
                    </button>
                  </div>
                </div>
              </form>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-navy">
                    Daftar Kegiatan ({data.kegiatan.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => void handleTestPush()}
                    disabled={testingPush}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-gold/40 bg-gold-soft px-3 py-1.5 text-xs font-semibold text-navy transition-colors hover:bg-gold hover:text-navy-dark disabled:opacity-50"
                  >
                    {testingPush ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Bell className="h-3.5 w-3.5" />
                    )}
                    <span>Kirim Tes Notifikasi</span>
                  </button>
                </div>

                {data.kegiatan.length === 0 ? (
                  <div className="card-surface p-8 text-center text-sm text-slate-500">
                    Belum ada kegiatan yang dibuat pada periode ini.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {data.kegiatan.map((k) => {
                      const pemateriUrl = `${getBaseUrl()}#p=${encodeURIComponent(
                        k.token
                      )}`;
                      const copyId = `p-${k.id}`;
                      return (
                        <article
                          key={k.id}
                          className="card-surface p-4 sm:p-5 flex flex-col gap-4"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                            <div className="space-y-1.5 min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="inline-flex items-center rounded-full bg-navy-soft border border-navy/15 px-2.5 py-0.5 text-[11px] font-semibold text-navy">
                                  {k.jenis}
                                </span>
                                <span
                                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                                    k.buka
                                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                      : 'bg-slate-100 border-slate-200 text-slate-600'
                                  }`}
                                >
                                  {k.buka ? 'Presensi Dibuka' : 'Presensi Ditutup'}
                                </span>
                                <span className="text-xs text-slate-500 font-medium">
                                  {k.jumlah_hadir ?? 0} hadir
                                </span>
                              </div>

                              <h3 className="text-base font-bold text-navy">
                                {k.judul}
                              </h3>

                              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                                <span className="inline-flex items-center gap-1.5">
                                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                                  {formatWaktu(k.waktu)}
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                                  {k.tempat}
                                </span>
                                {k.maps_url && (
                                  <a
                                    href={k.maps_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline"
                                  >
                                    <span>Maps</span>
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                )}
                              </div>

                              {/* File Materi Badge / Upload */}
                              <div className="flex flex-wrap items-center gap-2 pt-1.5">
                                {k.materi_url ? (
                                  <>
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
                                      className="inline-flex items-center gap-1.5 rounded-lg border border-navy/20 bg-navy-soft/70 px-2.5 py-1 text-xs font-semibold text-navy hover:bg-navy hover:text-white transition-colors"
                                    >
                                      <FileText className="w-3.5 h-3.5 shrink-0" />
                                      <span className="max-w-[200px] truncate">
                                        {k.materi_nama ?? 'Materi'}
                                      </span>
                                      {k.materi_tipe && (
                                        <span className="rounded bg-white/80 px-1 py-0.5 text-[9px] font-bold text-navy">
                                          {k.materi_tipe}
                                        </span>
                                      )}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleHapusMateri(k)}
                                      disabled={deletingMateriId === k.id}
                                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100"
                                    >
                                      {deletingMateriId === k.id ? (
                                        <Loader2 className="w-3 h-3 animate-spin" />
                                      ) : (
                                        <Trash2 className="w-3 h-3" />
                                      )}
                                      <span>Hapus Materi</span>
                                    </button>
                                  </>
                                ) : null}

                                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-navy/40 hover:bg-navy-soft/40 hover:text-navy transition-colors">
                                  {uploadingMateriId === k.id ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : (
                                    <Upload className="w-3 h-3" />
                                  )}
                                  <span>
                                    {uploadingMateriId === k.id
                                      ? 'Mengunggah...'
                                      : k.materi_url
                                        ? 'Ganti Materi'
                                        : 'Unggah Materi (PDF/PPT)'}
                                  </span>
                                  <input
                                    type="file"
                                    accept=".pdf,.ppt,.pptx,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.webp"
                                    onChange={(e) => void handleUploadMateri(k, e)}
                                    disabled={uploadingMateriId === k.id}
                                    className="hidden"
                                  />
                                </label>
                              </div>
                            </div>

                            {/* Kode 4 Digit */}
                            <div className="rounded-2xl bg-gold-soft border border-gold/40 px-4 py-2 text-center shrink-0">
                              <p className="text-[10px] font-bold uppercase tracking-wider text-gold-dark">
                                Kode Presensi
                              </p>
                              <p className="text-2xl font-extrabold font-mono tracking-[0.2em] text-navy leading-tight">
                                {k.kode}
                              </p>
                            </div>
                          </div>

                          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void handleToggleKegiatan(k)}
                              disabled={togglingId === k.id}
                              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                                k.buka
                                  ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                                  : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                              }`}
                            >
                              {togglingId === k.id && (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              )}
                              <span>
                                {k.buka ? 'Tutup Presensi' : 'Buka Presensi'}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                void copyText(
                                  copyId,
                                  pemateriUrl,
                                  `Link pemateri "${k.judul}"`
                                )
                              }
                              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-navy hover:bg-navy-soft transition-colors"
                            >
                              {copiedKey === copyId ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <ClipboardCopy className="w-3.5 h-3.5" />
                              )}
                              <span>Salin Link Pemateri</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => void handleOpenDaftarHadir(k.id)}
                              disabled={loadingHadirId === k.id}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:text-navy hover:border-navy/30 transition-colors"
                            >
                              {loadingHadirId === k.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Users className="w-3.5 h-3.5" />
                              )}
                              <span>Lihat Daftar Hadir</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleOpenEditKegiatan(k)}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-navy hover:bg-navy-soft transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleHapusKegiatan(k)}
                              disabled={deletingKegiatanId === k.id}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 transition-colors"
                            >
                              {deletingKegiatanId === k.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="w-3.5 h-3.5" />
                              )}
                              <span>Hapus</span>
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* PERINGKAT & REKAP */}
          {section === 'peringkat' && (
            <div className="space-y-4">
              <div className="card-surface p-4 flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={rankSearch}
                    onChange={(e) => setRankSearch(e.target.value)}
                    placeholder="Cari nama atau NIM anggota..."
                    className="input-field pl-10"
                  />
                </div>

                <select
                  value={rankKategori}
                  onChange={(e) => setRankKategori(e.target.value)}
                  className="input-field sm:w-48"
                  aria-label="Filter kategori keaktifan"
                >
                  <option value="semua">Semua Kategori</option>
                  <option value="Sangat aktif">Sangat aktif</option>
                  <option value="Aktif">Aktif</option>
                  <option value="Kurang aktif">Kurang aktif</option>
                </select>

                <button
                  type="button"
                  onClick={handleExportRekapCsv}
                  className="btn-navy whitespace-nowrap"
                >
                  <Download className="w-4 h-4" />
                  <span>Ekspor CSV</span>
                </button>
              </div>

              <Leaderboard
                items={filteredRank}
                mode="admin"
                totalKegiatan={data.total_kegiatan ?? data.kegiatan.length}
                updatedAt={data.updated_at}
                title={`Rekap Peringkat Anggota (${filteredRank.length})`}
              />
            </div>
          )}

          {/* PENILAI KHUSUS */}
          {section === 'penilai' && (
            <div className="space-y-6">
              <form
                onSubmit={handleBuatPenilai}
                className="card-surface p-5 sm:p-6 space-y-4"
              >
                <div>
                  <h2 className="text-base font-bold text-navy flex items-center gap-2">
                    <Link2 className="w-5 h-5 text-gold-dark" />
                    <span>Buat Tautan Penilai Khusus</span>
                  </h2>
                  <p className="text-xs text-slate-600 mt-1">
                    Buat tautan tanpa login untuk Ketua Angkatan atau Pengurus
                    Angkatan menilai kriteria Integritas, Loyalitas, Kontribusi,
                    dan Solidaritas.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label
                      htmlFor="penilai-peran"
                      className="block text-xs font-semibold text-slate-600 mb-1"
                    >
                      Peran Penilai
                    </label>
                    <select
                      id="penilai-peran"
                      value={peranPenilai}
                      onChange={(e) =>
                        setPeranPenilai(e.target.value as PeranPenilai)
                      }
                      className="input-field"
                    >
                      <option value="ketua">Ketua Angkatan</option>
                      <option value="pengurus">Pengurus Angkatan</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="penilai-label"
                      className="block text-xs font-semibold text-slate-600 mb-1"
                    >
                      Label / Nama Penilai
                    </label>
                    <input
                      id="penilai-label"
                      type="text"
                      value={labelPenilai}
                      onChange={(e) => setLabelPenilai(e.target.value)}
                      placeholder="Contoh: Ketua Angkatan 2026"
                      className="input-field"
                      required
                    />
                  </div>

                  <div className="flex items-end">
                    <button
                      type="submit"
                      disabled={creatingPenilai}
                      className="btn-gold w-full py-2.5"
                    >
                      {creatingPenilai ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Plus className="w-4 h-4" />
                      )}
                      <span>Buat Tautan</span>
                    </button>
                  </div>
                </div>
              </form>

              <div className="space-y-3">
                <h2 className="text-sm font-bold text-navy">
                  Daftar Tautan Penilai Aktif ({data.penilai.length})
                </h2>

                {data.penilai.length === 0 ? (
                  <div className="card-surface p-8 text-center text-sm text-slate-500">
                    Belum ada tautan penilai khusus yang dibuat.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {data.penilai.map((p) => {
                      const penilaiUrl = `${getBaseUrl()}#k=${encodeURIComponent(
                        p.token
                      )}`;
                      const copyId = `k-${p.id}`;
                      const peranText =
                        p.peran === 'ketua'
                          ? 'Ketua Angkatan'
                          : 'Pengurus Angkatan';

                      return (
                        <article
                          key={p.id}
                          className="card-surface p-4 sm:p-5 flex flex-col gap-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <span
                                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                                  p.peran === 'ketua'
                                    ? 'bg-gold-soft border-gold/40 text-gold-dark'
                                    : 'bg-navy-soft border-navy/20 text-navy'
                                }`}
                              >
                                {peranText}
                              </span>
                              <h3 className="text-base font-bold text-navy mt-1.5 truncate">
                                {p.label}
                              </h3>
                              <p className="text-xs text-slate-500 mt-0.5">
                                {p.jumlah_dinilai ?? 0} anggota sudah dinilai
                              </p>
                            </div>
                          </div>

                          <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3 py-2 text-[11px] font-mono text-slate-600 truncate">
                            {penilaiUrl}
                          </div>

                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() =>
                                void copyText(
                                  copyId,
                                  penilaiUrl,
                                  `Link penilai "${p.label}"`
                                )
                              }
                              className="btn-navy flex-1 py-2 text-xs"
                            >
                              {copiedKey === copyId ? (
                                <Check className="w-3.5 h-3.5" />
                              ) : (
                                <ClipboardCopy className="w-3.5 h-3.5" />
                              )}
                              <span>Salin Tautan</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleHapusPenilai(p.id, p.label)}
                              disabled={deletingPenilaiId === p.id}
                              aria-label={`Hapus tautan ${p.label}`}
                              className="inline-flex items-center justify-center rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-red-700 hover:bg-red-100 transition-colors"
                            >
                              {deletingPenilaiId === p.id ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <Trash2 className="w-4 h-4" />
                              )}
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* PRESTASI */}
          {section === 'prestasi' && (
            <div className="space-y-6">
              <form
                onSubmit={handleTambahPrestasi}
                className="card-surface p-5 sm:p-6 space-y-4"
              >
                <div className="flex items-center gap-2">
                  <Award className="w-5 h-5 text-gold-dark" />
                  <h2 className="text-base font-bold text-navy">
                    Catat Prestasi Anggota
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <label
                      htmlFor="prestasi-nim"
                      className="block text-xs font-semibold text-slate-600 mb-1"
                    >
                      NIM Anggota
                    </label>
                    <input
                      id="prestasi-nim"
                      type="text"
                      value={prestasiNim}
                      onChange={(e) => setPrestasiNim(e.target.value)}
                      list="daftar-nim-anggota"
                      placeholder="Pilih atau ketik NIM"
                      className="input-field"
                      required
                    />
                    <datalist id="daftar-nim-anggota">
                      {data.peringkat.map((m) =>
                        m.nim ? (
                          <option key={m.nim} value={m.nim}>
                            {m.nama}
                          </option>
                        ) : null
                      )}
                    </datalist>
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="prestasi-judul"
                      className="block text-xs font-semibold text-slate-600 mb-1"
                    >
                      Judul Prestasi
                    </label>
                    <input
                      id="prestasi-judul"
                      type="text"
                      value={prestasiJudul}
                      onChange={(e) => setPrestasiJudul(e.target.value)}
                      placeholder="Contoh: Juara 1 Lomba Debat Nasional"
                      className="input-field"
                      required
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="prestasi-tanggal"
                      className="block text-xs font-semibold text-slate-600 mb-1"
                    >
                      Tanggal
                    </label>
                    <input
                      id="prestasi-tanggal"
                      type="date"
                      value={prestasiTanggal}
                      onChange={(e) => setPrestasiTanggal(e.target.value)}
                      className="input-field"
                      required
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <label
                      htmlFor="prestasi-ket"
                      className="block text-xs font-semibold text-slate-600 mb-1"
                    >
                      Keterangan (Opsional)
                    </label>
                    <input
                      id="prestasi-ket"
                      type="text"
                      value={prestasiKeterangan}
                      onChange={(e) => setPrestasiKeterangan(e.target.value)}
                      placeholder="Catatan singkat penyelenggara atau tingkat"
                      className="input-field"
                    />
                  </div>

                  <div className="flex items-end">
                    <button
                      type="submit"
                      disabled={savingPrestasi}
                      className="btn-navy w-full py-2.5"
                    >
                      {savingPrestasi ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Plus className="w-4 h-4" />
                      )}
                      <span>Simpan Prestasi</span>
                    </button>
                  </div>
                </div>
              </form>

              <div className="card-surface overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                  <h2 className="text-sm font-bold text-navy">
                    Daftar Prestasi ({data.prestasi.length})
                  </h2>
                </div>

                {data.prestasi.length === 0 ? (
                  <p className="p-8 text-center text-sm text-slate-500">
                    Belum ada prestasi yang dicatat pada periode ini.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {data.prestasi.map((item) => (
                      <div
                        key={item.id}
                        className="px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-navy">
                            {item.judul}
                          </h3>
                          <p className="text-xs text-slate-600 mt-0.5">
                            {item.nama ? `${item.nama} ` : ''}({item.nim}) &middot;{' '}
                            {item.tanggal}
                          </p>
                          {item.keterangan && (
                            <p className="text-xs text-slate-500 mt-1">
                              {item.keterangan}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void handleHapusPrestasi(item.id, item.judul)
                          }
                          disabled={deletingPrestasiId === item.id}
                          className="self-start sm:self-center inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 transition-colors"
                        >
                          {deletingPrestasiId === item.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="w-3.5 h-3.5" />
                          )}
                          <span>Hapus</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* IMPOR ANGGOTA & RESET PIN */}
          {section === 'impor' && (
            <div className="space-y-6">
              <div className="card-surface p-5 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-navy flex items-center gap-2">
                      <Upload className="w-5 h-5 text-gold-dark" />
                      <span>Impor Anggota dari CSV</span>
                    </h2>
                    <p className="text-xs text-slate-600 mt-1">
                      Format baris: <code className="font-mono">nim,nama</code>.
                      Data lama yang sama tidak akan menimpa PIN anggota.
                    </p>
                  </div>

                  <label className="btn-gold cursor-pointer text-xs py-2 shrink-0">
                    <FileSpreadsheet className="w-4 h-4" />
                    <span>Pilih File CSV</span>
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      onChange={handleCsvFileChange}
                      className="hidden"
                    />
                  </label>
                </div>

                <textarea
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  rows={5}
                  placeholder={'nim,nama\n231011400101,Ahmad Fauzi\n231011400102,Siti Rahmawati'}
                  className="input-field font-mono text-xs"
                />

                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <p className="text-xs font-medium text-slate-600">
                    Baris valid terdeteksi:{' '}
                    <span className="font-bold text-navy">
                      {parsedCsv.length} anggota
                    </span>
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleImporAnggota()}
                    disabled={importing || parsedCsv.length === 0}
                    className="btn-navy"
                  >
                    {importing ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Upload className="w-4 h-4" />
                    )}
                    <span>Impor Data Anggota</span>
                  </button>
                </div>
              </div>

              {/* Kelola & Reset PIN Anggota */}
              <div className="card-surface overflow-hidden">
                <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-navy" />
                    <h2 className="text-sm font-bold text-navy">
                      Daftar Anggota &amp; Reset PIN ({filteredMembers.length})
                    </h2>
                  </div>

                  <div className="relative sm:w-64">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={memberSearch}
                      onChange={(e) => setMemberSearch(e.target.value)}
                      placeholder="Cari NIM atau nama..."
                      className="input-field pl-9 py-2 text-xs"
                    />
                  </div>
                </div>

                {filteredMembers.length === 0 ? (
                  <p className="p-8 text-center text-sm text-slate-500">
                    Tidak ada data anggota yang sesuai.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-slate-50 border-b border-slate-200/80 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        <tr>
                          <th className="px-4 py-3">NIM</th>
                          <th className="px-4 py-3">Nama</th>
                          <th className="px-4 py-3 text-center">Hadir</th>
                          <th className="px-4 py-3 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredMembers.map((member) => (
                          <tr key={member.nim ?? member.nama} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3 font-mono text-xs text-slate-600">
                              {member.nim ?? '-'}
                            </td>
                            <td className="px-4 py-3 font-semibold text-navy">
                              {member.nama}
                            </td>
                            <td className="px-4 py-3 text-center text-xs text-slate-600">
                              {member.jumlah_hadir}x
                            </td>
                            <td className="px-4 py-3 text-right">
                              {member.nim ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleResetPin(member.nim!, member.nama)
                                  }
                                  disabled={resettingNim === member.nim}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-gold hover:bg-gold-soft hover:text-navy transition-colors"
                                >
                                  {resettingNim === member.nim ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <RotateCcw className="w-3.5 h-3.5" />
                                  )}
                                  <span>Reset PIN</span>
                                </button>
                              ) : null}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Modal Daftar Hadir Kegiatan */}
      {hadirModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-dark/50 backdrop-blur-[1px]"
          onClick={() => setHadirModal(null)}
        >
          <div
            className="card-surface w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden animate-panel-reveal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-gold-dark uppercase tracking-wide">
                  Daftar Hadir Kegiatan
                </p>
                <h2 className="text-base font-extrabold text-navy truncate">
                  {hadirModal.kegiatan.judul}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {hadirModal.hadir.length} peserta tercatat hadir
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHadirModal(null)}
                aria-label="Tutup daftar hadir"
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-navy"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
              {hadirModal.hadir.length === 0 ? (
                <p className="p-8 text-center text-sm text-slate-500">
                  Belum ada peserta yang melakukan presensi pada kegiatan ini.
                </p>
              ) : (
                hadirModal.hadir.map((row, idx) => (
                  <div
                    key={row.nim}
                    className="px-5 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-7 h-7 rounded-lg bg-navy-soft text-navy text-xs font-bold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-navy truncate">
                          {row.nama}
                        </p>
                        <p className="text-xs text-slate-500">
                          {row.nim} &middot; {formatWaktu(row.waktu)}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {row.bintang_intelektualitas ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-gold-soft border border-gold/30 px-2.5 py-0.5 text-xs font-bold text-navy">
                          <Star className="w-3 h-3 fill-gold text-gold" />
                          {row.bintang_intelektualitas}
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-400">
                          Belum dinilai
                        </span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
      {/* Edit Kegiatan Modal */}
      {editTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-navy-dark/50 backdrop-blur-[1px]"
          onClick={() => {
            if (!savingEdit) setEditTarget(null);
          }}
        >
          <form
            onSubmit={(e) => void handleSaveEditKegiatan(e)}
            onClick={(e) => e.stopPropagation()}
            className="card-surface w-full max-w-md p-5 sm:p-6 space-y-4 animate-panel-reveal"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-gold-dark">
                  Edit Kegiatan
                </p>
                <h2 className="text-base font-extrabold text-navy">
                  Perbarui Detail Agenda
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                disabled={savingEdit}
                aria-label="Tutup modal edit"
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-navy"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Judul Kegiatan
                </label>
                <input
                  type="text"
                  value={editJudul}
                  onChange={(e) => setEditJudul(e.target.value)}
                  className="input-field"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Jenis
                  </label>
                  <select
                    value={editJenis}
                    onChange={(e) => setEditJenis(e.target.value as JenisKegiatan)}
                    className="input-field"
                  >
                    <option value="Rapat">Rapat</option>
                    <option value="Kajian">Kajian</option>
                    <option value="Proker">Proker</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Waktu
                  </label>
                  <input
                    type="datetime-local"
                    value={editWaktu}
                    onChange={(e) => setEditWaktu(e.target.value)}
                    className="input-field"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Tempat
                </label>
                <input
                  type="text"
                  value={editTempat}
                  onChange={(e) => setEditTempat(e.target.value)}
                  className="input-field"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Link Google Maps (Opsional)
                </label>
                <input
                  type="url"
                  value={editMapsUrl}
                  onChange={(e) => setEditMapsUrl(e.target.value)}
                  placeholder="https://maps.google.com/..."
                  className="input-field"
                />
              </div>
            </div>

            <div className="flex items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                disabled={savingEdit}
                className="flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="btn-navy flex-1"
              >
                {savingEdit && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Simpan Perubahan</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Modal (replaces window.confirm) */}
      <ConfirmModal
        open={confirmState !== null}
        title={confirmState?.title ?? ''}
        description={confirmState?.description ?? ''}
        confirmLabel={confirmState?.confirmLabel}
        loading={confirmLoading}
        onCancel={() => {
          if (!confirmLoading) setConfirmState(null);
        }}
        onConfirm={() => {
          if (!confirmState) return;
          setConfirmLoading(true);
          void confirmState.action().finally(() => {
            setConfirmLoading(false);
            setConfirmState(null);
          });
        }}
      />

      {/* Mobile Bottom Navbar */}
      <nav
        aria-label="Navigasi bawah admin"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/90 bg-white/95 backdrop-blur lg:hidden"
      >
        <div className="grid grid-cols-5 h-16 px-1">
          {[
            { id: 'ringkasan' as const, label: 'Home', icon: LayoutDashboard },
            { id: 'kegiatan' as const, label: 'Agenda', icon: CalendarPlus },
            { id: 'peringkat' as const, label: 'Rank', icon: Trophy },
            { id: 'penilai' as const, label: 'Penilai', icon: Link2 },
          ].map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectSection(item.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${
                  active ? 'text-navy' : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                {active && (
                  <span className="absolute top-0 h-0.5 w-7 rounded-full bg-gold" />
                )}
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors ${
              section === 'prestasi' || section === 'impor'
                ? 'text-navy'
                : 'text-slate-400 hover:text-slate-600'
            }`}
          >
            {(section === 'prestasi' || section === 'impor') && (
              <span className="absolute top-0 h-0.5 w-7 rounded-full bg-gold" />
            )}
            <Menu className="h-5 w-5" />
            <span>Lainnya</span>
          </button>
        </div>
      </nav>
      <MateriPreviewModal
        target={materiPreview}
        onClose={() => setMateriPreview(null)}
      />
    </div>
  );
}

export default AdminView;
