import { useState } from "react";
import FilePicker from "../components/FilePicker";
import PageViewer from "../components/PageViewer";
import SessionTimer from "../components/SessionTimer";
import StatusMessage from "../components/StatusMessage";
import { usePreviewSession } from "../hooks/usePreviewSession";
import { messageForCode } from "../utils/formatError";

export default function OpenPage() {
  const [file, setFile] = useState<File | null>(null);
  const { session, status, error, openFile, closeSession } = usePreviewSession();

  const isUploading = status === "uploading";
  const isViewing = status === "viewing" && session !== null;

  function handleExpire() {
    setFile(null);
    closeSession(messageForCode("SESSION_EXPIRED"));
  }

  function handleClose() {
    setFile(null);
    closeSession();
  }

  return (
    <div className="container stack">
      <div>
        <h1 className="page-title">Buka PDF</h1>
        <p className="page-subtitle">
          Unggah file yang dikunci lewat aplikasi ini. Isinya ditampilkan
          sebagai gambar per halaman dan tidak bisa diunduh dari sini.
        </p>
      </div>

      {isViewing ? (
        <div className="card stack">
          <div className="row" style={{ justifyContent: "space-between" }}>
            <div>
              <h2 style={{ marginBottom: 0 }}>{session.filename}</h2>
              <span className="muted">{session.pageCount} halaman</span>
            </div>
            <div className="row">
              <SessionTimer
                key={session.sessionId}
                expiresIn={session.expiresIn}
                onExpire={handleExpire}
              />
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleClose}
              >
                Tutup
              </button>
            </div>
          </div>

          <PageViewer
            key={session.sessionId}
            sessionId={session.sessionId}
            pageCount={session.pageCount}
            onSessionError={() =>
              closeSession(messageForCode("SESSION_EXPIRED"))
            }
          />
        </div>
      ) : (
        <div className="card stack">
          <FilePicker
            selectedFile={file}
            onFileSelect={setFile}
            disabled={isUploading}
          />

          <div className="row">
            <button
              type="button"
              className="btn"
              onClick={() => {
                if (file) void openFile(file);
              }}
              disabled={!file || isUploading}
            >
              {isUploading ? "Membuka…" : "Buka PDF"}
            </button>
            {isUploading && (
              <span className="muted">
                Server sedang menyiapkan halaman-halamannya…
              </span>
            )}
          </div>

          {error && <StatusMessage type="error" message={error} />}
        </div>
      )}
    </div>
  );
}
