import { useEffect, useState } from 'react';
import { LoginView } from './components/LoginView';
import { LandingPage } from './components/LandingPage';
import { AnggotaView } from './components/AnggotaView';
import { AdminView } from './components/AdminView';
import { PemateriView } from './components/PemateriView';
import { PenilaiKriteriaView } from './components/PenilaiKriteriaView';
import { ToastProvider } from './components/Toast';
import type { AdminData, AnggotaData } from './lib/types';

type HashRoute =
  | { type: 'app' }
  | { type: 'pemateri'; token: string }
  | { type: 'penilai'; token: string };

const SESSION_STORAGE_KEY = 'arthavira_session_v1';

function parseHashRoute(hash: string): HashRoute {
  const clean = hash.replace(/^#/, '');
  if (clean.startsWith('p=')) {
    const token = decodeURIComponent(clean.slice(2)).trim();
    if (token) return { type: 'pemateri', token };
  }
  if (clean.startsWith('k=')) {
    const token = decodeURIComponent(clean.slice(2)).trim();
    if (token) return { type: 'penilai', token };
  }
  return { type: 'app' };
}

type SessionState =
  | { role: 'guest' }
  | { role: 'anggota'; nim: string; pin: string; data: AnggotaData; remember: boolean }
  | { role: 'admin'; password: string; data: AdminData; remember: boolean };

function loadSavedSession(): SessionState {
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return { role: 'guest' };
    const parsed = JSON.parse(raw) as Partial<SessionState>;
    if (
      parsed.role === 'anggota' &&
      typeof parsed.nim === 'string' &&
      typeof parsed.pin === 'string' &&
      parsed.data
    ) {
      return {
        role: 'anggota',
        nim: parsed.nim,
        pin: parsed.pin,
        data: parsed.data,
        remember: true,
      };
    }
    if (
      parsed.role === 'admin' &&
      typeof parsed.password === 'string' &&
      parsed.data
    ) {
      return {
        role: 'admin',
        password: parsed.password,
        data: parsed.data,
        remember: true,
      };
    }
  } catch {
    // Abaikan jika JSON rusak atau storage diblokir
  }
  return { role: 'guest' };
}

function saveSession(next: SessionState): void {
  try {
    if (next.role === 'guest' || !next.remember) {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
    } else {
      window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // Abaikan jika quota penuh atau mode privat ketat
  }
}

function AppContent() {
  const [route, setRoute] = useState<HashRoute>(() =>
    parseHashRoute(window.location.hash)
  );
  const [session, setSession] = useState<SessionState>(() => loadSavedSession());
  const [showLogin, setShowLogin] = useState<boolean>(false);

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHashRoute(window.location.hash));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if ('serviceWorker' in navigator && import.meta.env.PROD) {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // Registrasi SW gagal tidak mengganggu jalannya aplikasi
      });
    }
  }, []);

  const updateSession = (next: SessionState) => {
    setSession(next);
    saveSession(next);
  };

  if (route.type === 'pemateri') {
    return <PemateriView token={route.token} />;
  }

  if (route.type === 'penilai') {
    return <PenilaiKriteriaView token={route.token} />;
  }

  if (session.role === 'anggota') {
    return (
      <AnggotaView
        nim={session.nim}
        pin={session.pin}
        data={session.data}
        onDataUpdate={(next) =>
          setSession((prev) => {
            if (prev.role !== 'anggota') return prev;
            const updated: SessionState = { ...prev, data: next };
            saveSession(updated);
            return updated;
          })
        }
        onPinChanged={(newPin) =>
          setSession((prev) => {
            if (prev.role !== 'anggota') return prev;
            const updated: SessionState = { ...prev, pin: newPin };
            saveSession(updated);
            return updated;
          })
        }
        onLogout={() => updateSession({ role: 'guest' })}
      />
    );
  }

  if (session.role === 'admin') {
    return (
      <AdminView
        password={session.password}
        data={session.data}
        onDataUpdate={(next) =>
          setSession((prev) => {
            if (prev.role !== 'admin') return prev;
            const updated: SessionState = { ...prev, data: next };
            saveSession(updated);
            return updated;
          })
        }
        onLogout={() => updateSession({ role: 'guest' })}
      />
    );
  }

  if (!showLogin) {
    return <LandingPage onGoToLogin={() => setShowLogin(true)} />;
  }

  return (
    <div className="relative">
      <div className="fixed left-4 top-4 z-30">
        <button
          type="button"
          onClick={() => setShowLogin(false)}
          className="rounded-full border border-slate-200 bg-white/95 px-3.5 py-1.5 text-xs font-bold text-navy shadow-sm backdrop-blur transition-colors hover:bg-navy hover:text-white"
        >
          &larr; Beranda
        </button>
      </div>
      <LoginView
        onAnggotaSuccess={(nim, pin, data, remember) =>
          updateSession({ role: 'anggota', nim, pin, data, remember })
        }
        onAdminSuccess={(password, data, remember) =>
          updateSession({ role: 'admin', password, data, remember })
        }
      />
    </div>
  );
}

export function App() {
  return (
    <ToastProvider>
      <AppContent />
    </ToastProvider>
  );
}

export default App;
