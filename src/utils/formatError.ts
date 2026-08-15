import { isNormalizedApiError } from "../types/document";

/**
 * Pemetaan `code` dari backend ke pesan yang menjelaskan apa yang terjadi
 * dan apa langkah user berikutnya.
 */
const MESSAGES: Record<string, string> = {
  DOCUMENT_NOT_FOUND:
    "File ini tidak terdaftar. Pastikan kamu mengunggah file yang dikunci lewat aplikasi ini.",
  SESSION_EXPIRED: "Sesi berakhir. Unggah file lagi untuk melanjutkan.",
  SESSION_NOT_FOUND: "Sesi berakhir. Unggah file lagi untuk melanjutkan.",
  PAGE_NOT_FOUND:
    "Halaman ini tidak ada di dokumen. Tutup viewer, lalu unggah ulang filenya.",
  INVALID_FILE: "File tidak bisa dibaca. Pastikan yang diunggah adalah PDF.",
  FILE_TOO_LARGE:
    "Ukuran file melebihi batas server. Coba PDF yang lebih kecil.",
  NETWORK_ERROR:
    "Tidak bisa terhubung ke server. Pastikan backend sedang berjalan, lalu coba lagi.",
  TIMEOUT:
    "Server terlalu lama merespons. Coba lagi dengan file yang lebih kecil.",
};

const GENERIC_MESSAGE =
  "File gagal diproses. Coba unggah ulang; kalau tetap gagal, periksa apakah backend berjalan normal.";

/** Ubah error apa pun (dari interceptor maupun lainnya) jadi pesan untuk user. */
export function formatError(error: unknown): string {
  if (isNormalizedApiError(error)) {
    if (error.code && MESSAGES[error.code]) return MESSAGES[error.code];
    if (error.status === 503) {
      return "Server sedang penuh. Tunggu beberapa saat, lalu coba unggah lagi.";
    }
    if (error.message.trim().length > 0) return error.message;
    return GENERIC_MESSAGE;
  }

  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }

  return GENERIC_MESSAGE;
}

/** Pesan untuk `code` tertentu, dipakai saat error datang bukan dari axios. */
export function messageForCode(code: string): string {
  return MESSAGES[code] ?? GENERIC_MESSAGE;
}
