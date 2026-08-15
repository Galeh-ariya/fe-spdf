import { API_BASE_URL, apiClient } from "./client";
import type {
  ApiSuccess,
  EncryptResult,
  HealthData,
  SessionData,
} from "../types/document";

/** Ubah `laporan.pdf` menjadi `laporan-locked.pdf`. */
function buildFallbackName(originalName: string): string {
  const trimmed = originalName.trim();
  const base = trimmed.toLowerCase().endsWith(".pdf")
    ? trimmed.slice(0, -4)
    : trimmed;
  return `${base.length > 0 ? base : "dokumen"}-locked.pdf`;
}

/**
 * Ambil nama file dari header `Content-Disposition`.
 *
 * Header ini bisa tidak terbaca sama sekali kalau backend belum menyertakan
 * `Access-Control-Expose-Headers`, jadi fallback wajib ada supaya UI tidak
 * pernah menampilkan `undefined.pdf`.
 */
export function parseFilename(header: unknown, originalName: string): string {
  const fallback = buildFallbackName(originalName);
  if (typeof header !== "string" || header.length === 0) return fallback;

  // Bentuk RFC 5987: filename*=UTF-8''nama%20file.pdf
  const encoded = /filename\*\s*=\s*(?:UTF-8'')?([^;]+)/i.exec(header);
  if (encoded?.[1]) {
    const raw = encoded[1].trim().replace(/^"|"$/g, "");
    try {
      const decoded = decodeURIComponent(raw);
      if (decoded.length > 0) return decoded;
    } catch {
      if (raw.length > 0) return raw;
    }
  }

  // Bentuk umum: filename="nama file.pdf"
  const plain = /filename\s*=\s*"?([^";]+)"?/i.exec(header);
  const name = plain?.[1]?.trim();
  return name && name.length > 0 ? name : fallback;
}

export async function checkHealth(): Promise<HealthData> {
  const response = await apiClient.get<ApiSuccess<HealthData>>("/api/health");
  return response.data.data;
}

/**
 * Kunci PDF. Response-nya binary, jadi `responseType: "blob"` wajib.
 * `onProgress` menerima persentase 0–100 saat ukuran total diketahui.
 */
export async function encryptDocument(
  file: File,
  onProgress?: (percent: number) => void,
): Promise<EncryptResult> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await apiClient.post<Blob>(
    "/api/documents/encrypt",
    formData,
    {
      responseType: "blob",
      onUploadProgress: (event) => {
        if (!onProgress || !event.total) return;
        onProgress(Math.round((event.loaded * 100) / event.total));
      },
    },
  );

  const documentId = response.headers["x-document-id"];

  return {
    blob: response.data,
    filename: parseFilename(response.headers["content-disposition"], file.name),
    documentId: typeof documentId === "string" && documentId.length > 0 ? documentId : null,
  };
}

export async function createSession(file: File): Promise<SessionData> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await apiClient.post<ApiSuccess<SessionData>>(
    "/api/documents/session",
    formData,
  );
  return response.data.data;
}

export async function deleteSession(sessionId: string): Promise<void> {
  await apiClient.delete(`/api/documents/session/${sessionId}`);
}

/** URL gambar halaman, dipasang langsung sebagai `src` pada `<img>`. */
export function getPageUrl(sessionId: string, pageNo: number): string {
  return `${API_BASE_URL}/api/documents/session/${sessionId}/page/${pageNo}`;
}
