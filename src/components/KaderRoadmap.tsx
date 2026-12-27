import { useEffect, useRef, useState } from 'react';
import { Route } from 'lucide-react';

interface MilestoneStep {
  code: string;
  title: string;
  subtitle: string;
  badge: string;
  desc: string;
  dotLeftPct: number;
  dotTopPct: number;
  stemDir: 'up' | 'down';
  stemHeight: number;
  align: 'left' | 'center' | 'right';
  threshold: number;
}

const MILESTONES: MilestoneStep[] = [
  {
    code: '01',
    title: 'MAPABA',
    subtitle: 'Masa Penerimaan Anggota Baru',
    badge: 'Mu’taqid',
    desc: 'Pintu awal mengenal PMII, nilai keislaman Aswaja, keindonesiaan, dan kesadaran pergerakan.',
    dotLeftPct: 24,
    dotTopPct: 65,
    stemDir: 'up',
    stemHeight: 130,
    align: 'left',
    threshold: 0.14,
  },
  {
    code: '02',
    title: 'PKD',
    subtitle: 'Pelatihan Kader Dasar',
    badge: 'Mujahid',
    desc: 'Penguatan ideologi, advokasi sosial, manajemen organisasi, dan keberanian berpikir kritis.',
    dotLeftPct: 48,
    dotTopPct: 73,
    stemDir: 'down',
    stemHeight: 72,
    align: 'center',
    threshold: 0.38,
  },
  {
    code: '03',
    title: 'PKL',
    subtitle: 'Pelatihan Kader Lanjut',
    badge: 'Mujtahid',
    desc: 'Analisis strategis, riset kebijakan publik, kepemimpinan kolektif, dan perluasan jejaring.',
    dotLeftPct: 49,
    dotTopPct: 33,
    stemDir: 'up',
    stemHeight: 82,
    align: 'center',
    threshold: 0.62,
  },
  {
    code: '04',
    title: 'PKN',
    subtitle: 'Pelatihan Kader Nasional',
    badge: 'Muharik',
    desc: 'Puncak kaderisasi formal untuk mencetak pemimpin strategis berwawasan kebangsaan dan global.',
    dotLeftPct: 76,
    dotTopPct: 36,
    stemDir: 'down',
    stemHeight: 120,
    align: 'right',
    threshold: 0.84,
  },
];

