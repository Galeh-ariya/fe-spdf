import axios from "axios";
import type { AxiosError } from "axios";
import type { ApiError, NormalizedApiError } from "../types/document";

export const API_BASE_URL: string =
  import.meta.env.VITE_API_BASE_URL ?? "http://localhost:4001";

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  // Render PDF besar bisa lama, jadi jangan pakai timeout default axios.
  timeout: 60000,
});

/**
 * Response `/encrypt` bertipe blob, sehingga saat backend gagal, axios tetap
 * menyerahkan body error sebagai Blob berisi teks JSON — bukan objek.
 * Tanpa konversi ini, UI akan menampilkan `[object Blob]`.
 */
async function parseBlobError(blob: Blob): Promise<Partial<ApiError> | null> {
  try {
    const text = await blob.text();
    const parsed: unknown = JSON.parse(text);
    if (typeof parsed === "object" && parsed !== null) {
      return parsed as Partial<ApiError>;
    }
    return null;
  } catch {
    // Blob bukan JSON (mis. HTML error page dari proxy). Biarkan pemanggil
    // memakai pesan fallback berdasarkan status HTTP.
    return null;
  }
}

function messageForStatus(status: number): string {
  if (status === 413) {
    return "File terlalu besar untuk diproses server. Coba PDF dengan ukuran lebih kecil.";
  }
  if (status === 429) {
    return "Terlalu banyak permintaan dalam waktu singkat. Tunggu sebentar, lalu coba lagi.";
  }
  if (status === 503) {
    return "Server sedang penuh. Tunggu beberapa saat, lalu coba unggah lagi.";
  }
  if (status >= 500) {
    return "Server gagal memproses file ini. Coba lagi; kalau tetap gagal, periksa log backend.";
  }
  return "Permintaan ditolak server. Periksa file yang kamu unggah, lalu coba lagi.";
}

async function normalizeError(error: AxiosError): Promise<NormalizedApiError> {
  if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
    return {
      message:
        "Server terlalu lama merespons (lebih dari 60 detik). Coba lagi dengan file yang lebih kecil.",
      code: "TIMEOUT",
      status: null,
    };
  }

  if (error.code === "ERR_NETWORK" || !error.response) {
    return {
      message: `Tidak bisa terhubung ke server di ${API_BASE_URL}. Pastikan backend sedang berjalan, lalu coba lagi.`,
      code: "NETWORK_ERROR",
      status: null,
    };
  }

  const { status, data } = error.response;

  let payload: Partial<ApiError> | null = null;
  if (data instanceof Blob) {
    payload = await parseBlobError(data);
  } else if (typeof data === "object" && data !== null) {
    payload = data as Partial<ApiError>;
  } else if (typeof data === "string" && data.trim().length > 0) {
    try {
      payload = JSON.parse(data) as Partial<ApiError>;
    } catch {
      payload = { message: data };
    }
  }

  const message =
    typeof payload?.message === "string" && payload.message.trim().length > 0
      ? payload.message
      : messageForStatus(status);

  return {
    message,
    code: typeof payload?.code === "string" ? payload.code : null,
    status,
  };
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => Promise.reject(await normalizeError(error)),
);
