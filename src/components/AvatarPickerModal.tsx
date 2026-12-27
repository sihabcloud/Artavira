import { useMemo, useState, type ChangeEvent } from 'react';
import {
  Check,
  ImagePlus,
  Loader2,
  RotateCcw,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { AVATAR_CATEGORIES, AVATAR_PRESETS } from '../lib/avatars';
import { callApi, ApiError } from '../lib/api';
import type { AnggotaData } from '../lib/types';
import { useToast } from './Toast';

export interface AvatarPickerModalProps {
  open: boolean;
  nim: string;
  pin: string;
  currentAvatar?: string | null;
  onClose: () => void;
  onUpdated: (next: AnggotaData) => void;
}

type PickerTab = 'karakter' | 'foto';

export function AvatarPickerModal({
  open,
  nim,
  pin,
  currentAvatar,
  onClose,
  onUpdated,
}: AvatarPickerModalProps) {
  const toast = useToast();
  const [tab, setTab] = useState<PickerTab>('karakter');
  const [category, setCategory] = useState<string>('semua');
  const [saving, setSaving] = useState(false);

  const filteredAvatars = useMemo(() => {
    if (category === 'semua') return AVATAR_PRESETS;
    return AVATAR_PRESETS.filter((a) => a.category === category);
  }, [category]);

  if (!open) return null;

  const handleSelectCharacter = async (avatarUrl: string | null) => {
    setSaving(true);
    try {
      const next = await callApi('setAvatar', {
        nim,
        pin,
        avatar_url: avatarUrl,
      });
      onUpdated(next);
      toast.success(
        avatarUrl
          ? 'Karakter profil berhasil diperbarui!'
          : 'Profil dikembalikan ke inisial nama.'
      );
      onClose();
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message : 'Gagal menyimpan karakter profil.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleUploadPhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Pilih file gambar (JPG, PNG, atau WebP).');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Ukuran foto profil maksimal 2 MB.');
      return;
    }

    setSaving(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') resolve(reader.result);
          else reject(new Error('Gagal membaca foto.'));
        };
        reader.onerror = () => reject(new Error('Gagal membaca foto.'));
        reader.readAsDataURL(file);
      });

      const next = await callApi('uploadAvatar', {
        nim,
        pin,
        filename: file.name,
        content_type: file.type,
        base64,
      });
      onUpdated(next);
      toast.success('Foto profil asli berhasil diunggah!');
      onClose();
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Gagal mengunggah foto profil.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="animate-panel-reveal flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-base font-extrabold text-navy">
              Pilih Avatar atau Foto Profil
            </h2>
            <p className="text-xs text-slate-500">
              166 karakter siap pakai atau unggah foto asli kamu (maks. 2 MB).
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Tutup pemilih avatar"
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-navy"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="grid grid-cols-2 gap-1.5 border-b border-slate-100 bg-slate-50/80 p-2">
          <button
            type="button"
            onClick={() => setTab('karakter')}
            className={`flex items-center justify-center gap-2 rounded-xl py-2 text-xs font-bold transition-all sm:text-sm ${
              tab === 'karakter'
                ? 'bg-white text-navy shadow-sm ring-1 ring-slate-200/80'
                : 'text-slate-500 hover:text-navy'
            }`}
          >
            <Sparkles className="h-4 w-4 text-gold-dark" />
            <span>Pilih Karakter ({AVATAR_PRESETS.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('foto')}
            className={`flex items-center justify-center gap-2 rounded-xl py-2 text-xs font-bold transition-all sm:text-sm ${
              tab === 'foto'
                ? 'bg-white text-navy shadow-sm ring-1 ring-slate-200/80'
                : 'text-slate-500 hover:text-navy'
            }`}
          >
            <ImagePlus className="h-4 w-4 text-navy" />
            <span>Upload Foto Asli</span>
          </button>
        </div>

        {/* Body */}
        {tab === 'karakter' ? (
          <div className="flex flex-1 flex-col overflow-hidden">
            {/* Categories */}
            <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-100 px-4 py-2.5">
              {AVATAR_CATEGORIES.map((cat) => (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setCategory(cat.key)}
                  className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors ${
                    category === cat.key
                      ? 'border-navy bg-navy text-white'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-navy/30'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Avatar Grid */}
            <div className="flex-1 overflow-y-auto p-4">
              {saving ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <Loader2 className="h-7 w-7 animate-spin text-navy" />
                  <p className="mt-2 text-xs font-semibold text-slate-500">
                    Menyimpan karakter profil...
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-6">
                  {filteredAvatars.map((avatar) => {
                    const selected = currentAvatar === avatar.url;
                    return (
                      <button
                        key={avatar.id}
                        type="button"
                        onClick={() => void handleSelectCharacter(avatar.url)}
                        className={`group relative aspect-square overflow-hidden rounded-2xl border-2 bg-slate-50 p-1 transition-all hover:scale-105 hover:border-gold ${
                          selected
                            ? 'border-navy ring-2 ring-navy/20'
                            : 'border-slate-200/80'
                        }`}
                      >
                        <img
                          src={avatar.url}
                          alt={avatar.id}
                          loading="lazy"
                          className="h-full w-full rounded-xl object-cover"
                        />
                        {selected && (
                          <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-navy text-white shadow">
                            <Check className="h-3 w-3" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
            <div className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-3xl border-2 border-dashed border-slate-300 bg-slate-50 p-1.5">
              {currentAvatar ? (
                <img
                  src={currentAvatar}
                  alt="Profil saat ini"
                  className="h-full w-full rounded-2xl object-cover"
                />
              ) : (
                <ImagePlus className="h-10 w-10 text-slate-300" />
              )}
            </div>
            <div>
              <h3 className="text-sm font-bold text-navy">
                Unggah Foto Profil Asli
              </h3>
              <p className="mt-1 max-w-xs text-xs text-slate-500">
                Mendukung format JPG, PNG, atau WebP dengan ukuran maksimal 2 MB.
                Akan tampil di sidebar profil dan Leaderboard.
              </p>
            </div>
            <label className="btn-navy cursor-pointer px-5">
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              <span>{saving ? 'Mengunggah...' : 'Pilih Foto dari Perangkat'}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => void handleUploadPhoto(e)}
                disabled={saving}
                className="hidden"
              />
            </label>
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3">
          {currentAvatar ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSelectCharacter(null)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Pakai Inisial Saja</span>
            </button>
          ) : (
            <span className="text-[11px] text-slate-400">
              Belum memilih avatar
            </span>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}

export default AvatarPickerModal;
