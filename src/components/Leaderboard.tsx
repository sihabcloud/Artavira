import { useMemo, useState } from 'react';
import {
  Award,
  Brain,
  CalendarCheck,
  ChevronDown,
  ChevronUp,
  Crown,
  HandCoins,
  HeartHandshake,
  RefreshCw,
  ShieldCheck,
  Star,
  Trophy,
  Users,
} from 'lucide-react';
import type {
  KategoriKeaktifan,
  KriteriaKey,
  LeaderboardItem,
} from '../lib/types';
import { KRITERIA_META } from '../lib/types';

export interface LeaderboardProps {
  items: LeaderboardItem[];
  mode: 'anggota' | 'admin';
  totalKegiatan?: number;
  updatedAt?: string;
  title?: string;
}

const KRITERIA_STYLE: Record<
  KriteriaKey,
  {
    icon: typeof ShieldCheck;
    barClass: string;
    iconBgClass: string;
    iconColorClass: string;
  }
> = {
  integritas: {
    icon: ShieldCheck,
    barClass: 'bg-[#0B2C5D]',
    iconBgClass: 'bg-[#EBF1F9]',
    iconColorClass: 'text-[#0B2C5D]',
  },
  intelektualitas: {
    icon: Brain,
    barClass: 'bg-indigo-500',
    iconBgClass: 'bg-indigo-50',
    iconColorClass: 'text-indigo-600',
  },
  loyalitas: {
    icon: Award,
    barClass: 'bg-[#D99100]',
    iconBgClass: 'bg-[#FEF7E6]',
    iconColorClass: 'text-[#B47700]',
  },
  kontribusi: {
    icon: HandCoins,
    barClass: 'bg-emerald-500',
    iconBgClass: 'bg-emerald-50',
    iconColorClass: 'text-emerald-600',
  },
  solidaritas: {
    icon: HeartHandshake,
    barClass: 'bg-sky-500',
    iconBgClass: 'bg-sky-50',
    iconColorClass: 'text-sky-600',
  },
  keaktifan: {
    icon: CalendarCheck,
    barClass: 'bg-[#F5A623]',
    iconBgClass: 'bg-amber-50',
    iconColorClass: 'text-amber-600',
  },
};

function getInitials(nama: string): string {
  const parts = nama
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'AR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function getShortName(nama: string): string {
  const parts = nama
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length <= 2) return nama;
  return `${parts[0]} ${parts[1][0]}.`;
}

function getKategoriBadgeClass(kategori?: KategoriKeaktifan): string {
  if (kategori === 'Sangat aktif') {
    return 'bg-emerald-50 text-emerald-700 border-emerald-200';
  }
  if (kategori === 'Aktif') {
    return 'bg-sky-50 text-sky-700 border-sky-200';
  }
  return 'bg-rose-50 text-rose-700 border-rose-200';
}

