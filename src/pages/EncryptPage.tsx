import { useState } from "react";
import FilePicker from "../components/FilePicker";
import StatusMessage from "../components/StatusMessage";
import { encryptDocument } from "../api/documents.api";
import { downloadBlob } from "../utils/download";
import { formatError } from "../utils/formatError";
import type { UploadState } from "../types/document";

export default function EncryptPage() {
  const [file, setFile] = useState<File | null>(null);
  const [state, setState] = useState<UploadState>({ status: "idle" });

  const isUploading = state.status === "uploading";

  function handleFileSelect(next: File | null) {
    setFile(next);
    // Hasil atau error sebelumnya tidak lagi relevan begitu file berganti.
    if (state.status !== "idle") setState({ status: "idle" });
  }

  async function handleEncrypt() {
    if (!file) return;

    setState({ status: "uploading", progress: 0 });
    try {
      const result = await encryptDocument(file, (percent) => {
        setState({ status: "uploading", progress: percent });
      });
      setState({ status: "success", result });
    } catch (error) {
      // File sengaja tidak direset supaya user bisa langsung coba lagi.
      setState({ status: "error", message: formatError(error) });
    }
  }

  return (
    <div className="container stack">
      <div>
        <h1 className="page-title">Kunci PDF</h1>
        <p className="page-subtitle">
          Unggah PDF biasa, lalu unduh versi terkuncinya. Password dibuat dan
          disimpan di server — kamu tidak perlu, dan tidak akan, menerimanya.
        </p>
      </div>

      <div className="card stack">
        <FilePicker
          selectedFile={file}
          onFileSelect={handleFileSelect}
          disabled={isUploading}
        />

        <div className="row">
          <button
            type="button"
            className="btn"
            onClick={handleEncrypt}
            disabled={!file || isUploading}
          >
            {isUploading ? "Memproses…" : "Kunci PDF"}
          </button>
          {state.status === "error" && file && (
            <span className="muted">Klik lagi untuk mencoba ulang.</span>
          )}
        </div>

        {state.status === "uploading" && (
          <div className="stack" style={{ gap: "var(--space-2)" }}>
            <div
              className="progress"
              role="progressbar"
              aria-valuenow={state.progress}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Progres unggah"
            >
              <div
                className="progress-bar"
                style={{ width: `${state.progress}%` }}
              />
            </div>
            <span className="muted">
              {state.progress < 100
                ? `Mengunggah… ${state.progress}%`
                : "Unggahan selesai. Server sedang mengunci file…"}
            </span>
          </div>
        )}

        {state.status === "error" && (
          <StatusMessage type="error" message={state.message} />
        )}

        {state.status === "success" && (
          <div className="stack">
            <StatusMessage
              type="success"
              message="File berhasil dikunci dan siap diunduh."
            />

            <div className="file-chip">
              <div>
                <div className="file-chip-name">{state.result.filename}</div>
                <div className="muted">PDF terkunci</div>
              </div>
              <button
                type="button"
                className="btn"
                onClick={() =>
                  downloadBlob(state.result.blob, state.result.filename)
                }
              >
                Unduh file terkunci
              </button>
            </div>

            <StatusMessage
              type="warning"
              message="Simpan file ini baik-baik. Isinya hanya bisa dibaca lewat halaman “Buka PDF” di aplikasi ini — tidak ada cara lain untuk membukanya."
            />

            {state.result.documentId && (
              <p className="muted mono">
                ID dokumen: {state.result.documentId}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
