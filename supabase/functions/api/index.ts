import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const ADMIN_PASSWORD = Deno.env.get("ADMIN_PASSWORD") ?? "";
const PERIODE = (Deno.env.get("PERIODE") ?? "2026-2027").trim() || "2026-2027";
const APP_URL = (Deno.env.get("APP_URL") ?? "").trim();
const VAPID_PUBLIC_KEY = (Deno.env.get("VAPID_PUBLIC_KEY") ?? "").trim();
const VAPID_PRIVATE_KEY = (Deno.env.get("VAPID_PRIVATE_KEY") ?? "").trim();
const VAPID_SUBJECT =
  (Deno.env.get("VAPID_SUBJECT") ?? "mailto:admin@arthavira.local").trim() ||
  "mailto:admin@arthavira.local";

const MAX_MATERI_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_MATERI_EXT = new Set([
  "pdf",
  "ppt",
  "pptx",
  "doc",
  "docx",
  "xls",
  "xlsx",
  "png",
  "jpg",
  "jpeg",
  "webp",
]);

function validateMapsUrl(raw: unknown): string | null {
  const s = asString(raw);
  if (!s) return null;
  if (s.length > 500) {
    throw new ApiError("Link Google Maps terlalu panjang (maks. 500 karakter).", 400);
  }
  try {
    const parsed = new URL(s);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      throw new ApiError("Link lokasi harus diawali https:// atau http://.", 400);
    }
    return parsed.toString();
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError("Format link Google Maps tidak valid.", 400);
  }
}

function base64ToUint8Array(base64: string): Uint8Array {
  const cleaned = base64.includes(",") ? base64.split(",").pop() ?? "" : base64;
  const bin = atob(cleaned);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

function sanitizeFilename(name: string): string {
  const base = name.replace(/[^A-Za-z0-9._-]/g, "_").replace(/_+/g, "_");
  return base.slice(0, 80) || "materi";
}

function extractStoragePath(publicUrl: string): string | null {
  const marker = "/storage/v1/object/public/materi/";
  const idx = publicUrl.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(publicUrl.slice(idx + marker.length));
}

function uint8ToBase64Url(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToUint8(input: string): Uint8Array {
  const padded = input
    .replace(/-/g, "+")
    .replace(/_/g, "/")
    .padEnd(Math.ceil(input.length / 4) * 4, "=");
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

function concatBytes(...arrays: Uint8Array[]): Uint8Array {
  const total = arrays.reduce((acc, a) => acc + a.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const a of arrays) {
    out.set(a, offset);
    offset += a.length;
  }
  return out;
}

async function hmacSha256(keyBytes: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    keyBytes as BufferSource,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, data as BufferSource);
  return new Uint8Array(sig);
}

async function createVapidJwt(
  audience: string,
  subject: string,
  publicKeyB64: string,
  privateKeyB64: string,
): Promise<string> {
  const pubBytes = base64UrlToUint8(publicKeyB64);
  if (pubBytes.length !== 65 || pubBytes[0] !== 0x04) {
    throw new Error("VAPID_PUBLIC_KEY bukan P-256 uncompressed 65-byte yang valid.");
  }
  const jwk: JsonWebKey = {
    kty: "EC",
    crv: "P-256",
    x: uint8ToBase64Url(pubBytes.slice(1, 33)),
    y: uint8ToBase64Url(pubBytes.slice(33, 65)),
    d: privateKeyB64,
    ext: true,
  };
  const signingKey = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  );
  const enc = new TextEncoder();
  const headerB64 = uint8ToBase64Url(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const exp = Math.floor(Date.now() / 1000) + 12 * 3600;
  const payloadB64 = uint8ToBase64Url(
    enc.encode(JSON.stringify({ aud: audience, exp, sub: subject })),
  );
  const unsigned = `${headerB64}.${payloadB64}`;
  const sig = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    signingKey,
    enc.encode(unsigned),
  );
  return `${unsigned}.${uint8ToBase64Url(new Uint8Array(sig))}`;
}

async function encryptWebPushPayload(
  plaintext: string,
  uaPublicB64: string,
  authSecretB64: string,
): Promise<Uint8Array> {
  const uaPublicBytes = base64UrlToUint8(uaPublicB64);
  const authSecret = base64UrlToUint8(authSecretB64);
  if (uaPublicBytes.length !== 65 || uaPublicBytes[0] !== 0x04) {
    throw new Error("Subscription p256dh tidak valid.");
  }

  const uaPublicKey = await crypto.subtle.importKey(
    "raw",
    uaPublicBytes as BufferSource,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    [],
  );

  const asKeyPair = await crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    true,
    ["deriveBits"],
  );
  const asPublicBytes = new Uint8Array(
    await crypto.subtle.exportKey("raw", asKeyPair.publicKey),
  );
  const ecdhSecret = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: "ECDH", public: uaPublicKey },
      asKeyPair.privateKey,
      256,
    ),
  );

  const enc = new TextEncoder();
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);

  // RFC 8291 key derivation
  const prkKey = await hmacSha256(authSecret, ecdhSecret);
  const keyInfo = concatBytes(
    enc.encode("WebPush: info\0"),
    uaPublicBytes,
    asPublicBytes,
    new Uint8Array([1]),
  );
  const ikm = await hmacSha256(prkKey, keyInfo);

  const prk = await hmacSha256(salt, ikm);
  const cekFull = await hmacSha256(
    prk,
    concatBytes(enc.encode("Content-Encoding: aes128gcm\0"), new Uint8Array([1])),
  );
  const nonceFull = await hmacSha256(
    prk,
    concatBytes(enc.encode("Content-Encoding: nonce\0"), new Uint8Array([1])),
  );
  const cek = cekFull.slice(0, 16);
  const nonce = nonceFull.slice(0, 12);

  const aesKey = await crypto.subtle.importKey(
    "raw",
    cek as BufferSource,
    { name: "AES-GCM" },
    false,
    ["encrypt"],
  );
  const paddedPlaintext = concatBytes(enc.encode(plaintext), new Uint8Array([2]));
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv: nonce as BufferSource },
      aesKey,
      paddedPlaintext as BufferSource,
    ),
  );

  const header = new Uint8Array(16 + 4 + 1 + asPublicBytes.length);
  header.set(salt, 0);
  const view = new DataView(header.buffer);
  view.setUint32(16, 4096, false);
  header[20] = asPublicBytes.length;
  header.set(asPublicBytes, 21);

  return concatBytes(header, ciphertext);
}

async function sendPushNotificationToAll(
  sb: SupabaseClient,
  payload: { title: string; body: string; url: string },
): Promise<{
  configured: boolean;
  total_subs: number;
  sent: number;
  failed: number;
  last_error?: string;
}> {
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
    return {
      configured: false,
      total_subs: 0,
      sent: 0,
      failed: 0,
      last_error: "VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY belum diatur di Secrets.",
    };
  }

  const { data: subs, error } = await sb
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth");

  if (error) {
    return {
      configured: true,
      total_subs: 0,
      sent: 0,
      failed: 0,
      last_error: error.message,
    };
  }
  if (!subs || subs.length === 0) {
    return { configured: true, total_subs: 0, sent: 0, failed: 0 };
  }

  const bodyStr = JSON.stringify(payload);
  let sent = 0;
  let failed = 0;
  let lastError: string | undefined;
  const staleIds: string[] = [];

  await Promise.all(
    subs.map(async (sub) => {
      try {
        const endpointUrl = new URL(sub.endpoint);
        const audience = `${endpointUrl.protocol}//${endpointUrl.host}`;
        const jwt = await createVapidJwt(
          audience,
          VAPID_SUBJECT,
          VAPID_PUBLIC_KEY,
          VAPID_PRIVATE_KEY,
        );
        const encryptedBody = await encryptWebPushPayload(
          bodyStr,
          sub.p256dh,
          sub.auth,
        );

        const resp = await fetch(sub.endpoint, {
          method: "POST",
          headers: {
            Authorization: `vapid t=${jwt}, k=${VAPID_PUBLIC_KEY}`,
            "Content-Type": "application/octet-stream",
            "Content-Encoding": "aes128gcm",
            TTL: "86400",
          },
          body: encryptedBody as BodyInit,
        });

        if (resp.status >= 200 && resp.status < 300) {
          sent += 1;
        } else if (resp.status === 404 || resp.status === 410) {
          staleIds.push(sub.id);
          failed += 1;
          lastError = `HTTP ${resp.status} (subscription kedaluwarsa, dihapus)`;
        } else {
          failed += 1;
          const text = await resp.text().catch(() => "");
          lastError = `HTTP ${resp.status}: ${text.slice(0, 120)}`;
        }
      } catch (err) {
        failed += 1;
        lastError = err instanceof Error ? err.message : String(err);
      }
    }),
  );

  if (staleIds.length > 0) {
    await sb.from("push_subscriptions").delete().in("id", staleIds);
  }

  return {
    configured: true,
    total_subs: subs.length,
    sent,
    failed,
    last_error: lastError,
  };
}

