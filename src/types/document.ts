/**
 * Semua kontrak data antara frontend dan backend PDF Locker.
 *
 * Catatan keamanan: tidak ada satu pun tipe di sini yang memuat password.
 * Password milik backend sepenuhnya dan tidak pernah sampai ke client.
 */

/** Bentuk baku response sukses dari backend. */
export interface ApiSuccess<T> {
  success: true;
  data: T;
}

/** Bentuk baku response error dari backend. */
export interface ApiError {
  success: false;
  message: string;
  code?: string;
}

/**
 * Error yang sudah dinormalkan oleh interceptor di `api/client.ts`.
 * Semua kegagalan — HTTP error, blob berisi JSON, backend mati, timeout —
 * sampai ke UI dalam bentuk ini.
 */
export interface NormalizedApiError {
  message: string;
  code: string | null;
  status: number | null;
}

/** Response `GET /api/health`. */
export interface HealthData {
  status: string;
  database: string;
}

/** Response `POST /api/documents/session`. */
export interface SessionData {
  sessionId: string;
  pageCount: number;
  filename: string;
  /** Sisa umur session dalam detik saat response diterima. */
  expiresIn: number;
}

/** Hasil `POST /api/documents/encrypt` setelah header dibaca. */
export interface EncryptResult {
  blob: Blob;
  filename: string;
  /** Dari header `X-Document-Id`. Null kalau header tidak terbaca. */
  documentId: string | null;
}

/**
 * State halaman "Kunci PDF" sebagai discriminated union, supaya TypeScript
 * mencegah kombinasi yang mustahil (mis. `result` ada saat masih `uploading`).
 */
export type UploadState =
  | { status: "idle" }
  | { status: "uploading"; progress: number }
  | { status: "success"; result: EncryptResult }
  | { status: "error"; message: string };

/** Type guard untuk error yang sudah lewat interceptor. */
export function isNormalizedApiError(value: unknown): value is NormalizedApiError {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.message === "string" &&
    "code" in candidate &&
    "status" in candidate
  );
}
