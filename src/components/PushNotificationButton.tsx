import { useEffect, useState } from 'react';
import { Bell, BellOff, Loader2 } from 'lucide-react';
import { callApi, ApiError } from '../lib/api';
import { useToast } from './Toast';

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export interface PushNotificationButtonProps {
  nim?: string;
}

export function PushNotificationButton({ nim }: PushNotificationButtonProps) {
  const toast = useToast();
  const [supported, setSupported] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      !('serviceWorker' in navigator) ||
      !('PushManager' in window) ||
      !('Notification' in window)
    ) {
      return;
    }
    setSupported(true);

    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => setSubscribed(Boolean(sub)))
      .catch(() => undefined);
  }, []);

  if (!supported) return null;

  const handleToggle = async () => {
    setLoading(true);
    try {
      const reg = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;

      const existing = await reg.pushManager.getSubscription();
      if (existing) {
        const endpoint = existing.endpoint;
        await existing.unsubscribe();
        await callApi('unsubscribePush', { endpoint }).catch(() => undefined);
        setSubscribed(false);
        toast.info('Notifikasi kegiatan baru dinonaktifkan di perangkat ini.');
        return;
      }

      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        toast.error(
          'Izin notifikasi ditolak. Aktifkan izin notifikasi di pengaturan browser.'
        );
        return;
      }

      const { publicKey } = await callApi('getVapidPublicKey', {});
      if (!publicKey) {
        toast.error(
          'Notifikasi push belum dikonfigurasi di server Supabase (VAPID key).'
        );
        return;
      }

      const applicationServerKey = urlBase64ToUint8Array(publicKey);
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: applicationServerKey.buffer as ArrayBuffer,
      });

      const json = sub.toJSON();
      if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
        throw new Error('Data langganan push tidak lengkap.');
      }

      await callApi('subscribePush', {
        endpoint: json.endpoint,
        p256dh: json.keys.p256dh,
        auth: json.keys.auth,
        nim,
      });

      setSubscribed(true);
      toast.success(
        'Notifikasi aktif! HP ini akan mendapat info saat ada kegiatan baru.'
      );
    } catch (err) {
      toast.error(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : 'Gagal mengaktifkan notifikasi push.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleToggle()}
      disabled={loading}
      className={`flex w-full items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors disabled:opacity-50 ${
        subscribed
          ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
          : 'border-slate-200 bg-white text-slate-700 hover:border-navy/30 hover:text-navy'
      }`}
    >
      {loading ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
      ) : subscribed ? (
        <BellOff className="h-3.5 w-3.5 shrink-0" />
      ) : (
        <Bell className="h-3.5 w-3.5 shrink-0 text-gold-dark" />
      )}
      <span>{subscribed ? 'Notifikasi Aktif' : 'Aktifkan Notifikasi'}</span>
    </button>
  );
}

export default PushNotificationButton;
