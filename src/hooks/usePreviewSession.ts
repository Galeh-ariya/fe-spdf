import { useCallback, useEffect, useRef, useState } from "react";
import { createSession, deleteSession } from "../api/documents.api";
import { API_BASE_URL } from "../api/client";
import { formatError } from "../utils/formatError";
import type { SessionData } from "../types/document";

export type PreviewStatus = "idle" | "uploading" | "viewing" | "error";

/**
 * Membungkus seluruh siklus hidup session preview: membuat, menyimpan, dan
 * memastikan session dihapus di backend lewat tiga jalur — tombol "Tutup",
 * unmount komponen, dan penutupan tab.
 */
export function usePreviewSession() {
  const [session, setSession] = useState<SessionData | null>(null);
  const [status, setStatus] = useState<PreviewStatus>("idle");
  const [error, setError] = useState<string | null>(null);

  // Sumber kebenaran untuk cleanup. State tidak bisa dipakai di dalam cleanup
  // unmount karena closure-nya sudah basi saat itu.
  const sessionIdRef = useRef<string | null>(null);

  /** Hapus di backend tanpa menunggu hasilnya; kegagalan tidak perlu ke UI. */
  const discard = useCallback((sessionId: string) => {
    void deleteSession(sessionId).catch(() => {
      /* session mungkin sudah kedaluwarsa sendiri di backend */
    });
  }, []);

  const openFile = useCallback(
    async (file: File) => {
      const previous = sessionIdRef.current;
      sessionIdRef.current = null;
      if (previous) discard(previous);

      setSession(null);
      setError(null);
      setStatus("uploading");

      try {
        const data = await createSession(file);
        sessionIdRef.current = data.sessionId;
        setSession(data);
        setStatus("viewing");
      } catch (caught) {
        sessionIdRef.current = null;
        setSession(null);
        setError(formatError(caught));
        setStatus("error");
      }
    },
    [discard],
  );

  /**
   * Tutup session dan kembali ke `idle`. `notice` dipakai saat penutupan bukan
   * karena aksi user, mis. sesi habis atau gambar halaman gagal dimuat.
   */
  const closeSession = useCallback(
    (notice?: string) => {
      const current = sessionIdRef.current;
      sessionIdRef.current = null;
      if (current) discard(current);

      setSession(null);
      setStatus("idle");
      setError(notice ?? null);
    },
    [discard],
  );

  // Pemicu 1: komponen viewer unmount (pindah halaman lewat router).
  useEffect(() => {
    return () => {
      const current = sessionIdRef.current;
      if (!current) return;
      sessionIdRef.current = null;
      void deleteSession(current).catch(() => {});
    };
  }, []);

  // Pemicu 2: tab ditutup atau di-refresh. axios tidak dijamin selesai di titik
  // ini, jadi pakai fetch `keepalive` yang tetap mendukung method DELETE.
  useEffect(() => {
    const handleBeforeUnload = () => {
      const current = sessionIdRef.current;
      if (!current) return;
      void fetch(`${API_BASE_URL}/api/documents/session/${current}`, {
        method: "DELETE",
        keepalive: true,
      }).catch(() => {});
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, []);

  return { session, status, error, openFile, closeSession };
}
