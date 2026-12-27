import type { ApiAction, ApiActionMap, ApiResponse } from './types';

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL ?? '').replace(/\/+$/, '');
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY ?? '';

export class ApiError extends Error {
  public readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export function getApiEndpoint(): string {
  if (!SUPABASE_URL) {
    throw new ApiError(
      'Konfigurasi VITE_SUPABASE_URL belum diatur. Periksa file .env terlebih dahulu.'
    );
  }
  return `${SUPABASE_URL}/functions/v1/api`;
}

export function isApiConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

/**
 * Mengirim permintaan POST { aksi, d } ke Edge Function Supabase `api`.
 * Hanya menggunakan VITE_SUPABASE_ANON_KEY (tidak pernah menggunakan service_role).
 */
export async function callApi<A extends ApiAction>(
  aksi: A,
  d: ApiActionMap[A]['req']
): Promise<ApiActionMap[A]['res']> {
  const endpoint = getApiEndpoint();

  if (!SUPABASE_ANON_KEY) {
    throw new ApiError(
      'Konfigurasi VITE_SUPABASE_ANON_KEY belum diatur. Periksa file .env terlebih dahulu.'
    );
  }

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        apikey: SUPABASE_ANON_KEY,
      },
      body: JSON.stringify({ aksi, d }),
      cache: 'no-store',
    });
  } catch {
    throw new ApiError(
      'Gagal terhubung ke server. Periksa koneksi internet Anda lalu coba kembali.'
    );
  }

  let payload: ApiResponse<ApiActionMap[A]['res']> | null = null;
  try {
    payload = (await response.json()) as ApiResponse<ApiActionMap[A]['res']>;
  } catch {
    throw new ApiError(
      `Respons server tidak valid (HTTP ${response.status}).`,
      response.status
    );
  }

  if (!response.ok || !payload || !payload.ok) {
    const message =
      payload && !payload.ok && payload.error
        ? payload.error
        : `Permintaan gagal diproses (HTTP ${response.status}).`;
    throw new ApiError(message, response.status);
  }

  return payload.data;
}

export const api = callApi;
export default callApi;
