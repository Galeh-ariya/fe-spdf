import { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import { checkHealth } from "../api/documents.api";

type HealthStatus = "checking" | "online" | "offline";

const LABELS: Record<HealthStatus, string> = {
  checking: "Memeriksa backend…",
  online: "Backend terhubung",
  offline: "Backend tidak terhubung",
};

export default function Navbar() {
  const [health, setHealth] = useState<HealthStatus>("checking");

  useEffect(() => {
    // Flag ini mencegah setState setelah komponen unmount.
    let cancelled = false;

    const ping = async () => {
      try {
        await checkHealth();
        if (!cancelled) setHealth("online");
      } catch {
        if (!cancelled) setHealth("offline");
      }
    };

    void ping();
    const intervalId = window.setInterval(() => void ping(), 30000);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, []);

  return (
    <nav className="navbar">
      <div className="navbar-inner">
        <span className="navbar-brand">PDF Locker</span>

        <NavLink to="/" className="navbar-link" end>
          Kunci PDF
        </NavLink>
        <NavLink to="/buka" className="navbar-link">
          Buka PDF
        </NavLink>

        <span className="row" style={{ marginLeft: "auto", gap: "var(--space-2)" }}>
          <span
            className={`health-dot${health === "checking" ? "" : ` ${health}`}`}
          />
          <span className="muted">{LABELS[health]}</span>
        </span>
      </div>
    </nav>
  );
}
