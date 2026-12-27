import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { callApi, ApiError } from '../lib/api';
import type { AdminData, AnggotaData } from '../lib/types';

export interface LoginViewProps {
  onAnggotaSuccess: (
    nim: string,
    pin: string,
    data: AnggotaData,
    remember: boolean
  ) => void;
  onAdminSuccess: (
    password: string,
    data: AdminData,
    remember: boolean
  ) => void;
}

type LoginTab = 'anggota' | 'admin';

export function LoginView({ onAnggotaSuccess, onAdminSuccess }: LoginViewProps) {
  const [tab, setTab] = useState<LoginTab>('anggota');
  const [nim, setNim] = useState('');
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const switchTab = (next: LoginTab) => {
    setTab(next);
    setError(null);
  };

  const handleAnggotaSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanNim = nim.trim();
    const cleanPin = pin.trim();

    if (!cleanNim) {
      setError('Masukkan NIM Anda terlebih dahulu.');
      return;
    }
    if (!/^\d{4,}$/.test(cleanPin)) {
      setError('PIN harus berupa angka minimal 4 digit.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const data = await callApi('masuk', { nim: cleanNim, pin: cleanPin });
      onAnggotaSuccess(cleanNim, cleanPin, data, remember);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Tidak dapat masuk saat ini. Coba beberapa saat lagi.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleAdminSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!password.trim()) {
      setError('Masukkan kata sandi admin terlebih dahulu.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const data = await callApi('admin', { password });
      onAdminSuccess(password, data, remember);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Kata sandi tidak valid atau server tidak dapat dijangkau.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-md">
        {/* Brand Header */}
        <div className="text-center mb-7">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-white border border-slate-200/80 shadow-elevated p-2.5 mb-4">
            <img
              src="/logo-arthavira.png"
              alt="Logo Arthavira XV"
              className="w-full h-full object-contain rounded-xl"
            />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-navy">
            Absensi Arthavira XV
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Sistem Presensi &amp; Penilaian Kader PMII Komnivpam
          </p>
        </div>

        {/* Auth Card */}
        <div className="card-surface overflow-hidden">
          {/* Role Switcher */}
          <div className="grid grid-cols-2 p-1.5 bg-slate-100/80 border-b border-slate-200/80">
            <button
              type="button"
              onClick={() => switchTab('anggota')}
              className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition-all ${
                tab === 'anggota'
                  ? 'bg-white text-navy shadow-sm border border-slate-200/70'
                  : 'text-slate-600 hover:text-navy'
              }`}
            >
              <UserCheck className="w-4 h-4" />
              <span>Anggota</span>
            </button>
            <button
              type="button"
              onClick={() => switchTab('admin')}
              className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold transition-all ${
                tab === 'admin'
                  ? 'bg-white text-navy shadow-sm border border-slate-200/70'
                  : 'text-slate-600 hover:text-navy'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Admin</span>
            </button>
          </div>

          <div className="p-6 sm:p-7">
            {error && (
              <div
                role="alert"
                className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                <span>{error}</span>
              </div>
            )}

            {tab === 'anggota' ? (
              <form onSubmit={handleAnggotaSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="anggota-nim"
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1.5"
                  >
                    NIM
                  </label>
                  <input
                    id="anggota-nim"
                    type="text"
                    inputMode="numeric"
                    autoComplete="username"
                    value={nim}
                    onChange={(e) => setNim(e.target.value)}
                    placeholder="Contoh: 231011400123"
                    className="input-field"
                    disabled={loading}
                    required
                  />
                </div>

                <div>
                  <label
                    htmlFor="anggota-pin"
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1.5"
                  >
                    PIN (Minimal 4 Digit)
                  </label>
                  <div className="relative">
                    <input
                      id="anggota-pin"
                      type={showPin ? 'text' : 'password'}
                      inputMode="numeric"
                      autoComplete="current-password"
                      value={pin}
                      onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                      placeholder="Masukkan PIN angka"
                      className="input-field pr-11"
                      disabled={loading}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPin((v) => !v)}
                      aria-label={showPin ? 'Sembunyikan PIN' : 'Tampilkan PIN'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-navy transition-colors"
                    >
                      {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-500 flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-gold-dark shrink-0" />
                    <span>
                      Login pertama otomatis menyimpan PIN baru Anda untuk masuk berikutnya.
                    </span>
                  </p>
                </div>

                <label className="flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-navy focus:ring-navy/30"
                  />
                  <span>Ingat sesi login di perangkat ini</span>
                </label>

                <button
                  type="submit"
                  disabled={loading}
                  className="btn-navy w-full py-3 mt-2"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Memverifikasi...</span>
                    </>
                  ) : (
                    <>
                      <span>Masuk sebagai Anggota</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            ) : (
              <form onSubmit={handleAdminSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="admin-password"
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-600 mb-1.5"
                  >
                    Kata Sandi Admin
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="admin-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan kata sandi pengelola"
                      className="input-field pl-10 pr-11"
                      disabled={loading}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={
                        showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-navy transition-colors"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-500">
                    Khusus pengurus admin untuk mengelola kegiatan, rekap nilai, dan penilai.
                  </p>
                </div>

                <label className="flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-navy focus:ring-navy/30"
                  />
                  <span>Ingat sesi login di perangkat ini</span>
                </label>

                <button
                  type="submit"
                  disabled={loading}
                  className="btn-gold w-full py-3 mt-2"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Memeriksa akses...</span>
                    </>
                  ) : (
                    <>
                      <span>Masuk Dashboard Admin</span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>

        <p className="text-center text-xs text-slate-500 mt-6">
          Angkatan Arthavira XV &middot; PMII Komnivpam
        </p>
      </div>
    </div>
  );
}

export default LoginView;
