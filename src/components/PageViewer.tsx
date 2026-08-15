import { useRef, useState } from "react";
import { getPageUrl } from "../api/documents.api";

interface PageViewerProps {
  sessionId: string;
  pageCount: number;
  /** Dipanggil sekali saat gambar halaman gagal dimuat (session mati/expired). */
  onSessionError: () => void;
}

/**
 * Komponen ini mengasumsikan dirinya di-mount ulang tiap session baru
 * (`key={sessionId}` di pemanggil), sehingga state per halaman tidak perlu
 * direset manual.
 */

type PageStatus = "loaded" | "error";

export default function PageViewer({
  sessionId,
  pageCount,
  onSessionError,
}: PageViewerProps) {
  const [pageStatus, setPageStatus] = useState<Record<number, PageStatus>>({});
  const hasReportedRef = useRef(false);

  function handleLoad(pageNo: number) {
    setPageStatus((prev) => ({ ...prev, [pageNo]: "loaded" }));
  }

  function handleError(pageNo: number) {
    setPageStatus((prev) => ({ ...prev, [pageNo]: "error" }));
    // Saat session berakhir, semua gambar gagal berbarengan — cukup lapor sekali.
    if (hasReportedRef.current) return;
    hasReportedRef.current = true;
    onSessionError();
  }

  const pages = Array.from({ length: pageCount }, (_, index) => index + 1);

  return (
    <div className="page-list">
      {pages.map((pageNo) => {
        const status = pageStatus[pageNo];

        return (
          <div className="page-item" key={pageNo}>
            {status === "error" ? (
              <div className="page-failed">Halaman {pageNo} gagal dimuat.</div>
            ) : (
              <div
                className={`page-frame${status === "loaded" ? "" : " is-loading"}`}
              >
                <img
                  className="page-image"
                  src={getPageUrl(sessionId, pageNo)}
                  alt={`Halaman ${pageNo}`}
                  loading="lazy"
                  draggable={false}
                  onLoad={() => handleLoad(pageNo)}
                  onError={() => handleError(pageNo)}
                />
              </div>
            )}
            <div className="page-number">
              Halaman {pageNo} dari {pageCount}
            </div>
          </div>
        );
      })}
    </div>
  );
}