export function KaderRoadmap() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let rafId = 0;

    const updateProgress = () => {
      const el = sectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const start = vh * 0.82;
      const end = vh * 0.08 - rect.height * 0.25;
      const raw = (start - rect.top) / (start - end);
      setProgress(Math.max(0, Math.min(1, raw)));
    };

    const onScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(updateProgress);
    };

    updateProgress();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const revealPct = Math.min(100, Math.max(8, progress * 100));

  return (
    <section
      id="perjalanan"
      ref={sectionRef}
      className="relative overflow-hidden border-t border-slate-200/70 bg-white py-16 sm:py-24"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        {/* Heading */}
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF1F9] px-3 py-1 text-xs font-bold text-[#0B2C5D]">
            <Route className="h-3.5 w-3.5 text-[#D99100]" />
            Alur Kaderisasi Formal
          </span>
          <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Perjalanan Kader: <span className="text-[#0B2C5D]">MAPABA</span>{' '}
            hingga <span className="text-[#D99100]">PKN</span>
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-slate-500 sm:text-sm">
            Scroll ke bawah untuk menyusuri tahapan kaderisasi resmi PMII dari
            pintu awal anggota hingga jenjang pemimpin nasional.
          </p>
        </div>

        {/* DESKTOP: 3D Road + Clean Borderless Editorial Typography Milestones */}
        <div className="relative mx-auto mt-10 hidden w-full max-w-[1120px] pt-8 pb-24 md:block">
          <div className="relative w-full aspect-[1344/756]">
            {/* Faint base road */}
            <img
              src="/logos/road-3d.png"
              alt="Peta jalan kaderisasi PMII"
              className="pointer-events-none h-full w-full select-none object-contain opacity-15 mix-blend-multiply"
            />

            {/* Progressive full-color 3D road on scroll */}
            <img
              src="/logos/road-3d.png"
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full select-none object-contain mix-blend-multiply transition-[clip-path] duration-150 ease-out"
              style={{
                clipPath: `inset(0 ${100 - revealPct}% 0 0)`,
              }}
            />

            {/* 4 Clean Editorial Signposts (NO heavy boxes!) */}
            {MILESTONES.map((step) => {
              const active = progress >= step.threshold;
              const alignClass =
                step.align === 'left'
                  ? 'left-0 text-left'
                  : step.align === 'right'
                    ? 'right-0 text-right'
                    : '-translate-x-1/2 text-center';

              return (
                <div
                  key={step.code}
                  style={{
                    left: `${step.dotLeftPct}%`,
                    top: `${step.dotTopPct}%`,
                  }}
                  className="pointer-events-none absolute"
                >
                  {/* Pin dot directly on the road */}
                  <span
                    className={`absolute -left-3 -top-3 h-6 w-6 rounded-full transition-all duration-500 ${
                      active ? 'bg-[#F5A623]/30 scale-110' : 'bg-transparent scale-75'
                    }`}
                  />
                  <span
                    className={`absolute -left-2 -top-2 h-4 w-4 rounded-full border-2 border-white shadow-sm transition-colors duration-300 ${
                      active ? 'bg-[#F5A623]' : 'bg-slate-400'
                    }`}
                  />

                  {/* Crisp hairline vertical stem */}
                  <div
                    style={{
                      height: `${step.stemHeight}px`,
                      ...(step.stemDir === 'up'
                        ? { bottom: '6px' }
                        : { top: '6px' }),
                    }}
                    className={`absolute -left-px w-[1.5px] transition-all duration-500 ${
                      active ? 'bg-[#0B2C5D]' : 'bg-slate-300'
                    }`}
                  />

                  {/* Pure borderless editorial text */}
                  <div
                    style={
                      step.stemDir === 'up'
                        ? { bottom: `${step.stemHeight + 12}px` }
                        : { top: `${step.stemHeight + 12}px` }
                    }
                    className={`pointer-events-auto absolute w-[220px] lg:w-[245px] transition-all duration-500 ease-out ${alignClass} ${
                      active
                        ? 'opacity-100 translate-y-0'
                        : step.stemDir === 'up'
                          ? 'opacity-0 translate-y-3'
                          : 'opacity-0 -translate-y-3'
                    }`}
                  >
                    <p className="text-xs font-extrabold tracking-widest text-[#D99100]">
                      {step.code} &middot; {step.badge.toUpperCase()}
                    </p>
                    <h3 className="mt-0.5 text-xl font-black tracking-tight text-[#0B2C5D]">
                      {step.title}
                    </h3>
                    <div
                      className={`mt-1 h-[2px] w-10 bg-[#F5A623] ${
                        step.align === 'right'
                          ? 'ml-auto'
                          : step.align === 'center'
                            ? 'mx-auto'
                            : ''
                      }`}
                    />
                    <p className="mt-1.5 text-[11px] font-bold text-slate-700">
                      {step.subtitle}
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                      {step.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* MOBILE: Clean Vertical Road Rail + Borderless Steps */}
        <div className="mt-8 space-y-6 md:hidden">
          <img
            src="/logos/road-3d.png"
            alt="Peta jalan kaderisasi PMII"
            className="w-full object-contain mix-blend-multiply"
          />

          <div className="relative pl-10 space-y-7">
            <div className="absolute bottom-2 left-2.5 top-2 w-3 rounded-full bg-[#0B2C5D]">
              <div className="absolute inset-y-2 left-1/2 w-0.5 -translate-x-1/2 border-l-2 border-dashed border-white/30" />
              <div
                className="mx-auto w-1 rounded-full bg-[#F5A623] transition-all duration-150"
                style={{ height: `${Math.round(revealPct)}%` }}
              />
            </div>

            {MILESTONES.map((step, idx) => {
              const active = progress >= idx * 0.2;
              return (
                <div
                  key={step.code}
                  className={`relative transition-all duration-500 ${
                    active ? 'opacity-100 translate-x-0' : 'opacity-40 translate-x-2'
                  }`}
                >
                  <span
                    className={`absolute -left-[34px] top-1.5 h-4 w-4 rounded-full border-2 border-white shadow ${
                      active ? 'bg-[#F5A623]' : 'bg-slate-400'
                    }`}
                  />
                  <p className="text-[11px] font-extrabold tracking-widest text-[#D99100]">
                    {step.code} &middot; {step.badge.toUpperCase()}
                  </p>
                  <h3 className="mt-0.5 text-lg font-black text-[#0B2C5D]">
                    {step.title}
                  </h3>
                  <p className="text-xs font-bold text-slate-700">
                    {step.subtitle}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    {step.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

export default KaderRoadmap;