const RATE_LIMIT_MAX = 8;
const RATE_LIMIT_MINUTES = 10;
const PBKDF2_ITERATIONS = 100_000;

const VALID_JENIS = new Set(["Rapat", "Kajian", "Proker"]);
const VALID_PERAN = new Set(["ketua", "pengurus"]);
const VALID_KRITERIA = new Set([
  "integritas",
  "loyalitas",
  "kontribusi",
  "solidaritas",
]);

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const KODE_REGEX = /^\d{4}$/;
const PIN_REGEX = /^\d{4,12}$/;
const NIM_REGEX = /^[A-Za-z0-9._-]{3,32}$/;

type KriteriaKey = "integritas" | "loyalitas" | "kontribusi" | "solidaritas";

type JsonRecord = Record<string, unknown>;

interface KriteriaScores {
  integritas: number;
  intelektualitas: number;
  loyalitas: number;
  kontribusi: number;
  solidaritas: number;
  keaktifan: number;
}

interface RincianScores {
  pemateri_count: number;
  ketua_score: number;
  pengurus_score: number;
}

interface LeaderboardAdminRow {
  peringkat: number;
  nim: string;
  nama: string;
  avatar_url?: string | null;
  total_bintang: number;
  jumlah_hadir: number;
  persentase_hadir: number;
  kategori: "Sangat aktif" | "Aktif" | "Kurang aktif";
  kriteria: KriteriaScores;
  rincian: RincianScores;
}

interface LeaderboardAnggotaRow {
  peringkat: number;
  nama: string;
  avatar_url?: string | null;
  total_bintang: number;
  jumlah_hadir: number;
  kriteria: KriteriaScores;
  rincian: RincianScores;
}

function getCorsHeaders(req: Request): HeadersInit {
  const origin = req.headers.get("origin") ?? "";
  let allowOrigin = "*";
  if (APP_URL) {
    const allowedOrigins = APP_URL.split(",")
      .map((s) => s.trim().replace(/\/+$/, ""))
      .filter(Boolean);
    const reqOrigin = origin.replace(/\/+$/, "");
    if (allowedOrigins.includes(reqOrigin)) {
      allowOrigin = origin;
    } else if (allowedOrigins.length > 0 && !origin) {
      allowOrigin = allowedOrigins[0];
    } else {
      allowOrigin = "*";
    }
  }
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json; charset=utf-8",
    Vary: "Origin",
  };
}

function jsonResponse(
  req: Request,
  body: { ok: true; data: unknown } | { ok: false; error: string },
  status = 200,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: getCorsHeaders(req),
  });
}

function getClientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) {
    const first = fwd.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);
  return "unknown";
}

function getAdminClient(): SupabaseClient {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error("Konfigurasi Supabase server belum lengkap.");
  }
  return createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function asString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function cleanText(value: unknown, maxLen = 200): string {
  if (typeof value !== "string") return "";
  // Hapus karakter kontrol berbahaya dan rapikan spasi.
  const cleaned = value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, maxLen);
  return cleaned;
}

function neutralizeCsvFormula(value: string): string {
  if (!value) return value;
  const first = value[0];
  if (first === "=" || first === "+" || first === "-" || first === "@") {
    return `'${value}`;
  }
  return value;
}

function sanitizeSafeText(value: unknown, maxLen = 200): string {
  return neutralizeCsvFormula(cleanText(value, maxLen));
}

function isUuid(value: string): boolean {
  return UUID_REGEX.test(value);
}

function generateKode4Digit(): string {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return String(1000 + (arr[0] % 9000));
}

function bytesToHex(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, "0");
  }
  return out;
}

function hexToBytes(hex: string): Uint8Array {
  const len = hex.length / 2;
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function sha256Bytes(input: string): Promise<Uint8Array> {
  const enc = new TextEncoder();
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(input));
  return new Uint8Array(digest);
}

async function verifyAdminPassword(input: string): Promise<boolean> {
  if (!ADMIN_PASSWORD || !input) return false;
  const [a, b] = await Promise.all([
    sha256Bytes(input),
    sha256Bytes(ADMIN_PASSWORD),
  ]);
  return constantTimeEqual(a, b);
}

async function hashPin(pin: string): Promise<string> {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pin),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const derived = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt,
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    keyMaterial,
    256,
  );
  return `pbkdf2$${bytesToHex(salt)}$${bytesToHex(new Uint8Array(derived))}`;
}

async function verifyPin(pin: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "pbkdf2") return false;
  const [, saltHex, hashHex] = parts;
  if (!saltHex || !hashHex || saltHex.length % 2 !== 0 || hashHex.length % 2 !== 0) {
    return false;
  }
  const salt = hexToBytes(saltHex);
  const expected = hexToBytes(hashHex);
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(pin),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const derived = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt,
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    keyMaterial,
    expected.length * 8,
  );
  return constantTimeEqual(new Uint8Array(derived), expected);
}

class ApiError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

async function checkRateLimit(sb: SupabaseClient, key: string): Promise<void> {
  const { data, error } = await sb
    .from("percobaan")
    .select("kunci, jumlah, sampai")
    .eq("kunci", key)
    .maybeSingle();

  if (error) {
    throw new Error("Gagal memeriksa batas percobaan.");
  }

  if (data?.sampai) {
    const lockedUntil = new Date(data.sampai).getTime();
    const now = Date.now();
    if (lockedUntil > now) {
      const sisaMenit = Math.max(1, Math.ceil((lockedUntil - now) / 60_000));
      throw new ApiError(
        `Terlalu banyak percobaan gagal. Coba lagi dalam ${sisaMenit} menit.`,
        429,
      );
    }
  }
}

async function recordFailedAttempt(
  sb: SupabaseClient,
  key: string,
): Promise<void> {
  const { data } = await sb
    .from("percobaan")
    .select("jumlah, sampai")
    .eq("kunci", key)
    .maybeSingle();

  let current = data?.jumlah ?? 0;
  if (data?.sampai && new Date(data.sampai).getTime() <= Date.now()) {
    current = 0;
  }

  const next = current + 1;
  const sampai =
    next >= RATE_LIMIT_MAX
      ? new Date(Date.now() + RATE_LIMIT_MINUTES * 60_000).toISOString()
      : null;

  await sb.from("percobaan").upsert(
    { kunci: key, jumlah: next, sampai },
    { onConflict: "kunci" },
  );
}

async function resetAttempts(sb: SupabaseClient, key: string): Promise<void> {
  await sb.from("percobaan").delete().eq("kunci", key);
}

async function requireAdmin(
  sb: SupabaseClient,
  req: Request,
  d: JsonRecord,
): Promise<void> {
  const password = asString(d.password);
  const key = `admin:${getClientIp(req)}`;
  await checkRateLimit(sb, key);

  if (!ADMIN_PASSWORD) {
    throw new ApiError(
      "ADMIN_PASSWORD belum diatur pada Secrets Edge Function.",
      500,
    );
  }

  const valid = await verifyAdminPassword(password);
  if (!valid) {
    await recordFailedAttempt(sb, key);
    throw new ApiError("Kata sandi admin salah.", 401);
  }

  await resetAttempts(sb, key);
}

async function requireAnggota(
  sb: SupabaseClient,
  d: JsonRecord,
): Promise<{ nim: string; nama: string }> {
  const nim = asString(d.nim);
  const pin = asString(d.pin);

  if (!nim || !NIM_REGEX.test(nim)) {
    throw new ApiError("Format NIM tidak valid.", 400);
  }
  if (!PIN_REGEX.test(pin)) {
    throw new ApiError("PIN wajib berupa angka minimal 4 digit.", 400);
  }

  const key = `anggota:${nim}`;
  await checkRateLimit(sb, key);

  const { data: anggota, error } = await sb
    .from("anggota")
    .select("nim, nama, pin_hash")
    .eq("nim", nim)
    .maybeSingle();

  if (error) {
    throw new Error("Gagal mengambil data anggota.");
  }
  if (!anggota) {
    await recordFailedAttempt(sb, key);
    throw new ApiError("NIM tidak terdaftar.", 404);
  }

  if (!anggota.pin_hash) {
    // Login pertama: buat PIN baru dengan salt acak (PBKDF2-SHA256)
    const newHash = await hashPin(pin);
    const { error: updateErr } = await sb
      .from("anggota")
      .update({ pin_hash: newHash })
      .eq("nim", nim);
    if (updateErr) {
      throw new Error("Gagal menyimpan PIN baru.");
    }
    await resetAttempts(sb, key);
    return { nim: anggota.nim, nama: anggota.nama };
  }

  const valid = await verifyPin(pin, anggota.pin_hash);
  if (!valid) {
    await recordFailedAttempt(sb, key);
    throw new ApiError("PIN salah.", 401);
  }

  await resetAttempts(sb, key);
  return { nim: anggota.nim, nama: anggota.nama };
}