function formatScore(value: number | undefined): string {
  if (typeof value !== 'number' || Number.isNaN(value)) return '0';
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function getItemKey(item: LeaderboardItem, index: number): string {
  return item.nim ? `${item.nim}-${index}` : `${item.nama}-${index}`;
}

interface CriteriaPanelProps {
  item: LeaderboardItem;
  rank: number;
  mode: 'anggota' | 'admin';
  maxPerKriteria: Record<KriteriaKey, number>;
  totalKegiatan?: number;
  onClose?: () => void;
}

function CriteriaDetailPanel({
  item,
  rank,
  mode,
  maxPerKriteria,
  totalKegiatan,
  onClose,
}: CriteriaPanelProps) {
  return (
    <div className="animate-panel-reveal rounded-2xl border border-slate-200/80 bg-[#F8FAFD] p-4 sm:p-5">
      <div className="flex flex-col gap-3 border-b border-slate-200/70 pb-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold ${
              rank === 1
                ? 'bg-[#F5A623] text-[#082046]'
                : rank === 2
                  ? 'bg-[#0B2C5D] text-white'
                  : rank === 3
                    ? 'bg-[#EA8A5F] text-white'
                    : 'bg-slate-200 text-slate-700'
            }`}
          >
            #{rank}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="truncate text-sm font-bold text-slate-900 sm:text-base">
                {item.nama}
              </h4>
              {mode === 'admin' && item.kategori && (
                <span
                  className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getKategoriBadgeClass(
                    item.kategori
                  )}`}
                >
                  {item.kategori}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              Indikator statistik 6 kriteria
              {mode === 'admin' && item.nim ? ` · NIM ${item.nim}` : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-navy shadow-sm ring-1 ring-slate-200/80">
            <Star className="h-3.5 w-3.5 fill-[#F5A623] text-[#F5A623]" />
            <span>{formatScore(item.total_bintang)} poin</span>
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200/80">
            <CalendarCheck className="h-3.5 w-3.5 text-navy" />
            <span>
              {item.jumlah_hadir}
              {typeof totalKegiatan === 'number' && totalKegiatan > 0
                ? `/${totalKegiatan}`
                : ''}{' '}
              hadir
            </span>
            {mode === 'admin' && typeof item.persentase_hadir === 'number' && (
              <span className="text-slate-400">
                ({item.persentase_hadir.toFixed(0)}%)
              </span>
            )}
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white text-slate-500 ring-1 ring-slate-200 hover:bg-slate-100 hover:text-navy transition-colors"
              aria-label="Tutup rincian"
            >
              <ChevronUp className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {KRITERIA_META.map((meta) => {
          const style = KRITERIA_STYLE[meta.key];
          const Icon = style.icon;
          const score = item.kriteria?.[meta.key] ?? 0;
          const maxVal = Math.max(maxPerKriteria[meta.key] || 0, score, 5);
          const percent = Math.min(100, Math.max(0, (score / maxVal) * 100));

          return (
            <div
              key={meta.key}
              className="rounded-xl bg-white p-3.5 shadow-sm ring-1 ring-slate-200/60"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${style.iconBgClass}`}
                  >
                    <Icon className={`h-4 w-4 ${style.iconColorClass}`} />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-slate-800 sm:text-[13px]">
                      {meta.label}
                    </p>
                    <p className="truncate text-[11px] text-slate-400">
                      {meta.sumber}
                    </p>
                  </div>
                </div>
                <div className="inline-flex shrink-0 items-center gap-1 text-sm font-extrabold text-navy">
                  <Star className="h-3.5 w-3.5 fill-[#F5A623] text-[#F5A623]" />
                  <span>{formatScore(score)}</span>
                </div>
              </div>

              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full transition-all duration-500 ease-out ${style.barClass}`}
                  style={{ width: `${percent}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {item.rincian &&
        (item.rincian.pemateri_count !== undefined ||
          item.rincian.ketua_score !== undefined ||
          item.rincian.pengurus_score !== undefined) && (
          <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
            {item.rincian.ketua_score !== undefined && (
              <span>
                Ketua:{' '}
                <strong className="font-semibold text-slate-700">
                  {formatScore(item.rincian.ketua_score)} bintang
                </strong>
              </span>
            )}
            {item.rincian.pengurus_score !== undefined && (
              <span>
                Pengurus:{' '}
                <strong className="font-semibold text-slate-700">
                  {formatScore(item.rincian.pengurus_score)} bintang
                </strong>
              </span>
            )}
            {item.rincian.pemateri_count !== undefined && (
              <span>
                Sesi pemateri:{' '}
                <strong className="font-semibold text-slate-700">
                  {item.rincian.pemateri_count}x dinilai
                </strong>
              </span>
            )}
          </div>
        )}
    </div>
  );
}

export function Leaderboard({
  items,
  mode,
  totalKegiatan,
  updatedAt,
  title = 'Leaderboard',
}: LeaderboardProps) {
  const [expandedKey, setExpandedKey] = useState<string | null>(null);

  const maxPerKriteria = useMemo(() => {
    const result: Record<KriteriaKey, number> = {
      integritas: 5,
      intelektualitas: 5,
      loyalitas: 5,
      kontribusi: 5,
      solidaritas: 5,
      keaktifan: totalKegiatan && totalKegiatan > 0 ? totalKegiatan : 5,
    };

    for (const item of items) {
      for (const meta of KRITERIA_META) {
        const val = item.kriteria?.[meta.key] ?? 0;
        if (val > result[meta.key]) {
          result[meta.key] = val;
        }
      }
    }

    return result;
  }, [items, totalKegiatan]);

  const toggleKey = (key: string) => {
    setExpandedKey((prev) => (prev === key ? null : key));
  };

  const podiumItems = items.slice(0, 3);
  const listItems = items.slice(3);

  // Urutan visual: 2 (kiri) - 1 (tengah) - 3 (kanan)
  const podiumSlots: Array<{
    item: LeaderboardItem;
    rank: 1 | 2 | 3;
    index: number;
  }> = [];

  if (podiumItems[1]) podiumSlots.push({ item: podiumItems[1], rank: 2, index: 1 });
  if (podiumItems[0]) podiumSlots.push({ item: podiumItems[0], rank: 1, index: 0 });
  if (podiumItems[2]) podiumSlots.push({ item: podiumItems[2], rank: 3, index: 2 });

  const expandedPodium = podiumSlots.find(
    (slot) => getItemKey(slot.item, slot.index) === expandedKey
  );

  return (
    <section className="space-y-4">
      {items.length === 0 ? (
        <div className="rounded-[28px] border border-slate-200/80 bg-white px-6 py-14 text-center shadow-card">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F4F6FA] text-slate-400">
            <Trophy className="h-7 w-7" />
          </div>
          <p className="mt-4 text-base font-bold text-navy">
            Belum ada data peringkat
          </p>
          <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500">
            Peringkat akan tampil otomatis setelah anggota tercatat hadir dan
            mendapat penilaian 6 kriteria.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-[28px] border border-slate-200/80 bg-white shadow-card">
          {/* Podium Stage (sunburst background like reference) */}
          <div
            className="relative px-3 pt-6 sm:px-6 sm:pt-8"
            style={{
              backgroundImage:
                'repeating-conic-gradient(from 0deg at 50% 42%, rgba(11, 44, 93, 0.028) 0deg 10deg, transparent 10deg 22deg)',
            }}
          >
            {/* Stage title */}
            <div className="mb-6 text-center sm:mb-8">
              <h2 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
                {title}
              </h2>
              <p className="mt-1 flex items-center justify-center gap-2 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5 text-navy" />
                  {items.length} anggota
                </span>
                <span aria-hidden="true">·</span>
                <span>Klik nama untuk statistik 6 kriteria</span>
              </p>
            </div>

            {/* 3D Podium Columns - always side by side (2 - 1 - 3) */}
            <div className="mx-auto grid max-w-xl grid-cols-3 items-end gap-2 sm:gap-3.5">
              {podiumSlots.map(({ item, rank, index }) => {
                const key = getItemKey(item, index);
                const isExpanded = expandedKey === key;

                const style =
                  rank === 1
                    ? {
                        avatarWrap:
                          'h-16 w-16 sm:h-20 sm:w-20 bg-white ring-4 ring-[#F5A623]/30 shadow-[0_8px_20px_-6px_rgba(245,166,35,0.45)]',
                        avatarInner:
                          'bg-gradient-to-br from-[#FFE082] via-[#F5A623] to-[#D99100] text-[#082046]',
                        topBevel:
                          'bg-gradient-to-b from-[#FFD54F] to-[#F5A623]',
                        block:
                          'h-36 sm:h-48 bg-gradient-to-b from-[#F5A623] via-[#F7B733] to-[#FDE68A]/35',
                        numeral: 'text-5xl sm:text-6xl text-white drop-shadow-sm',
                        selectedRing: 'ring-2 ring-[#D99100]',
                      }
                    : rank === 2
                      ? {
                          avatarWrap:
                            'h-14 w-14 sm:h-[68px] sm:w-[68px] bg-white ring-4 ring-[#93B4E8]/35 shadow-sm',
                          avatarInner:
                            'bg-gradient-to-br from-[#2B599C] to-[#0B2C5D] text-white',
                          topBevel:
                            'bg-gradient-to-b from-[#C7D9F8] to-[#9CB8E8]',
                          block:
                            'h-28 sm:h-36 bg-gradient-to-b from-[#96B4E8] via-[#B4CBF2] to-[#EBF1FB]/30',
                          numeral: 'text-4xl sm:text-5xl text-white drop-shadow-sm',
                          selectedRing: 'ring-2 ring-[#0B2C5D]',
                        }
                      : {
                          avatarWrap:
                            'h-14 w-14 sm:h-[68px] sm:w-[68px] bg-white ring-4 ring-[#F3A882]/35 shadow-sm',
                          avatarInner:
                            'bg-gradient-to-br from-[#F09369] to-[#D96B3E] text-white',
                          topBevel:
                            'bg-gradient-to-b from-[#F9C6AC] to-[#F3A47E]',
                          block:
                            'h-24 sm:h-28 bg-gradient-to-b from-[#F2A179] via-[#F7BEA1] to-[#FDEEE5]/30',
                          numeral: 'text-4xl sm:text-5xl text-white drop-shadow-sm',
                          selectedRing: 'ring-2 ring-[#D96B3E]',
                        };

                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => toggleKey(key)}
                    aria-expanded={isExpanded}
                    className={`group flex flex-col items-center focus:outline-none transition-transform duration-150 ${
                      isExpanded ? '-translate-y-1' : 'hover:-translate-y-1'
                    }`}
                  >
                    {/* Crown accent for #1 */}
                    {rank === 1 && (
                      <div className="mb-1 flex h-6 w-6 items-center justify-center rounded-full bg-[#FFF3C4] text-[#D99100]">
                        <Crown className="h-3.5 w-3.5 fill-[#F5A623]" />
                      </div>
                    )}

                    {/* Floating Squircle Avatar */}
                    <div
                      className={`rounded-[20px] p-1 transition-all ${style.avatarWrap} ${
                        isExpanded ? style.selectedRing : ''
                      }`}
                    >
                      <div
                        className={`flex h-full w-full items-center justify-center overflow-hidden rounded-[16px] font-extrabold tracking-tight ${
                          rank === 1 ? 'text-lg sm:text-xl' : 'text-base sm:text-lg'
                        } ${style.avatarInner}`}
                      >
                        {item.avatar_url ? (
                          <img
                            src={item.avatar_url}
                            alt={item.nama}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          getInitials(item.nama)
                        )}
                      </div>
                    </div>

                    {/* Name & Score */}
                    <p className="mt-2.5 max-w-full truncate px-1 text-xs font-bold text-slate-900 sm:text-sm">
                      {getShortName(item.nama)}
                    </p>
                    <div className="mt-0.5 mb-3 inline-flex items-center gap-1 text-xs font-extrabold text-slate-700 sm:text-[13px]">
                      <Star className="h-3.5 w-3.5 fill-[#F5A623] text-[#F5A623]" />
                      <span>{formatScore(item.total_bintang)}</span>
                    </div>

                    {/* 3D Beveled Podium Pedestal */}
                    <div className="w-full">
                      {/* Angled Top Face */}
                      <div
                        className={`h-3 w-full sm:h-4 ${style.topBevel}`}
                        style={{
                          clipPath: 'polygon(10% 0%, 90% 0%, 100% 100%, 0% 100%)',
                        }}
                      />
                      {/* Front Face */}
                      <div
                        className={`relative flex w-full flex-col items-center justify-start pt-3 sm:pt-4 ${style.block} ${
                          rank === 3 ? 'min-h-[84px]' : ''
                        }`}
                      >
                        <div className="flex items-center gap-1 text-white/80">
                          <Star className="h-2.5 w-2.5 fill-white/80" />
                          {rank === 1 && (
                            <Star className="h-3.5 w-3.5 fill-white text-white -mt-1" />
                          )}
                          <Star className="h-2.5 w-2.5 fill-white/80" />
                        </div>
                        <span className={`font-black leading-none mt-1 ${style.numeral}`}>
                          {rank}
                        </span>
                        <span className="mt-2 inline-flex items-center gap-0.5 rounded-full bg-white/75 px-2 py-0.5 text-[10px] font-bold text-slate-700 opacity-85 group-hover:opacity-100">
                          {isExpanded ? 'Tutup' : 'Statistik'}
                          {isExpanded ? (
                            <ChevronUp className="h-2.5 w-2.5" />
                          ) : (
                            <ChevronDown className="h-2.5 w-2.5" />
                          )}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Expandable dropdown right below podium for #1 - #3 */}
          {expandedPodium && (
            <div className="border-t border-slate-100 bg-white px-4 py-4 sm:px-6">
              <CriteriaDetailPanel
                item={expandedPodium.item}
                rank={expandedPodium.rank}
                mode={mode}
                maxPerKriteria={maxPerKriteria}
                totalKegiatan={totalKegiatan}
                onClose={() => setExpandedKey(null)}
              />
            </div>
          )}

          {/* Subtle status bar like reference */}
          <div className="flex items-center justify-center gap-1.5 border-y border-slate-100 bg-[#FAFBFE] px-4 py-2.5 text-[11px] font-medium text-slate-500">
            <RefreshCw className="h-3 w-3 text-slate-400" />
            <span>
              {updatedAt
                ? `Leaderboard diperbarui ${updatedAt}`
                : 'Skor dihitung otomatis dari 6 kriteria'}
            </span>
          </div>

          {/* Ranking List 4+ (clean flat cards with soft separation) */}
          {listItems.length > 0 && (
            <div className="space-y-2 p-3 sm:p-4">
              {listItems.map((item, idx) => {
                const actualIndex = idx + 3;
                const rank = actualIndex + 1;
                const key = getItemKey(item, actualIndex);
                const isExpanded = expandedKey === key;

                return (
                  <div
                    key={key}
                    className={`overflow-hidden rounded-2xl transition-colors ${
                      isExpanded
                        ? 'bg-[#F4F7FC] ring-1 ring-navy/15'
                        : 'bg-[#F7F8FB] hover:bg-[#F0F4FA]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleKey(key)}
                      aria-expanded={isExpanded}
                      className="flex w-full items-center gap-3 px-3.5 py-3 text-left sm:px-4"
                    >
                      {/* Trophy + rank number */}
                      <div className="flex w-10 shrink-0 items-center gap-1 text-slate-500">
                        <Trophy className="h-3.5 w-3.5 text-slate-400" />
                        <span className="text-sm font-extrabold text-slate-800">
                          {rank}
                        </span>
                      </div>

                      {/* Squircle Avatar */}
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-white text-xs font-extrabold text-navy shadow-sm ring-1 ring-slate-200/80">
                        {item.avatar_url ? (
                          <img
                            src={item.avatar_url}
                            alt={item.nama}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          getInitials(item.nama)
                        )}
                      </div>

                      {/* Name & meta */}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="truncate text-sm font-bold text-slate-900">
                            {item.nama}
                          </p>
                          {mode === 'admin' && item.kategori && (
                            <span
                              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getKategoriBadgeClass(
                                item.kategori
                              )}`}
                            >
                              {item.kategori}
                            </span>
                          )}
                        </div>
                        <p className="truncate text-xs text-slate-500">
                          {mode === 'admin' && item.nim ? `${item.nim} · ` : ''}
                          {item.jumlah_hadir} hadir
                          {mode === 'admin' && typeof item.persentase_hadir === 'number'
                            ? ` (${item.persentase_hadir.toFixed(0)}%)`
                            : ''}
                        </p>
                      </div>

                      {/* Star Score & Chevron */}
                      <div className="flex shrink-0 items-center gap-2">
                        <div className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-sm font-extrabold text-slate-900 shadow-sm ring-1 ring-slate-200/70">
                          <Star className="h-3.5 w-3.5 fill-[#F5A623] text-[#F5A623]" />
                          <span>{formatScore(item.total_bintang)}</span>
                        </div>
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4 text-navy" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-slate-400" />
                        )}
                      </div>
                    </button>

                    {isExpanded && (
                      <div className="px-3 pb-3 pt-1 sm:px-4 sm:pb-4">
                        <CriteriaDetailPanel
                          item={item}
                          rank={rank}
                          mode={mode}
                          maxPerKriteria={maxPerKriteria}
                          totalKegiatan={totalKegiatan}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export default Leaderboard;
