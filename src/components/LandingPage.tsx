import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Compass,
  Flag,
  HeartHandshake,
  Landmark,
  Lightbulb,
  Loader2,
  LogIn,
  ShieldCheck,
  Trophy,
  Users,
} from 'lucide-react';
import { callApi } from '../lib/api';
import type { LeaderboardItem } from '../lib/types';
import { Leaderboard } from './Leaderboard';
import { ScrollReveal } from './ScrollReveal';
import { KaderRoadmap } from './KaderRoadmap';

export interface LandingPageProps {
  onGoToLogin: () => void;
}

const ORG_LOGOS = [
  {
    name: 'PMII UNPAM',
    sub: 'Komisariat',
    src: '/logos/pmii-unpam.png',
    ig: 'https://www.instagram.com/pmiiunpam?jplx=enBkcjA3NG00amtk',
  },
  {
    name: 'KOPRI V-03',
    sub: 'Korps PMII Putri',
    src: '/logos/kopri-unpam.png',
    ig: 'https://www.instagram.com/koprikomnivpam?lqvp=bTY1N2FwdmJhbXF6',
  },
  {
    name: 'Arthavira XV',
    sub: 'Angkatan XV',
    src: '/logo-arthavira.png?v=3',
    ig: 'https://www.instagram.com/arthavira.15?knvt=MXZvZG1pZWRyMmE1Zw==',
  },
  {
    name: 'Rayon Hukum',
    sub: 'Fakultas Hukum',
    src: '/logos/rayon-hukum.png',
    ig: 'https://www.instagram.com/pmii_rafahum_official?knvt=MTNxb3I1OW93MnJhaw==',
  },
  {
    name: 'RAFATEK',
    sub: 'Fakultas Teknik',
    src: '/logos/rayon-teknik.png',
    ig: 'https://www.instagram.com/rayonfakultasteknik?lqvp=MnZqdjR4cnJwcXhh',
  },
  {
    name: 'Rayon Kesehatan',
    sub: 'Persiapan Kesehatan',
    src: '/logos/rayon-kesehatan.png',
    ig: 'https://www.instagram.com/pmii_rafakes_?lqvp=a3E5OHY4aXM0MG1z',
  },
  {
    name: 'Rayon Ekonomi',
    sub: 'Fakultas Ekonomi',
    src: '/logos/rayon-ekonomi.png',
    ig: 'https://www.instagram.com/pmii.rafakom?fqnt=MXc4MWZoZGZycXZwNQ==',
  },
];

const TRILOGI = [
  {
    title: 'Dzikir',
    desc: 'Kedalaman spiritual berlandaskan Islam Ahlussunnah wal Jamaah sebagai pijakan moral kader pergerakan.',
    icon: ShieldCheck,
  },
  {
    title: 'Fikir',
    desc: 'Ketajaman nalar kritis, riset intelektual, dan rekonstruksi pemikiran yang adaptif terhadap perkembangan zaman.',
    icon: Lightbulb,
  },
  {
    title: 'Amal Saleh',
    desc: 'Kepedulian sosial nyata, advokasi kebijakan publik, dan pengabdian tulus kepada masyarakat serta bangsa.',
    icon: HeartHandshake,
  },
];

const TIMELINE = [
  {
    year: '17 April 1960',
    title: 'Kelahiran PMII Nasional',
    desc: 'Didirikan di Surabaya atas kebutuhan menghadirkan wadah independen bagi mahasiswa Nahdliyin untuk mengawal nilai keislaman dan kebangsaan.',
  },
  {
    year: 'Era Komisariat',
    title: 'PMII Komisariat Universitas Pamulang',
    desc: 'Tumbuh dari dinamika kolektif mahasiswa Nahdliyin UNPAM sebagai ruang kaderisasi formal dan informal yang kritis serta responsif terhadap isu publik Tangerang Selatan hingga nasional.',
  },
  {
    year: '2026 – 2027',
    title: 'Angkatan Arthavira XV',
    desc: 'Melanjutkan estafet pergerakan dengan semangat Bersama, Berpikir, dan Bergerak — terintegrasi dalam ekosistem presensi dan evaluasi kader 6 kriteria.',
  },
];