function getKategoriKeaktifan(
  persentase: number,
): "Sangat aktif" | "Aktif" | "Kurang aktif" {
  if (persentase >= 80) return "Sangat aktif";
  if (persentase >= 60) return "Aktif";
  return "Kurang aktif";
}

interface ComputedLeaderboard {
  totalKegiatan: number;
  adminRows: LeaderboardAdminRow[];
  top5Anggota: LeaderboardAnggotaRow[];
  byNim: Map<string, LeaderboardAdminRow>;
  hadirByKegiatan: Map<string, Set<string>>;
  kegiatanList: Array<{
    id: string;
    periode: string;
    judul: string;
    jenis: string;
    waktu: string;
    tempat: string;
    buka: boolean;
    kode: string;
    token: string;
    maps_url?: string | null;
    materi_url?: string | null;
    materi_nama?: string | null;
    materi_tipe?: string | null;
  }>;
  penilaiList: Array<{
    id: string;
    periode: string;
    peran: string;
    label: string;
    token: string;
    aktif: boolean;
    created_at: string;
  }>;
  nilaiKriteriaCountByToken: Map<string, number>;
}

async function computeLeaderboard(
  sb: SupabaseClient,
): Promise<ComputedLeaderboard> {
  const [kegiatanRes, anggotaRes, penilaiRes, nilaiKriteriaRes] =
    await Promise.all([
      sb
        .from("kegiatan")
        .select(
          "id, periode, judul, jenis, waktu, tempat, buka, kode, token, maps_url, materi_url, materi_nama, materi_tipe",
        )
        .eq("periode", PERIODE)
        .order("waktu", { ascending: false }),
      sb
        .from("anggota")
        .select("nim, nama, avatar_url")
        .order("nama", { ascending: true }),
      sb
        .from("penilai_token")
        .select("id, periode, peran, label, token, aktif, created_at")
        .eq("periode", PERIODE)
        .order("created_at", { ascending: false }),
      sb
        .from("nilai_kriteria")
        .select("token_id, nim, kriteria, bintang")
        .eq("periode", PERIODE),
    ]);

  if (kegiatanRes.error) throw new Error("Gagal memuat data kegiatan.");
  if (anggotaRes.error) throw new Error("Gagal memuat data anggota.");
  if (penilaiRes.error) throw new Error("Gagal memuat data penilai.");
  if (nilaiKriteriaRes.error) {
    throw new Error("Gagal memuat data nilai kriteria.");
  }

  const kegiatanList = kegiatanRes.data ?? [];
  const anggotaList = anggotaRes.data ?? [];
  const penilaiList = penilaiRes.data ?? [];
  const nilaiKriteriaList = nilaiKriteriaRes.data ?? [];
  const kegiatanIds = kegiatanList.map((k) => k.id);

  let hadirList: Array<{ kegiatan_id: string; nim: string }> = [];
  let nilaiList: Array<{ kegiatan_id: string; nim: string; bintang: number }> =
    [];

  if (kegiatanIds.length > 0) {
    const [hadirRes, nilaiRes] = await Promise.all([
      sb
        .from("hadir")
        .select("kegiatan_id, nim")
        .in("kegiatan_id", kegiatanIds),
      sb
        .from("nilai")
        .select("kegiatan_id, nim, bintang")
        .in("kegiatan_id", kegiatanIds),
    ]);
    if (hadirRes.error) throw new Error("Gagal memuat data kehadiran.");
    if (nilaiRes.error) throw new Error("Gagal memuat data nilai pemateri.");
    hadirList = hadirRes.data ?? [];
    nilaiList = nilaiRes.data ?? [];
  }

  const tokenPeranMap = new Map<string, string>();
  for (const p of penilaiList) {
    tokenPeranMap.set(p.id, p.peran);
  }

  const hadirCountByNim = new Map<string, number>();
  const hadirByKegiatan = new Map<string, Set<string>>();
  for (const h of hadirList) {
    hadirCountByNim.set(h.nim, (hadirCountByNim.get(h.nim) ?? 0) + 1);
    let set = hadirByKegiatan.get(h.kegiatan_id);
    if (!set) {
      set = new Set<string>();
      hadirByKegiatan.set(h.kegiatan_id, set);
    }
    set.add(h.nim);
  }

  const intelektualitasByNim = new Map<string, number>();
  const pemateriCountByNim = new Map<string, number>();
  for (const n of nilaiList) {
    intelektualitasByNim.set(
      n.nim,
      (intelektualitasByNim.get(n.nim) ?? 0) + Number(n.bintang || 0),
    );
    pemateriCountByNim.set(n.nim, (pemateriCountByNim.get(n.nim) ?? 0) + 1);
  }

  const kriteriaByNim = new Map<
    string,
    {
      integritas: number;
      loyalitas: number;
      kontribusi: number;
      solidaritas: number;
      ketua_score: number;
      pengurus_score: number;
    }
  >();
  const nilaiKriteriaCountByToken = new Map<string, number>();

  for (const nk of nilaiKriteriaList) {
    nilaiKriteriaCountByToken.set(
      nk.token_id,
      (nilaiKriteriaCountByToken.get(nk.token_id) ?? 0) + 1,
    );

    let rec = kriteriaByNim.get(nk.nim);
    if (!rec) {
      rec = {
        integritas: 0,
        loyalitas: 0,
        kontribusi: 0,
        solidaritas: 0,
        ketua_score: 0,
        pengurus_score: 0,
      };
      kriteriaByNim.set(nk.nim, rec);
    }

    const bintang = Number(nk.bintang || 0);
    if (nk.kriteria === "integritas") rec.integritas += bintang;
    else if (nk.kriteria === "loyalitas") rec.loyalitas += bintang;
    else if (nk.kriteria === "kontribusi") rec.kontribusi += bintang;
    else if (nk.kriteria === "solidaritas") rec.solidaritas += bintang;

    const peran = tokenPeranMap.get(nk.token_id);
    if (peran === "ketua") rec.ketua_score += bintang;
    else if (peran === "pengurus") rec.pengurus_score += bintang;
  }

  const totalKegiatan = kegiatanList.length;

  const unsorted: Omit<LeaderboardAdminRow, "peringkat">[] = anggotaList.map(
    (a) => {
      const jumlahHadir = hadirCountByNim.get(a.nim) ?? 0;
      const keaktifan = jumlahHadir; // 1 hadir = 1 poin bintang
      const intelektualitas = intelektualitasByNim.get(a.nim) ?? 0;
      const k = kriteriaByNim.get(a.nim) ?? {
        integritas: 0,
        loyalitas: 0,
        kontribusi: 0,
        solidaritas: 0,
        ketua_score: 0,
        pengurus_score: 0,
      };

      const totalBintang =
        k.integritas +
        intelektualitas +
        k.loyalitas +
        k.kontribusi +
        k.solidaritas +
        keaktifan;

      const persentaseHadir =
        totalKegiatan > 0
          ? Math.round((jumlahHadir / totalKegiatan) * 10_000) / 100
          : 0;

      return {
        nim: a.nim,
        nama: a.nama,
        avatar_url: (a as { avatar_url?: string | null }).avatar_url ?? null,
        total_bintang: totalBintang,
        jumlah_hadir: jumlahHadir,
        persentase_hadir: persentaseHadir,
        kategori: getKategoriKeaktifan(persentaseHadir),
        kriteria: {
          integritas: k.integritas,
          intelektualitas,
          loyalitas: k.loyalitas,
          kontribusi: k.kontribusi,
          solidaritas: k.solidaritas,
          keaktifan,
        },
        rincian: {
          pemateri_count: pemateriCountByNim.get(a.nim) ?? 0,
          ketua_score: k.ketua_score,
          pengurus_score: k.pengurus_score,
        },
      };
    },
  );

  // Urutan wajib: total_bintang DESC, jumlah_hadir DESC, nama ASC
  unsorted.sort((a, b) => {
    if (b.total_bintang !== a.total_bintang) {
      return b.total_bintang - a.total_bintang;
    }
    if (b.jumlah_hadir !== a.jumlah_hadir) {
      return b.jumlah_hadir - a.jumlah_hadir;
    }
    return a.nama.localeCompare(b.nama, "id");
  });

  const byNim = new Map<string, LeaderboardAdminRow>();
  const adminRows: LeaderboardAdminRow[] = unsorted.map((row, idx) => {
    const fullRow: LeaderboardAdminRow = { peringkat: idx + 1, ...row };
    byNim.set(row.nim, fullRow);
    return fullRow;
  });

  // Anggota hanya menerima 5 teratas TANPA nim, dan yang pernah hadir (> 0)
  const top5Anggota: LeaderboardAnggotaRow[] = adminRows
    .filter((row) => row.jumlah_hadir > 0)
    .slice(0, 5)
    .map((row, idx) => ({
      peringkat: idx + 1,
      nama: row.nama,
      avatar_url: row.avatar_url ?? null,
      total_bintang: row.total_bintang,
      jumlah_hadir: row.jumlah_hadir,
      kriteria: { ...row.kriteria },
      rincian: { ...row.rincian },
    }));

  return {
    totalKegiatan,
    adminRows,
    top5Anggota,
    byNim,
    hadirByKegiatan,
    kegiatanList,
    penilaiList,
    nilaiKriteriaCountByToken,
  };
}

