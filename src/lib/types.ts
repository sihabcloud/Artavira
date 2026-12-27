export type JenisKegiatan = 'Rapat' | 'Kajian' | 'Proker';

export type PeranPenilai = 'ketua' | 'pengurus';

export type KriteriaPenilaiKey =
  | 'integritas'
  | 'loyalitas'
  | 'kontribusi'
  | 'solidaritas';

export type KriteriaKey =
  | 'integritas'
  | 'intelektualitas'
  | 'loyalitas'
  | 'kontribusi'
  | 'solidaritas'
  | 'keaktifan';

export type KategoriKeaktifan = 'Sangat aktif' | 'Aktif' | 'Kurang aktif';

export interface KriteriaBreakdown {
  integritas: number;
  intelektualitas: number;
  loyalitas: number;
  kontribusi: number;
  solidaritas: number;
  keaktifan: number;
}

export interface RincianPenilaian {
  pemateri_count?: number;
  ketua_score?: number;
  pengurus_score?: number;
}

export interface LeaderboardItem {
  peringkat?: number;
  nim?: string;
  nama: string;
  avatar_url?: string | null;
  total_bintang: number;
  jumlah_hadir: number;
  persentase_hadir?: number;
  kategori?: KategoriKeaktifan;
  kriteria: KriteriaBreakdown;
  rincian?: RincianPenilaian;
}

export interface AnggotaStats {
  nama?: string;
  total_bintang: number;
  jumlah_hadir: number;
  total_kegiatan?: number;
  persentase_hadir?: number;
  kategori?: KategoriKeaktifan;
  streak_hadir?: number;
  selisih_top5?: number | null;
  kriteria?: KriteriaBreakdown;
  rincian?: RincianPenilaian;
  peringkat?: number | null;
}

export interface KegiatanAnggota {
  id: string;
  periode: string;
  judul: string;
  jenis: JenisKegiatan;
  waktu: string;
  tempat: string;
  buka: boolean;
  sudah_hadir: boolean;
  nilai_pemateri?: number | null;
  maps_url?: string | null;
  materi_url?: string | null;
  materi_nama?: string | null;
  materi_tipe?: string | null;
}

export interface KegiatanAdmin {
  id: string;
  periode: string;
  judul: string;
  jenis: JenisKegiatan;
  waktu: string;
  tempat: string;
  buka: boolean;
  kode: string;
  token: string;
  jumlah_hadir?: number;
  maps_url?: string | null;
  materi_url?: string | null;
  materi_nama?: string | null;
  materi_tipe?: string | null;
}

export interface DaftarHadirItem {
  nim: string;
  nama: string;
  waktu: string;
  bintang_intelektualitas: number | null;
}

export interface DaftarHadirResponse {
  kegiatan: KegiatanAdmin;
  hadir: DaftarHadirItem[];
}

export interface PrestasiItem {
  id: string;
  periode: string;
  nim: string;
  nama?: string;
  judul: string;
  tanggal: string;
  keterangan?: string | null;
}

export interface PenilaiTokenItem {
  id: string;
  periode: string;
  peran: PeranPenilai;
  label: string;
  token: string;
  aktif: boolean;
  created_at: string;
  jumlah_dinilai?: number;
}

export interface AnggotaData {
  nama: string;
  avatar_url?: string | null;
  periode: string;
  kegiatan: KegiatanAnggota[];
  top5: LeaderboardItem[];
  stats_saya?: AnggotaStats;
  updated_at?: string;
}

export interface AdminData {
  periode: string;
  total_kegiatan?: number;
  kegiatan: KegiatanAdmin[];
  peringkat: LeaderboardItem[];
  prestasi: PrestasiItem[];
  penilai: PenilaiTokenItem[];
  push_configured?: boolean;
  push_sent?: number;
  updated_at?: string;
}

export interface PemateriPeserta {
  nim: string;
  nama: string;
  avatar_url?: string | null;
  waktu?: string;
  bintang: number | null;
}

export interface PemateriData {
  kegiatan: {
    id: string;
    periode: string;
    judul: string;
    jenis: JenisKegiatan;
    waktu: string;
    tempat: string;
    buka: boolean;
    maps_url?: string | null;
    materi_url?: string | null;
    materi_nama?: string | null;
    materi_tipe?: string | null;
  };
  peserta: PemateriPeserta[];
}

export interface PenilaiAnggotaItem {
  nim: string;
  nama: string;
  avatar_url?: string | null;
  catatan?: string;
  nilai: Partial<Record<KriteriaPenilaiKey, number | null>>;
}

export interface PenilaiKriteriaData {
  penilai: {
    id: string;
    periode: string;
    peran: PeranPenilai;
    label: string;
    aktif?: boolean;
  };
  anggota: PenilaiAnggotaItem[];
}

export interface ImporAnggotaRow {
  nim: string;
  nama: string;
}

export type ApiAction =
  | 'masuk'
  | 'absen'
  | 'gantiPin'
  | 'admin'
  | 'buat'
  | 'editKegiatan'
  | 'hapusKegiatan'
  | 'status'
  | 'resetPin'
  | 'imporAnggota'
  | 'prestasi'
  | 'hapusPrestasi'
  | 'buatPenilai'
  | 'hapusPenilai'
  | 'daftarHadir'
  | 'pemateri'
  | 'nilai'
  | 'resetNilai'
  | 'penilai'
  | 'nilaiKriteria'
  | 'resetNilaiKriteria'
  | 'catatanPenilai'
  | 'uploadMateri'
  | 'hapusMateri'
  | 'getVapidPublicKey'
  | 'subscribePush'
  | 'unsubscribePush'
  | 'testPush'
  | 'setAvatar'
  | 'uploadAvatar'
  | 'publicLeaderboard';