export function LandingPage({ onGoToLogin }: LandingPageProps) {
  const [items, setItems] = useState<LeaderboardItem[]>([]);
  const [totalKegiatan, setTotalKegiatan] = useState<number>(0);
  const [totalAnggota, setTotalAnggota] = useState<number>(106);
  const [periode, setPeriode] = useState<string>('2026-2027');
  const [updatedAt, setUpdatedAt] = useState<string | undefined>(undefined);
  const [loadingLb, setLoadingLb] = useState<boolean>(true);
  const [activeTrilogi, setActiveTrilogi] = useState<number>(0);

  useEffect(() => {
    let active = true;
    callApi('publicLeaderboard', {})
      .then((res) => {
        if (!active) return;
        setItems(res.items ?? []);
        setTotalKegiatan(res.total_kegiatan ?? 0);
        setTotalAnggota(res.total_anggota || 106);
        setPeriode(res.periode || '2026-2027');
        setUpdatedAt(res.updated_at);
      })
      .catch(() => {
        // Jika Edge Function publicLeaderboard belum di-deploy, tampilkan state kosong elegan
      })
      .finally(() => {
        if (active) setLoadingLb(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-screen bg-[#F7F9FC] text-slate-900">
      {/* HERO SECTION (Inspired by clean navy-to-light gradient landing reference) */}
      <div className="relative overflow-hidden bg-gradient-to-b from-[#071A3B] via-[#0B2C5D] to-[#2B5D9E] text-white">
        {/* Subtle decorative light glow */}
        <div className="pointer-events-none absolute -top-24 left-1/2 h-96 w-[900px] -translate-x-1/2 rounded-full bg-[#F5A623]/15 blur-3xl" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#F7F9FC] to-transparent" />

        {/* Sticky-style Floating Pill Navbar */}
        <header className="relative z-20 mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 pt-5 sm:px-6">
          <a href="#beranda" className="flex items-center gap-2.5 min-w-0">
            <img
              src="/logo-arthavira.png?v=3"
              alt="Arthavira XV"
              className="h-9 w-9 rounded-xl bg-white/95 object-contain p-1 shadow-sm"
            />
            <span className="truncate text-sm font-extrabold tracking-tight text-white sm:text-base">
              PMII UNPAM
            </span>
          </a>

          <nav className="hidden items-center gap-1 rounded-full border border-white/20 bg-white/10 p-1 backdrop-blur-md md:flex">
            <a
              href="#beranda"
              className="rounded-full bg-white px-4 py-1.5 text-xs font-bold text-[#0B2C5D] shadow-sm transition-colors"
            >
              Beranda
            </a>
            <a
              href="#sejarah"
              className="rounded-full px-4 py-1.5 text-xs font-semibold text-white/90 hover:bg-white/10 hover:text-white transition-colors"
            >
              Sejarah
            </a>
            <a
              href="#perjalanan"
              className="rounded-full px-4 py-1.5 text-xs font-semibold text-white/90 hover:bg-white/10 hover:text-white transition-colors"
            >
              Perjalanan
            </a>
            <a
              href="#rayon"
              className="rounded-full px-4 py-1.5 text-xs font-semibold text-white/90 hover:bg-white/10 hover:text-white transition-colors"
            >
              Rayon
            </a>
            <a
              href="#leaderboard"
              className="rounded-full px-4 py-1.5 text-xs font-semibold text-white/90 hover:bg-white/10 hover:text-white transition-colors"
            >
              Leaderboard
            </a>
          </nav>

          <button
            type="button"
            onClick={onGoToLogin}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#F5A623] px-4 py-2 text-xs font-extrabold text-[#082046] shadow-gold transition-all hover:bg-[#FBC25E] active:scale-[0.98] sm:px-5 sm:text-sm"
          >
            <LogIn className="h-4 w-4" />
            <span>Masuk</span>
          </button>
        </header>

        {/* Hero Content */}
        <section
          id="beranda"
          className="relative z-10 mx-auto max-w-6xl px-4 pb-24 pt-10 text-center sm:px-6 sm:pb-28 sm:pt-14"
        >
          {/* Floating White Pill Logo Showcase (Exact vibe of user's banner) */}
          <div className="mx-auto mb-8 inline-flex max-w-full flex-wrap items-center justify-center gap-3 rounded-3xl border border-white/50 bg-white px-4 py-3 shadow-2xl sm:gap-5 sm:rounded-full sm:px-7 sm:py-3.5">
            {ORG_LOGOS.map((logo) => (
              <a
                key={logo.name}
                href={logo.ig}
                target="_blank"
                rel="noopener noreferrer"
                title={`Instagram ${logo.name} (${logo.sub})`}
                aria-label={`Buka Instagram ${logo.name}`}
                className="flex h-10 w-10 items-center justify-center transition-transform duration-150 hover:scale-110 sm:h-12 sm:w-12"
              >
                <img
                  src={logo.src}
                  alt={logo.name}
                  className="max-h-full max-w-full object-contain"
                />
              </a>
            ))}
          </div>

          <div className="mx-auto max-w-3xl">
            <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl">
              Rumah Kaderisasi Progresif,{' '}
              <span className="text-[#F5A623]">Intelektual</span> &amp; Berintegritas
            </h1>

            <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-slate-200 sm:text-base">
              Wadah pergerakan mahasiswa Islam berlandaskan{' '}
              <strong className="text-white">Ahlussunnah wal Jamaah</strong> di
              Universitas Pamulang — terintegrasi dengan sistem presensi &amp;
              pemeringkatan kader 6 kriteria.
            </p>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={onGoToLogin}
                className="inline-flex items-center gap-2 rounded-full bg-[#F5A623] px-6 py-3 text-sm font-extrabold text-[#082046] shadow-gold transition-all hover:bg-[#FBC25E] active:scale-[0.98]"
              >
                <span>Masuk Presensi &amp; Dashboard</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <a
                href="#leaderboard"
                className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-6 py-3 text-sm font-bold text-white backdrop-blur transition-colors hover:bg-white/20"
              >
                <Trophy className="h-4 w-4 text-[#F5A623]" />
                <span>Lihat Leaderboard</span>
              </a>
            </div>
          </div>
        </section>
      </div>

      {/* IMPACT METRICS STRIP */}
      <section className="relative z-20 mx-auto -mt-12 max-w-5xl px-4 sm:px-6">
        <ScrollReveal direction="scale">
          <div className="grid grid-cols-2 gap-3 rounded-3xl border border-slate-200/80 bg-white p-4 shadow-elevated sm:grid-cols-4 sm:gap-4 sm:p-6">
            <div className="rounded-2xl bg-[#F7F9FC] p-3 text-center sm:p-4">
              <p className="text-xl font-extrabold text-[#0B2C5D] sm:text-2xl">
                1960
              </p>
              <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
                Berdiri Nasional (17 Apr)
              </p>
            </div>
            <div className="rounded-2xl bg-[#F7F9FC] p-3 text-center sm:p-4">
              <p className="text-xl font-extrabold text-[#0B2C5D] sm:text-2xl">
                {totalAnggota}+
              </p>
              <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
                Kader Arthavira XV
              </p>
            </div>
            <div className="rounded-2xl bg-[#F7F9FC] p-3 text-center sm:p-4">
              <p className="text-xl font-extrabold text-[#D99100] sm:text-2xl">
                {totalKegiatan}
              </p>
              <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
                Agenda Periode {periode}
              </p>
            </div>
            <div className="rounded-2xl bg-[#F7F9FC] p-3 text-center sm:p-4">
              <p className="text-xl font-extrabold text-[#0B2C5D] sm:text-2xl">
                6 Kriteria
              </p>
              <p className="mt-0.5 text-[11px] font-semibold text-slate-500">
                Sistem Evaluasi Kader
              </p>
            </div>
          </div>
        </ScrollReveal>
      </section>

      {/* SEJARAH & PROFIL SECTION (Editorial Timeline + Interactive Trilogi) */}
      <section id="sejarah" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
        <ScrollReveal className="max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF1F9] px-3 py-1 text-xs font-bold text-[#0B2C5D]">
            <BookOpen className="h-3.5 w-3.5 text-[#D99100]" />
            Profil &amp; Sejarah Organisasi
          </span>
          <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Jejak Langkah <span className="text-[#0B2C5D]">PMII Komisariat</span>{' '}
            Universitas Pamulang
          </h2>
        </ScrollReveal>

        <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch">
          {/* Left: Sleek Vertical Timeline */}
          <div className="lg:col-span-7 flex flex-col justify-between">
            <div className="relative pl-7 sm:pl-9 space-y-7">
              {/* Vertical rail */}
              <div className="absolute bottom-2 left-[11px] top-2 w-0.5 bg-gradient-to-b from-[#F5A623] via-[#0B2C5D]/35 to-[#0B2C5D]/10 sm:left-[13px]" />

              {TIMELINE.map((step, idx) => (
                <ScrollReveal key={step.year} direction="left" delayMs={idx * 90}>
                  <div className="relative">
                    {/* Node dot */}
                    <span
                      className={`absolute -left-[25px] top-1.5 flex h-4 w-4 items-center justify-center rounded-full ring-4 ring-[#F7F9FC] sm:-left-[29px] ${
                        idx === 0
                          ? 'bg-[#F5A623]'
                          : idx === 1
                            ? 'bg-[#0B2C5D]'
                            : 'bg-[#1D4E89]'
                      }`}
                    />
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[#D99100]">
                      {step.year}
                    </span>
                    <h3 className="mt-0.5 text-lg font-extrabold text-slate-900">
                      {step.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                      {step.desc}
                    </p>
                  </div>
                </ScrollReveal>
              ))}
            </div>
          </div>

          {/* Right: Interactive Trilogi Panel */}
          <ScrollReveal direction="right" delayMs={120} className="lg:col-span-5 flex">
            <div className="flex w-full flex-col justify-between rounded-3xl bg-gradient-to-br from-[#071A3B] via-[#0B2C5D] to-[#123B78] p-6 text-white shadow-elevated sm:p-7">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#F5A623]">
                  <Landmark className="h-4 w-4" />
                  <span>Trilogi PMII</span>
                </div>
                <h3 className="mt-2 text-2xl font-extrabold tracking-tight">
                  Dzikir, Fikir &amp; Amal Saleh
                </h3>

                {/* Interactive Segmented Switcher */}
                <div className="mt-5 grid grid-cols-3 gap-1 rounded-2xl bg-white/10 p-1">
                  {TRILOGI.map((item, idx) => (
                    <button
                      key={item.title}
                      type="button"
                      onClick={() => setActiveTrilogi(idx)}
                      className={`rounded-xl py-2 text-xs font-bold transition-all ${
                        activeTrilogi === idx
                          ? 'bg-[#F5A623] text-[#082046] shadow-sm'
                          : 'text-slate-200 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      {item.title}
                    </button>
                  ))}
                </div>

                {/* Active Trilogi Content */}
                {(() => {
                  const activeItem = TRILOGI[activeTrilogi];
                  const Icon = activeItem.icon;
                  return (
                    <div
                      key={activeItem.title}
                      className="animate-panel-reveal mt-5 rounded-2xl border border-white/15 bg-white/10 p-5"
                    >
                      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#F5A623]/20 text-[#F5A623]">
                        <Icon className="h-5 w-5" />
                      </div>
                      <h4 className="mt-3 text-lg font-extrabold text-white">
                        {activeItem.title}
                      </h4>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-200">
                        {activeItem.desc}
                      </p>
                    </div>
                  );
                })()}
              </div>

              <p className="mt-6 border-t border-white/10 pt-4 text-[11px] font-medium text-slate-300">
                Sumber profil resmi:{' '}
                <a
                  href="https://pmiiunpam.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-[#F5A623] hover:underline"
                >
                  pmiiunpam.com
                </a>
              </p>
            </div>
          </ScrollReveal>
        </div>

        {/* Unified Split Panel: Visi & Misi */}
        <ScrollReveal delayMs={100} className="mt-10">
          <div className="grid grid-cols-1 divide-y divide-slate-200/80 overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-card md:grid-cols-2 md:divide-x md:divide-y-0">
            <div className="p-6 sm:p-7">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EBF1F9] text-[#0B2C5D]">
                  <Compass className="h-5 w-5" />
                </div>
                <h3 className="text-lg font-extrabold text-[#0B2C5D]">Visi</h3>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                Membangun kesadaran kolektif kader agar menjadi insan pergerakan
                yang progresif, kolaboratif, dan adaptif terhadap tantangan zaman
                dengan berpegang teguh pada nilai keislaman Aswaja dan
                keindonesiaan.
              </p>
            </div>

            <div className="p-6 sm:p-7">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FEF7E6] text-[#B47700]">
                  <Flag className="h-5 w-5" />
                </div>
                <h3 className="text-lg font-extrabold text-[#0B2C5D]">Misi</h3>
              </div>
              <ul className="mt-3 space-y-2 text-sm leading-relaxed text-slate-600">
                <li className="flex items-start gap-2">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#F5A623]" />
                  <span>Kaderisasi berkelanjutan berlandaskan Dzikir, Fikir, dan Amal Saleh.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#F5A623]" />
                  <span>Rekonstruksi intelektual serta adaptasi ilmu pengetahuan dan teknologi.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#F5A623]" />
                  <span>Advokasi kebijakan dan pengabdian sosial nyata di tengah masyarakat.</span>
                </li>
              </ul>
            </div>
          </div>
        </ScrollReveal>
      </section>

      {/* PERJALANAN KADER: MAPABA -> PKD -> PKL -> PKN */}
      <KaderRoadmap />

      {/* RAYON & BADAN SEMI OTONOM */}
      <section id="rayon" className="border-y border-slate-200/70 bg-white py-14 sm:py-16">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <ScrollReveal className="text-center max-w-2xl mx-auto">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF7E6] px-3 py-1 text-xs font-bold text-[#B47700]">
              <Users className="h-3.5 w-3.5" />
              Struktur &amp; Elemen
            </span>
            <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              Rayon &amp; Korps di Bawah Naungan PMII UNPAM
            </h2>
          </ScrollReveal>

          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-7">
            {ORG_LOGOS.map((org, idx) => (
              <ScrollReveal key={org.name} delayMs={idx * 45} direction="scale">
                <a
                  href={org.ig}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Buka Instagram ${org.name}`}
                  className="flex h-full flex-col items-center rounded-2xl border border-slate-200/80 bg-[#F9FBFE] p-4 text-center transition-all hover:-translate-y-0.5 hover:border-[#0B2C5D]/25 hover:shadow-card"
                >
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white p-2 shadow-sm ring-1 ring-slate-100">
                    <img
                      src={org.src}
                      alt={org.name}
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                  <p className="mt-3 text-xs font-extrabold text-[#0B2C5D]">
                    {org.name}
                  </p>
                  <p className="mt-0.5 text-[10px] font-medium text-slate-500">
                    {org.sub}
                  </p>
                </a>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* PUBLIC LEADERBOARD SECTION (Same 3D Podium + 6 Criteria Dropdown) */}
      <section id="leaderboard" className="mx-auto max-w-4xl px-4 py-16 sm:px-6 sm:py-20">
        <ScrollReveal className="mb-6 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF1F9] px-3 py-1 text-xs font-bold text-[#0B2C5D]">
            <Trophy className="h-3.5 w-3.5 text-[#D99100]" />
            Peringkat Terbuka Periode {periode}
          </span>
          <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Leaderboard Kader Arthavira XV
          </h2>
          <p className="mx-auto mt-1.5 max-w-xl text-xs text-slate-500 sm:text-sm">
            Diurutkan berdasarkan akumulasi bintang 6 kriteria (Integritas,
            Intelektualitas, Loyalitas, Kontribusi, Solidaritas, dan Keaktifan).
            Klik nama kader untuk melihat rincian indikator statistiknya.
          </p>
        </ScrollReveal>

        <ScrollReveal delayMs={80} direction="scale">
          {loadingLb ? (
            <div className="card-surface flex flex-col items-center justify-center py-14">
              <Loader2 className="h-7 w-7 animate-spin text-[#0B2C5D]" />
              <p className="mt-2.5 text-xs font-semibold text-slate-500">
                Memuat leaderboard terkini...
              </p>
            </div>
          ) : (
            <Leaderboard
              items={items}
              mode="anggota"
              totalKegiatan={totalKegiatan}
              updatedAt={updatedAt}
              title="Leaderboard"
            />
          )}
        </ScrollReveal>
      </section>

      {/* FOOTER */}
      <footer className="bg-[#071A3B] text-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-center sm:flex-row sm:px-6 sm:text-left">
          <div className="flex items-center gap-3">
            <img
              src="/logo-arthavira.png?v=3"
              alt="Arthavira XV"
              className="h-10 w-10 rounded-xl bg-white p-1 object-contain"
            />
            <div>
              <p className="text-sm font-extrabold">
                PMII Komisariat Universitas Pamulang
              </p>
              <p className="text-xs text-slate-300">
                Angkatan Arthavira XV &middot; Bersama &bull; Berpikir &bull; Bergerak
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs font-semibold text-slate-300">
            <a href="#sejarah" className="hover:text-[#F5A623] transition-colors">
              Sejarah
            </a>
            <a href="#leaderboard" className="hover:text-[#F5A623] transition-colors">
              Leaderboard
            </a>
            <a
              href="https://pmiiunpam.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#F5A623] transition-colors"
            >
              pmiiunpam.com
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default LandingPage;