async function buildAnggotaPayload(
  sb: SupabaseClient,
  anggota: { nim: string; nama: string },
) {
  const lb = await computeLeaderboard(sb);
  const myRow = lb.byNim.get(anggota.nim);

  const kegiatan = lb.kegiatanList.map((k) => ({
    id: k.id,
    periode: k.periode,
    judul: k.judul,
    jenis: k.jenis,
    waktu: k.waktu,
    tempat: k.tempat,
    buka: k.buka,
    sudah_hadir: lb.hadirByKegiatan.get(k.id)?.has(anggota.nim) ?? false,
    maps_url: k.maps_url ?? null,
    materi_url: k.materi_url ?? null,
    materi_nama: k.materi_nama ?? null,
    materi_tipe: k.materi_tipe ?? null,
  }));

  // Hitung streak kehadiran beruntun dari kegiatan terbaru ke terlama
  let streakHadir = 0;
  for (const k of lb.kegiatanList) {
    const attended = lb.hadirByKegiatan.get(k.id)?.has(anggota.nim) ?? false;
    if (attended) {
      streakHadir += 1;
    } else if (!k.buka) {
      // Hentikan streak hanya pada kegiatan yang sudah ditutup dan tidak dihadiri
      break;
    }
  }

  // Hitung selisih bintang menuju peringkat 5 besar (tanpa membocorkan skor individual lain jika tidak perlu)
  const myTotal = myRow?.total_bintang ?? 0;
  let selisihTop5: number | null = null;
  if (lb.top5Anggota.length > 0) {
    const rank5Score = lb.top5Anggota[lb.top5Anggota.length - 1].total_bintang;
    const isInTop5 =
      myRow !== undefined &&
      myRow.jumlah_hadir > 0 &&
      (lb.top5Anggota.length < 5 || myRow.peringkat <= 5);
    if (!isInTop5 && myTotal <= rank5Score) {
      selisihTop5 = Math.max(1, rank5Score - myTotal + (myRow && myRow.jumlah_hadir > 0 ? 1 : 0));
    }
  }

  const statsSaya = {
    nama: anggota.nama,
    peringkat: myRow?.peringkat ?? null,
    total_bintang: myTotal,
    jumlah_hadir: myRow?.jumlah_hadir ?? 0,
    total_kegiatan: lb.totalKegiatan,
    persentase_hadir: myRow?.persentase_hadir ?? 0,
    kategori: myRow?.kategori ?? "Kurang aktif",
    streak_hadir: streakHadir,
    selisih_top5: selisihTop5,
    kriteria: myRow?.kriteria ?? {
      integritas: 0,
      intelektualitas: 0,
      loyalitas: 0,
      kontribusi: 0,
      solidaritas: 0,
      keaktifan: 0,
    },
    rincian: myRow?.rincian ?? {
      pemateri_count: 0,
      ketua_score: 0,
      pengurus_score: 0,
    },
  };

  return {
    nama: anggota.nama,
    avatar_url: myRow?.avatar_url ?? null,
    periode: PERIODE,
    kegiatan,
    top5: lb.top5Anggota,
    stats_saya: statsSaya,
  };
}

async function buildAdminPayload(sb: SupabaseClient) {
  const [lb, prestasiRes] = await Promise.all([
    computeLeaderboard(sb),
    sb
      .from("prestasi")
      .select("id, periode, nim, judul, tanggal, keterangan")
      .eq("periode", PERIODE)
      .order("tanggal", { ascending: false }),
  ]);

  if (prestasiRes.error) throw new Error("Gagal memuat data prestasi.");

  const namaByNim = new Map<string, string>();
  for (const row of lb.adminRows) {
    namaByNim.set(row.nim, row.nama);
  }

  const kegiatan = lb.kegiatanList.map((k) => ({
    ...k,
    jumlah_hadir: lb.hadirByKegiatan.get(k.id)?.size ?? 0,
  }));

  const prestasi = (prestasiRes.data ?? []).map((p) => ({
    ...p,
    nama: namaByNim.get(p.nim) ?? p.nim,
  }));

  const penilai = lb.penilaiList.map((p) => ({
    ...p,
    jumlah_dinilai: lb.nilaiKriteriaCountByToken.get(p.id) ?? 0,
  }));

  return {
    periode: PERIODE,
    total_kegiatan: lb.totalKegiatan,
    kegiatan,
    peringkat: lb.adminRows,
    prestasi,
    penilai,
  };
}

async function buildPemateriPayload(sb: SupabaseClient, token: string) {
  if (!isUuid(token)) {
    throw new ApiError("Link pemateri tidak valid.", 400);
  }

  const { data: kegiatan, error: kErr } = await sb
    .from("kegiatan")
    .select(
      "id, periode, judul, jenis, waktu, tempat, buka, maps_url, materi_url, materi_nama, materi_tipe",
    )
    .eq("token", token)
    .maybeSingle();

  if (kErr) throw new Error("Gagal memuat data kegiatan.");
  if (!kegiatan) {
    throw new ApiError("Link pemateri tidak ditemukan.", 404);
  }

  const [hadirRes, nilaiRes] = await Promise.all([
    sb
      .from("hadir")
      .select("nim, waktu, anggota(nama)")
      .eq("kegiatan_id", kegiatan.id),
    sb
      .from("nilai")
      .select("nim, bintang")
      .eq("kegiatan_id", kegiatan.id),
  ]);

  if (hadirRes.error) throw new Error("Gagal memuat daftar peserta hadir.");
  if (nilaiRes.error) throw new Error("Gagal memuat nilai pemateri.");

  const nilaiMap = new Map<string, number>();
  for (const n of nilaiRes.data ?? []) {
    nilaiMap.set(n.nim, Number(n.bintang));
  }

  const peserta = (hadirRes.data ?? [])
    .map((h) => {
      const anggotaData = Array.isArray(h.anggota) ? h.anggota[0] : h.anggota;
      const nama =
        anggotaData && typeof anggotaData.nama === "string"
          ? anggotaData.nama
          : h.nim;
      return {
        nim: h.nim,
        nama,
        waktu: h.waktu,
        bintang: nilaiMap.get(h.nim) ?? null,
      };
    })
    .sort((a, b) => a.nama.localeCompare(b.nama, "id"));

  return { kegiatan, peserta };
}

