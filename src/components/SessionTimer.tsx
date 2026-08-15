import { useEffect, useRef, useState } from "react";

interface SessionTimerProps {
  /** Sisa umur session dalam detik saat komponen dipasang. */
  expiresIn: number;
  onExpire: () => void;
}

function formatDuration(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

/**
 * Hitung mundur berbasis timestamp target, bukan counter yang dikurangi tiap
 * detik — `setInterval` melenceng saat tab tidak aktif, dan counter akan ikut
 * melenceng sementara session di backend tetap berjalan sesuai waktu asli.
 */
export default function SessionTimer({ expiresIn, onExpire }: SessionTimerProps) {
  const [remaining, setRemaining] = useState(() => Math.max(0, Math.round(expiresIn)));

  // Disimpan di ref supaya identitas callback yang berubah tiap render tidak
  // me-reset interval.
  const onExpireRef = useRef(onExpire);
  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    const target = Date.now() + expiresIn * 1000;
    let expired = false;
    let intervalId = 0;

    const tick = () => {
      const left = Math.max(0, Math.ceil((target - Date.now()) / 1000));
      setRemaining(left);
      if (left === 0 && !expired) {
        expired = true;
        window.clearInterval(intervalId);
        onExpireRef.current();
      }
    };

    tick();
    intervalId = window.setInterval(tick, 1000);
    return () => window.clearInterval(intervalId);
  }, [expiresIn]);

  const isCritical = remaining <= 60;

  return (
    <span
      className="muted"
      // Live region dimatikan supaya screen reader tidak membacakan tiap detik.
      aria-live="off"
      style={isCritical ? { color: "var(--color-error-text)" } : undefined}
    >
      Sisa waktu sesi: <strong>{formatDuration(remaining)}</strong>
    </span>
  );
}