export interface ApiActionMap {
  masuk: {
    req: { nim: string; pin: string };
    res: AnggotaData;
  };
  absen: {
    req: { nim: string; pin: string; id: string; kode: string };
    res: AnggotaData;
  };
  gantiPin: {
    req: { nim: string; pin_lama: string; pin_baru: string };
    res: { pesan: string };
  };
  admin: {
    req: { password: string };
    res: AdminData;
  };
  buat: {
    req: {
      password: string;
      judul: string;
      jenis: JenisKegiatan;
      waktu: string;
      tempat: string;
      maps_url?: string;
    };
    res: AdminData;
  };
  editKegiatan: {
    req: {
      password: string;
      id: string;
      judul: string;
      jenis: JenisKegiatan;
      waktu: string;
      tempat: string;
      maps_url?: string;
    };
    res: AdminData;
  };
  uploadMateri: {
    req: {
      password: string;
      id: string;
      filename: string;
      content_type: string;
      base64: string;
    };
    res: AdminData;
  };
  hapusMateri: {
    req: {
      password: string;
      id: string;
    };
    res: AdminData;
  };
  getVapidPublicKey: {
    req: Record<string, never>;
    res: { publicKey: string };
  };
  subscribePush: {
    req: {
      endpoint: string;
      p256dh: string;
      auth: string;
      nim?: string;
    };
    res: { ok: true };
  };
  unsubscribePush: {
    req: { endpoint: string };
    res: { ok: true };
  };
  testPush: {
    req: { password: string };
    res: {
      configured: boolean;
      total_subs: number;
      sent: number;
      failed: number;
      last_error?: string;
    };
  };
  setAvatar: {
    req: { nim: string; pin: string; avatar_url: string | null };
    res: AnggotaData;
  };
  uploadAvatar: {
    req: {
      nim: string;
      pin: string;
      filename: string;
      content_type: string;
      base64: string;
    };
    res: AnggotaData;
  };
  publicLeaderboard: {
    req: Record<string, never>;
    res: {
      periode: string;
      total_kegiatan: number;
      total_anggota: number;
      items: LeaderboardItem[];
      updated_at: string;
    };
  };
  hapusKegiatan: {
    req: { password: string; id: string };
    res: AdminData;
  };
  status: {
    req: { password: string; id: string; buka: boolean };
    res: AdminData;
  };
  resetPin: {
    req: { password: string; nim: string };
    res: AdminData;
  };
  imporAnggota: {
    req: { password: string; rows: ImporAnggotaRow[] };
    res: AdminData;
  };
  prestasi: {
    req: {
      password: string;
      nim: string;
      judul: string;
      tanggal: string;
      keterangan?: string;
    };
    res: AdminData;
  };
  hapusPrestasi: {
    req: { password: string; id: string };
    res: AdminData;
  };
  buatPenilai: {
    req: { password: string; peran: PeranPenilai; label: string };
    res: AdminData;
  };
  hapusPenilai: {
    req: { password: string; id: string };
    res: AdminData;
  };
  daftarHadir: {
    req: { password: string; id: string };
    res: DaftarHadirResponse;
  };
  pemateri: {
    req: { token: string };
    res: PemateriData;
  };
  nilai: {
    req: { token: string; nim: string; bintang: number };
    res: PemateriData;
  };
  resetNilai: {
    req: { token: string; nim: string };
    res: PemateriData;
  };
  penilai: {
    req: { token: string };
    res: PenilaiKriteriaData;
  };
  nilaiKriteria: {
    req: {
      token: string;
      nim: string;
      kriteria: KriteriaPenilaiKey;
      bintang: number;
    };
    res: PenilaiKriteriaData;
  };
  resetNilaiKriteria: {
    req: {
      token: string;
      nim: string;
      kriteria?: KriteriaPenilaiKey;
    };
    res: PenilaiKriteriaData;
  };
  catatanPenilai: {
    req: { token: string; nim: string; catatan: string };
    res: PenilaiKriteriaData;
  };
}

export interface ApiSuccess<T> {
  ok: true;
  data: T;
}

export interface ApiFailure {
  ok: false;
  error: string;
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

export interface KriteriaMeta {
  key: KriteriaKey;
  label: string;
  sumber: string;
  deskripsi: string;
}

export const KRITERIA_META: KriteriaMeta[] = [
  {
    key: 'integritas',
    label: 'Integritas',
    sumber: 'Ketua & Pengurus',
    deskripsi: 'Kejujuran, tanggung jawab, dan konsistensi sikap.',
  },
  {
    key: 'intelektualitas',
    label: 'Intelektualitas',
    sumber: 'Pemateri',
    deskripsi: 'Kedalaman berpikir, partisipasi diskusi, dan pemahaman materi.',
  },
  {
    key: 'loyalitas',
    label: 'Loyalitas',
    sumber: 'Ketua & Pengurus',
    deskripsi: 'Komitmen terhadap organisasi dan kebersamaan angkatan.',
  },
  {
    key: 'kontribusi',
    label: 'Kontribusi',
    sumber: 'Ketua & Pengurus',
    deskripsi: 'Inisiatif nyata dan peran aktif dalam setiap agenda.',
  },
  {
    key: 'solidaritas',
    label: 'Solidaritas',
    sumber: 'Ketua & Pengurus',
    deskripsi: 'Kepedulian, kerja sama tim, dan dukungan antaranggota.',
  },
  {
    key: 'keaktifan',
    label: 'Keaktifan',
    sumber: 'Otomatis dari Absensi PMII Komnivpam',
    deskripsi: 'Total kehadiran kegiatan pada periode berjalan (1 hadir = 1 poin).',
  },
];