async function buildPenilaiPayload(sb: SupabaseClient, token: string) {
  if (!isUuid(token)) {
    throw new ApiError("Link penilai tidak valid.", 400);
  }

  const { data: penilai, error: pErr } = await sb
    .from("penilai_token")
    .select("id, periode, peran, label, aktif")
    .eq("token", token)
    .maybeSingle();

  if (pErr) throw new Error("Gagal memuat data penilai.");
  if (!penilai || !penilai.aktif) {
    throw new ApiError("Link penilai tidak ditemukan atau sudah dinonaktifkan.", 404);
  }

  const [anggotaRes, nilaiRes, catatanRes] = await Promise.all([
    sb.from("anggota").select("nim, nama").order("nama", { ascending: true }),
    sb
      .from("nilai_kriteria")
      .select("nim, kriteria, bintang")
      .eq("token_id", penilai.id),
    sb
      .from("penilai_catatan")
      .select("nim, catatan")
      .eq("token_id", penilai.id),
  ]);

  if (anggotaRes.error) throw new Error("Gagal memuat daftar anggota.");
  if (nilaiRes.error) throw new Error("Gagal memuat nilai kriteria.");
  // Jika tabel penilai_catatan belum dibuat via migrations_v2.sql, tetap aman jalan tanpa catatan
  const catatanMap = new Map<string, string>();
  if (!catatanRes.error && catatanRes.data) {
    for (const c of catatanRes.data) {
      if (typeof c.catatan === "string") {
        catatanMap.set(c.nim, c.catatan);
      }
    }
  }

  const scoreMap = new Map<
    string,
    Record<KriteriaKey, number | null>
  >();

  for (const n of nilaiRes.data ?? []) {
    let rec = scoreMap.get(n.nim);
    if (!rec) {
      rec = {
        integritas: null,
        loyalitas: null,
        kontribusi: null,
        solidaritas: null,
      };
      scoreMap.set(n.nim, rec);
    }
    if (VALID_KRITERIA.has(n.kriteria)) {
      rec[n.kriteria as KriteriaKey] = Number(n.bintang);
    }
  }

  const anggota = (anggotaRes.data ?? []).map((a) => ({
    nim: a.nim,
    nama: a.nama,
    catatan: catatanMap.get(a.nim) ?? "",
    nilai: scoreMap.get(a.nim) ?? {
      integritas: null,
      loyalitas: null,
      kontribusi: null,
      solidaritas: null,
    },
  }));

  return {
    penilai: {
      id: penilai.id,
      periode: penilai.periode,
      peran: penilai.peran,
      label: penilai.label,
    },
    anggota,
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: getCorsHeaders(req) });
  }

  if (req.method !== "POST") {
    return jsonResponse(
      req,
      { ok: false, error: "Metode tidak diizinkan. Gunakan POST." },
      405,
    );
  }

  try {
    let payload: unknown;
    try {
      payload = await req.json();
    } catch {
      throw new ApiError("Format JSON tidak valid.", 400);
    }

    if (!payload || typeof payload !== "object") {
      throw new ApiError("Payload permintaan tidak valid.", 400);
    }

    const { aksi, d: rawData } = payload as { aksi?: unknown; d?: unknown };
    if (typeof aksi !== "string" || !aksi.trim()) {
      throw new ApiError("Aksi wajib diisi.", 400);
    }

    const d: JsonRecord =
      rawData && typeof rawData === "object" && !Array.isArray(rawData)
        ? (rawData as JsonRecord)
        : {};

    const sb = getAdminClient();

    switch (aksi.trim()) {
      case "masuk": {
        const anggota = await requireAnggota(sb, d);
        const data = await buildAnggotaPayload(sb, anggota);
        return jsonResponse(req, { ok: true, data });
      }

      case "absen": {
        const anggota = await requireAnggota(sb, d);
        const kegiatanId = asString(d.id);
        const kode = asString(d.kode);

        if (!isUuid(kegiatanId)) {
          throw new ApiError("ID kegiatan tidak valid.", 400);
        }
        if (!KODE_REGEX.test(kode)) {
          throw new ApiError("Kode kegiatan wajib 4 digit angka.", 400);
        }

        const { data: kegiatan, error: kErr } = await sb
          .from("kegiatan")
          .select("id, periode, buka, kode")
          .eq("id", kegiatanId)
          .eq("periode", PERIODE)
          .maybeSingle();

        if (kErr) throw new Error("Gagal memeriksa kegiatan.");
        if (!kegiatan) {
          throw new ApiError("Kegiatan tidak ditemukan.", 404);
        }
        if (!kegiatan.buka) {
          throw new ApiError("Absensi untuk kegiatan ini sudah ditutup.", 400);
        }

        const [kodeInputHash, kodeDbHash] = await Promise.all([
          sha256Bytes(kode),
          sha256Bytes(kegiatan.kode),
        ]);
        if (!constantTimeEqual(kodeInputHash, kodeDbHash)) {
          throw new ApiError("Kode absensi tidak sesuai.", 400);
        }

        const { error: insertErr } = await sb
          .from("hadir")
          .insert({ kegiatan_id: kegiatan.id, nim: anggota.nim });

        if (insertErr) {
          if (insertErr.code === "23505") {
            throw new ApiError(
              "Kamu sudah melakukan absen pada kegiatan ini.",
              409,
            );
          }
          throw new Error("Gagal menyimpan kehadiran.");
        }

        const data = await buildAnggotaPayload(sb, anggota);
        return jsonResponse(req, { ok: true, data });
      }

      case "admin": {
        await requireAdmin(sb, req, d);
        const data = await buildAdminPayload(sb);
        return jsonResponse(req, { ok: true, data });
      }

      case "buat": {
        await requireAdmin(sb, req, d);
        const judul = sanitizeSafeText(d.judul, 150);
        const jenis = asString(d.jenis);
        const waktuRaw = asString(d.waktu);
        const tempat = sanitizeSafeText(d.tempat, 150);
        const mapsUrl = validateMapsUrl(d.maps_url);

        if (!judul) throw new ApiError("Judul kegiatan wajib diisi.", 400);
        if (!VALID_JENIS.has(jenis)) {
          throw new ApiError(
            "Jenis kegiatan harus Rapat, Kajian, atau Proker.",
            400,
          );
        }
        const parsedWaktu = new Date(waktuRaw);
        if (!waktuRaw || Number.isNaN(parsedWaktu.getTime())) {
          throw new ApiError("Waktu kegiatan tidak valid.", 400);
        }
        if (!tempat) throw new ApiError("Tempat kegiatan wajib diisi.", 400);

        const kode = generateKode4Digit();
        const { error } = await sb.from("kegiatan").insert({
          periode: PERIODE,
          judul,
          jenis,
          waktu: parsedWaktu.toISOString(),
          tempat,
          buka: true,
          kode,
          maps_url: mapsUrl,
        });

        if (error) throw new Error("Gagal membuat kegiatan baru.");

        const waktuLabel = parsedWaktu.toLocaleString("id-ID", {
          day: "numeric",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
          timeZone: "Asia/Jakarta",
        });
        const pushRes = await sendPushNotificationToAll(sb, {
          title: `${jenis} Baru: ${judul}`,
          body: `${waktuLabel} WIB - ${tempat}. Ketuk untuk presensi & lihat materi.`,
          url: APP_URL ? APP_URL.split(",")[0].trim() : "/",
        });

        const data = await buildAdminPayload(sb);
        return jsonResponse(req, {
          ok: true,
          data: {
            ...data,
            push_configured: pushRes.configured,
            push_sent: pushRes.sent,
          },
        });
      }

      case "status": {
        await requireAdmin(sb, req, d);
        const id = asString(d.id);
        if (!isUuid(id)) {
          throw new ApiError("ID kegiatan tidak valid.", 400);
        }
        if (typeof d.buka !== "boolean") {
          throw new ApiError("Status buka wajib berupa boolean.", 400);
        }

        const { error } = await sb
          .from("kegiatan")
          .update({ buka: d.buka })
          .eq("id", id)
          .eq("periode", PERIODE);

        if (error) throw new Error("Gagal memperbarui status kegiatan.");
        const data = await buildAdminPayload(sb);
        return jsonResponse(req, { ok: true, data });
      }

      case "resetPin": {
        await requireAdmin(sb, req, d);
        const nim = asString(d.nim);
        if (!nim || !NIM_REGEX.test(nim)) {
          throw new ApiError("NIM tidak valid.", 400);
        }

        const { data: updated, error } = await sb
          .from("anggota")
          .update({ pin_hash: null })
          .eq("nim", nim)
          .select("nim")
          .maybeSingle();

        if (error) throw new Error("Gagal mereset PIN anggota.");
        if (!updated) throw new ApiError("Anggota tidak ditemukan.", 404);

        await resetAttempts(sb, `anggota:${nim}`);
        const data = await buildAdminPayload(sb);
        return jsonResponse(req, { ok: true, data });
      }

      case "imporAnggota": {
        await requireAdmin(sb, req, d);
        if (!Array.isArray(d.rows) || d.rows.length === 0) {
          throw new ApiError("Data CSV anggota kosong.", 400);
        }
        if (d.rows.length > 500) {
          throw new ApiError("Maksimal 500 baris sekali impor.", 400);
        }

        const dedup = new Map<string, { nim: string; nama: string }>();
        for (let i = 0; i < d.rows.length; i++) {
          const item = d.rows[i];
          if (!item || typeof item !== "object") continue;
          const row = item as JsonRecord;
          const nim = asString(row.nim);
          const nama = sanitizeSafeText(row.nama, 120);
          if (!nim || !nama) continue;
          if (!NIM_REGEX.test(nim)) {
            throw new ApiError(
              `Format NIM tidak valid pada baris ${i + 1}: ${nim}`,
              400,
            );
          }
          dedup.set(nim, { nim, nama });
        }

        const cleanRows = Array.from(dedup.values());
        if (cleanRows.length === 0) {
          throw new ApiError(
            "Tidak ada baris anggota yang valid (kolom nim dan nama wajib).",
            400,
          );
        }

        // Upsert hanya kolom nim & nama agar pin_hash anggota lama tetap utuh.
        const { error } = await sb
          .from("anggota")
          .upsert(cleanRows, { onConflict: "nim" });

        if (error) throw new Error("Gagal mengimpor data anggota.");
        const data = await buildAdminPayload(sb);
        return jsonResponse(req, { ok: true, data });
      }

      case "prestasi": {
        await requireAdmin(sb, req, d);
        const nim = asString(d.nim);
        const judul = sanitizeSafeText(d.judul, 150);
        const tanggal = asString(d.tanggal);
        const keterangan = sanitizeSafeText(d.keterangan, 400);

        if (!nim || !NIM_REGEX.test(nim)) {
          throw new ApiError("NIM tidak valid.", 400);
        }
        if (!judul) throw new ApiError("Judul prestasi wajib diisi.", 400);
        if (!DATE_REGEX.test(tanggal)) {
          throw new ApiError("Format tanggal harus YYYY-MM-DD.", 400);
        }

        const { data: anggota } = await sb
          .from("anggota")
          .select("nim")
          .eq("nim", nim)
          .maybeSingle();
        if (!anggota) {
          throw new ApiError("NIM anggota tidak ditemukan.", 404);
        }

        const { error } = await sb.from("prestasi").insert({
          periode: PERIODE,
          nim,
          judul,
          tanggal,
          keterangan: keterangan || null,
        });

        if (error) throw new Error("Gagal menambahkan prestasi.");
        const data = await buildAdminPayload(sb);
        return jsonResponse(req, { ok: true, data });
      }

      case "hapusPrestasi": {
        await requireAdmin(sb, req, d);
        const id = asString(d.id);
        if (!isUuid(id)) {
          throw new ApiError("ID prestasi tidak valid.", 400);
        }

        const { error } = await sb
          .from("prestasi")
          .delete()
          .eq("id", id)
          .eq("periode", PERIODE);

        if (error) throw new Error("Gagal menghapus prestasi.");
        const data = await buildAdminPayload(sb);
        return jsonResponse(req, { ok: true, data });
      }

      case "buatPenilai": {
        await requireAdmin(sb, req, d);
        const peran = asString(d.peran);
        const label = sanitizeSafeText(d.label, 120);

        if (!VALID_PERAN.has(peran)) {
          throw new ApiError("Peran penilai harus ketua atau pengurus.", 400);
        }
        if (!label) {
          throw new ApiError("Label penilai wajib diisi.", 400);
        }

        const { error } = await sb.from("penilai_token").insert({
          periode: PERIODE,
          peran,
          label,
          aktif: true,
        });

        if (error) throw new Error("Gagal membuat link penilai khusus.");
        const data = await buildAdminPayload(sb);
        return jsonResponse(req, { ok: true, data });
      }

      case "hapusPenilai": {
        await requireAdmin(sb, req, d);
        const id = asString(d.id);
        if (!isUuid(id)) {
          throw new ApiError("ID penilai tidak valid.", 400);
        }

        const { error } = await sb
          .from("penilai_token")
          .delete()
          .eq("id", id)
          .eq("periode", PERIODE);

        if (error) throw new Error("Gagal menghapus token penilai.");
        const data = await buildAdminPayload(sb);
        return jsonResponse(req, { ok: true, data });
      }

      case "daftarHadir": {
        await requireAdmin(sb, req, d);
        const id = asString(d.id);
        if (!isUuid(id)) {
          throw new ApiError("ID kegiatan tidak valid.", 400);
        }

        const { data: kegiatan, error: kErr } = await sb
          .from("kegiatan")
          .select("id, periode, judul, jenis, waktu, tempat, buka, kode, token")
          .eq("id", id)
          .eq("periode", PERIODE)
          .maybeSingle();

        if (kErr) throw new Error("Gagal memuat kegiatan.");
        if (!kegiatan) throw new ApiError("Kegiatan tidak ditemukan.", 404);

        const [hadirRes, nilaiRes] = await Promise.all([
          sb
            .from("hadir")
            .select("nim, waktu, anggota(nama)")
            .eq("kegiatan_id", kegiatan.id)
            .order("waktu", { ascending: true }),
          sb
            .from("nilai")
            .select("nim, bintang")
            .eq("kegiatan_id", kegiatan.id),
        ]);

        if (hadirRes.error) throw new Error("Gagal memuat daftar hadir.");
        if (nilaiRes.error) throw new Error("Gagal memuat nilai pemateri.");

        const nilaiMap = new Map<string, number>();
        for (const n of nilaiRes.data ?? []) {
          nilaiMap.set(n.nim, Number(n.bintang));
        }

        const hadir = (hadirRes.data ?? []).map((h) => {
          const anggotaData = Array.isArray(h.anggota) ? h.anggota[0] : h.anggota;
          const nama =
            anggotaData && typeof anggotaData.nama === "string"
              ? anggotaData.nama
              : h.nim;
          return {
            nim: h.nim,
            nama,
            waktu: h.waktu,
            bintang_intelektualitas: nilaiMap.get(h.nim) ?? null,
          };
        });

        return jsonResponse(req, { ok: true, data: { kegiatan, hadir } });
      }

      case "pemateri": {
        const token = asString(d.token);
        const key = `token:${getClientIp(req)}`;
        await checkRateLimit(sb, key);
        try {
          const data = await buildPemateriPayload(sb, token);
          await resetAttempts(sb, key);
          return jsonResponse(req, { ok: true, data });
        } catch (err) {
          if (err instanceof ApiError && err.status === 404) {
            await recordFailedAttempt(sb, key);
          }
          throw err;
        }
      }

      case "nilai": {
        const token = asString(d.token);
        const nim = asString(d.nim);
        const bintang = Number(d.bintang);

        if (!isUuid(token)) {
          throw new ApiError("Link pemateri tidak valid.", 400);
        }
        if (!nim || !NIM_REGEX.test(nim)) {
          throw new ApiError("NIM tidak valid.", 400);
        }
        if (!Number.isInteger(bintang) || bintang < 1 || bintang > 5) {
          throw new ApiError("Nilai bintang harus bilangan bulat 1 sampai 5.", 400);
        }

        const { data: kegiatan, error: kErr } = await sb
          .from("kegiatan")
          .select("id")
          .eq("token", token)
          .maybeSingle();

        if (kErr) throw new Error("Gagal memeriksa token kegiatan.");
        if (!kegiatan) {
          throw new ApiError("Link pemateri tidak ditemukan.", 404);
        }

        const { data: attended } = await sb
          .from("hadir")
          .select("nim")
          .eq("kegiatan_id", kegiatan.id)
          .eq("nim", nim)
          .maybeSingle();

        if (!attended) {
          throw new ApiError(
            "Peserta belum tercatat hadir pada kegiatan ini.",
            400,
          );
        }

        const { error: upsertErr } = await sb
          .from("nilai")
          .upsert(
            { kegiatan_id: kegiatan.id, nim, bintang },
            { onConflict: "kegiatan_id,nim" },
          );

        if (upsertErr) throw new Error("Gagal menyimpan nilai intelektualitas.");
        const data = await buildPemateriPayload(sb, token);
        return jsonResponse(req, { ok: true, data });
      }

      case "penilai": {
        const token = asString(d.token);
        const key = `token:${getClientIp(req)}`;
        await checkRateLimit(sb, key);
        try {
          const data = await buildPenilaiPayload(sb, token);
          await resetAttempts(sb, key);
          return jsonResponse(req, { ok: true, data });
        } catch (err) {
          if (err instanceof ApiError && err.status === 404) {
            await recordFailedAttempt(sb, key);
          }
          throw err;
        }
      }

      case "gantiPin": {
        const anggota = await requireAnggota(sb, {
          nim: d.nim,
          pin: d.pin_lama,
        });
        const pinBaru = asString(d.pin_baru);
        if (!PIN_REGEX.test(pinBaru)) {
          throw new ApiError("PIN baru wajib berupa angka 4 sampai 12 digit.", 400);
        }
        if (pinBaru === asString(d.pin_lama)) {
          throw new ApiError("PIN baru tidak boleh sama dengan PIN lama.", 400);
        }
        const newHash = await hashPin(pinBaru);
        const { error: upErr } = await sb
          .from("anggota")
          .update({ pin_hash: newHash })
          .eq("nim", anggota.nim);
        if (upErr) throw new Error("Gagal memperbarui PIN.");
        return jsonResponse(req, {
          ok: true,
          data: { pesan: "PIN berhasil diperbarui." },
        });
      }

      case "editKegiatan": {
        await requireAdmin(sb, req, d);
        const id = asString(d.id);
        const judul = sanitizeSafeText(d.judul, 150);
        const jenis = asString(d.jenis);
        const waktuRaw = asString(d.waktu);
        const tempat = sanitizeSafeText(d.tempat, 150);
        const mapsUrl = validateMapsUrl(d.maps_url);

        if (!isUuid(id)) throw new ApiError("ID kegiatan tidak valid.", 400);
        if (!judul) throw new ApiError("Judul kegiatan wajib diisi.", 400);
        if (!VALID_JENIS.has(jenis)) {
          throw new ApiError("Jenis kegiatan harus Rapat, Kajian, atau Proker.", 400);
        }
        const parsedWaktu = new Date(waktuRaw);
        if (!waktuRaw || Number.isNaN(parsedWaktu.getTime())) {
          throw new ApiError("Waktu kegiatan tidak valid.", 400);
        }
        if (!tempat) throw new ApiError("Tempat kegiatan wajib diisi.", 400);

        const { error } = await sb
          .from("kegiatan")
          .update({
            judul,
            jenis,
            waktu: parsedWaktu.toISOString(),
            tempat,
            maps_url: mapsUrl,
          })
          .eq("id", id)
          .eq("periode", PERIODE);

        if (error) throw new Error("Gagal memperbarui kegiatan.");
        const data = await buildAdminPayload(sb);
        return jsonResponse(req, { ok: true, data });
      }

      case "uploadMateri": {
        await requireAdmin(sb, req, d);
        const id = asString(d.id);
        const filenameRaw = asString(d.filename);
        const contentType = asString(d.content_type) || "application/octet-stream";
        const base64 = asString(d.base64);

        if (!isUuid(id)) throw new ApiError("ID kegiatan tidak valid.", 400);
        if (!filenameRaw || !base64) {
          throw new ApiError("File materi tidak lengkap.", 400);
        }

        const safeName = sanitizeFilename(filenameRaw);
        const ext = safeName.includes(".")
          ? safeName.split(".").pop()?.toLowerCase() ?? ""
          : "";
        if (!ALLOWED_MATERI_EXT.has(ext)) {
          throw new ApiError(
            "Format file tidak didukung. Gunakan PDF, PPT, PPTX, DOC, DOCX, XLS, XLSX, atau gambar.",
            400,
          );
        }

        const bytes = base64ToUint8Array(base64);
        if (bytes.byteLength === 0) {
          throw new ApiError("Isi file kosong.", 400);
        }
        if (bytes.byteLength > MAX_MATERI_BYTES) {
          throw new ApiError("Ukuran file materi maksimal 10 MB.", 400);
        }

        // Hapus materi lama jika ada
        const { data: existing } = await sb
          .from("kegiatan")
          .select("materi_url")
          .eq("id", id)
          .eq("periode", PERIODE)
          .maybeSingle();

        if (existing?.materi_url) {
          const oldPath = extractStoragePath(existing.materi_url);
          if (oldPath) {
            await sb.storage.from("materi").remove([oldPath]);
          }
        }

        // Pastikan bucket tersedia
        await sb.storage.createBucket("materi", { public: true }).catch(() => undefined);

        const storagePath = `${id}/${crypto.randomUUID()}-${safeName}`;
        const { error: uploadErr } = await sb.storage
          .from("materi")
          .upload(storagePath, bytes, {
            contentType,
            upsert: true,
          });

        if (uploadErr) {
          throw new ApiError(
            `Gagal mengunggah file materi: ${uploadErr.message}`,
            500,
          );
        }

        const { data: publicUrlData } = sb.storage
          .from("materi")
          .getPublicUrl(storagePath);

        const { error: updateErr } = await sb
          .from("kegiatan")
          .update({
            materi_url: publicUrlData.publicUrl,
            materi_nama: filenameRaw.slice(0, 120),
            materi_tipe: ext.toUpperCase(),
          })
          .eq("id", id)
          .eq("periode", PERIODE);

        if (updateErr) throw new Error("Gagal menyimpan tautan materi di kegiatan.");
        const data = await buildAdminPayload(sb);
        return jsonResponse(req, { ok: true, data });
      }

      case "hapusMateri": {
        await requireAdmin(sb, req, d);
        const id = asString(d.id);
        if (!isUuid(id)) throw new ApiError("ID kegiatan tidak valid.", 400);

        const { data: existing } = await sb
          .from("kegiatan")
          .select("materi_url")
          .eq("id", id)
          .eq("periode", PERIODE)
          .maybeSingle();

        if (existing?.materi_url) {
          const oldPath = extractStoragePath(existing.materi_url);
          if (oldPath) {
            await sb.storage.from("materi").remove([oldPath]);
          }
        }

        const { error } = await sb
          .from("kegiatan")
          .update({
            materi_url: null,
            materi_nama: null,
            materi_tipe: null,
          })
          .eq("id", id)
          .eq("periode", PERIODE);

        if (error) throw new Error("Gagal menghapus materi kegiatan.");
        const data = await buildAdminPayload(sb);
        return jsonResponse(req, { ok: true, data });
      }

      case "testPush": {
        await requireAdmin(sb, req, d);
        const pushRes = await sendPushNotificationToAll(sb, {
          title: "Tes Notifikasi Arthavira XV",
          body: "Notifikasi push PWA berhasil aktif di perangkat ini!",
          url: APP_URL ? APP_URL.split(",")[0].trim() : "/",
        });
        return jsonResponse(req, { ok: true, data: pushRes });
      }

      case "publicLeaderboard": {
        const lb = await computeLeaderboard(sb);
        // Publik tidak pernah menerima NIM demi privasi anggota
        const items = lb.adminRows
          .filter((row) => row.jumlah_hadir > 0 || row.total_bintang > 0)
          .map((row, idx) => ({
            peringkat: idx + 1,
            nama: row.nama,
            avatar_url: row.avatar_url ?? null,
            total_bintang: row.total_bintang,
            jumlah_hadir: row.jumlah_hadir,
            kriteria: { ...row.kriteria },
            rincian: { ...row.rincian },
          }));

        return jsonResponse(req, {
          ok: true,
          data: {
            periode: PERIODE,
            total_kegiatan: lb.totalKegiatan,
            total_anggota: lb.adminRows.length,
            items,
            updated_at: new Date().toLocaleTimeString("id-ID", {
              hour: "2-digit",
              minute: "2-digit",
              timeZone: "Asia/Jakarta",
            }) + " WIB",
          },
        });
      }

      case "getVapidPublicKey": {
        return jsonResponse(req, {
          ok: true,
          data: { publicKey: VAPID_PUBLIC_KEY },
        });
      }

      case "subscribePush": {
        const endpoint = asString(d.endpoint);
        const p256dh = asString(d.p256dh);
        const auth = asString(d.auth);
        const nimRaw = asString(d.nim);

        if (!endpoint || !p256dh || !auth) {
          throw new ApiError("Data langganan push tidak lengkap.", 400);
        }
        try {
          const u = new URL(endpoint);
          if (u.protocol !== "https:") {
            throw new Error("invalid");
          }
        } catch {
          throw new ApiError("Endpoint push harus menggunakan HTTPS.", 400);
        }

        const nim = nimRaw && NIM_REGEX.test(nimRaw) ? nimRaw : null;
        const { error } = await sb.from("push_subscriptions").upsert(
          {
            endpoint,
            p256dh,
            auth,
            nim,
          },
          { onConflict: "endpoint" },
        );

        if (error) {
          throw new ApiError(
            "Tabel push_subscriptions belum dibuat. Jalankan supabase/migrations_v3.sql di SQL Editor Supabase.",
            500,
          );
        }
        return jsonResponse(req, { ok: true, data: { ok: true } });
      }

      case "setAvatar": {
        const anggota = await requireAnggota(sb, d);
        const rawUrl = d.avatar_url;
        let cleanUrl: string | null = null;
        if (typeof rawUrl === "string" && rawUrl.trim()) {
          const trimmed = rawUrl.trim();
          if (
            trimmed.startsWith("/avatars/") &&
            /^[A-Za-z0-9._/-]+$/.test(trimmed) &&
            !trimmed.includes("..")
          ) {
            cleanUrl = trimmed;
          } else {
            throw new ApiError("Path karakter avatar tidak valid.", 400);
          }
        }
        const { error: upErr } = await sb
          .from("anggota")
          .update({ avatar_url: cleanUrl })
          .eq("nim", anggota.nim);
        if (upErr) {
          throw new ApiError(
            "Kolom avatar_url belum ada. Jalankan supabase/migrations_all.sql di SQL Editor Supabase.",
            500,
          );
        }
        const data = await buildAnggotaPayload(sb, anggota);
        return jsonResponse(req, { ok: true, data });
      }

      case "uploadAvatar": {
        const anggota = await requireAnggota(sb, d);
        const filenameRaw = asString(d.filename);
        const contentType = asString(d.content_type) || "image/jpeg";
        const base64 = asString(d.base64);

        if (!filenameRaw || !base64) {
          throw new ApiError("Foto profil tidak lengkap.", 400);
        }
        if (!contentType.startsWith("image/")) {
          throw new ApiError("File wajib berupa gambar (JPG/PNG/WebP).", 400);
        }

        const bytes = base64ToUint8Array(base64);
        if (bytes.byteLength === 0) throw new ApiError("Isi file kosong.", 400);
        if (bytes.byteLength > 2 * 1024 * 1024) {
          throw new ApiError("Ukuran foto profil maksimal 2 MB.", 400);
        }

        const ext = filenameRaw.includes(".")
          ? filenameRaw.split(".").pop()?.toLowerCase() ?? "jpg"
          : "jpg";
        const safeExt = ["jpg", "jpeg", "png", "webp"].includes(ext) ? ext : "jpg";
        await sb.storage.createBucket("avatars", { public: true }).catch(() => undefined);

        const path = `${anggota.nim}/${crypto.randomUUID()}.${safeExt}`;
        const { error: upStorageErr } = await sb.storage
          .from("avatars")
          .upload(path, bytes, { contentType, upsert: true });

        if (upStorageErr) {
          throw new ApiError(`Gagal mengunggah foto: ${upStorageErr.message}`, 500);
        }

        const { data: pub } = sb.storage.from("avatars").getPublicUrl(path);
        const { error: upErr } = await sb
          .from("anggota")
          .update({ avatar_url: pub.publicUrl })
          .eq("nim", anggota.nim);

        if (upErr) {
          throw new ApiError(
            "Kolom avatar_url belum ada. Jalankan supabase/migrations_all.sql di SQL Editor Supabase.",
            500,
          );
        }
        const data = await buildAnggotaPayload(sb, anggota);
        return jsonResponse(req, { ok: true, data });
      }

      case "unsubscribePush": {
        const endpoint = asString(d.endpoint);
        if (endpoint) {
          await sb.from("push_subscriptions").delete().eq("endpoint", endpoint);
        }
        return jsonResponse(req, { ok: true, data: { ok: true } });
      }

      case "hapusKegiatan": {
        await requireAdmin(sb, req, d);
        const id = asString(d.id);
        if (!isUuid(id)) throw new ApiError("ID kegiatan tidak valid.", 400);

        const { error } = await sb
          .from("kegiatan")
          .delete()
          .eq("id", id)
          .eq("periode", PERIODE);

        if (error) throw new Error("Gagal menghapus kegiatan.");
        const data = await buildAdminPayload(sb);
        return jsonResponse(req, { ok: true, data });
      }

      case "resetNilai": {
        const token = asString(d.token);
        const nim = asString(d.nim);
        if (!isUuid(token)) throw new ApiError("Link pemateri tidak valid.", 400);
        if (!nim || !NIM_REGEX.test(nim)) throw new ApiError("NIM tidak valid.", 400);

        const { data: kegiatan, error: kErr } = await sb
          .from("kegiatan")
          .select("id")
          .eq("token", token)
          .maybeSingle();

        if (kErr) throw new Error("Gagal memeriksa token kegiatan.");
        if (!kegiatan) throw new ApiError("Link pemateri tidak ditemukan.", 404);

        const { error: delErr } = await sb
          .from("nilai")
          .delete()
          .eq("kegiatan_id", kegiatan.id)
          .eq("nim", nim);

        if (delErr) throw new Error("Gagal mereset nilai peserta.");
        const data = await buildPemateriPayload(sb, token);
        return jsonResponse(req, { ok: true, data });
      }

      case "resetNilaiKriteria": {
        const token = asString(d.token);
        const nim = asString(d.nim);
        const kriteria = asString(d.kriteria);
        if (!isUuid(token)) throw new ApiError("Link penilai tidak valid.", 400);
        if (!nim || !NIM_REGEX.test(nim)) throw new ApiError("NIM tidak valid.", 400);

        const { data: penilai, error: pErr } = await sb
          .from("penilai_token")
          .select("id, aktif")
          .eq("token", token)
          .maybeSingle();

        if (pErr) throw new Error("Gagal memeriksa token penilai.");
        if (!penilai || !penilai.aktif) {
          throw new ApiError("Link penilai tidak ditemukan atau sudah dinonaktifkan.", 404);
        }

        let query = sb
          .from("nilai_kriteria")
          .delete()
          .eq("token_id", penilai.id)
          .eq("nim", nim);
        if (kriteria && VALID_KRITERIA.has(kriteria)) {
          query = query.eq("kriteria", kriteria);
        }
        const { error: delErr } = await query;
        if (delErr) throw new Error("Gagal mereset nilai kriteria.");
        const data = await buildPenilaiPayload(sb, token);
        return jsonResponse(req, { ok: true, data });
      }

      case "catatanPenilai": {
        const token = asString(d.token);
        const nim = asString(d.nim);
        const catatan = sanitizeSafeText(d.catatan, 300);

        if (!isUuid(token)) throw new ApiError("Link penilai tidak valid.", 400);
        if (!nim || !NIM_REGEX.test(nim)) throw new ApiError("NIM tidak valid.", 400);

        const { data: penilai, error: pErr } = await sb
          .from("penilai_token")
          .select("id, aktif")
          .eq("token", token)
          .maybeSingle();

        if (pErr) throw new Error("Gagal memeriksa token penilai.");
        if (!penilai || !penilai.aktif) {
          throw new ApiError("Link penilai tidak ditemukan atau sudah dinonaktifkan.", 404);
        }

        if (!catatan) {
          await sb
            .from("penilai_catatan")
            .delete()
            .eq("token_id", penilai.id)
            .eq("nim", nim);
        } else {
          const { error: upErr } = await sb.from("penilai_catatan").upsert(
            {
              token_id: penilai.id,
              nim,
              catatan,
              updated_at: new Date().toISOString(),
            },
            { onConflict: "token_id,nim" },
          );
          if (upErr) {
            throw new ApiError(
              "Tabel catatan belum aktif. Jalankan supabase/migrations_v2.sql di SQL Editor Supabase.",
              500,
            );
          }
        }
        const data = await buildPenilaiPayload(sb, token);
        return jsonResponse(req, { ok: true, data });
      }

      case "nilaiKriteria": {
        const token = asString(d.token);
        const nim = asString(d.nim);
        const kriteria = asString(d.kriteria);
        const bintang = Number(d.bintang);

        if (!isUuid(token)) {
          throw new ApiError("Link penilai tidak valid.", 400);
        }
        if (!nim || !NIM_REGEX.test(nim)) {
          throw new ApiError("NIM tidak valid.", 400);
        }
        if (!VALID_KRITERIA.has(kriteria)) {
          throw new ApiError(
            "Kriteria harus integritas, loyalitas, kontribusi, atau solidaritas.",
            400,
          );
        }
        if (!Number.isInteger(bintang) || bintang < 1 || bintang > 5) {
          throw new ApiError("Nilai bintang harus bilangan bulat 1 sampai 5.", 400);
        }

        const { data: penilai, error: pErr } = await sb
          .from("penilai_token")
          .select("id, periode, aktif")
          .eq("token", token)
          .maybeSingle();

        if (pErr) throw new Error("Gagal memeriksa token penilai.");
        if (!penilai || !penilai.aktif) {
          throw new ApiError(
            "Link penilai tidak ditemukan atau sudah dinonaktifkan.",
            404,
          );
        }

        const { data: anggota } = await sb
          .from("anggota")
          .select("nim")
          .eq("nim", nim)
          .maybeSingle();

        if (!anggota) {
          throw new ApiError("NIM anggota tidak ditemukan.", 404);
        }

        const { error: upsertErr } = await sb.from("nilai_kriteria").upsert(
          {
            token_id: penilai.id,
            periode: penilai.periode,
            nim,
            kriteria,
            bintang,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "token_id,nim,kriteria" },
        );

        if (upsertErr) throw new Error("Gagal menyimpan nilai kriteria.");
        const data = await buildPenilaiPayload(sb, token);
        return jsonResponse(req, { ok: true, data });
      }

      default:
        throw new ApiError(`Aksi "${aksi}" tidak dikenali.`, 400);
    }
  } catch (err) {
    if (err instanceof ApiError) {
      return jsonResponse(req, { ok: false, error: err.message }, err.status);
    }
    const message =
      err instanceof Error
        ? err.message
        : "Terjadi kesalahan internal pada server.";
    return jsonResponse(req, { ok: false, error: message }, 500);
  }
});
