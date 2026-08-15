import { useRef, useState } from "react";
import type { ChangeEvent, DragEvent } from "react";
import { formatFileSize } from "../utils/download";

interface FilePickerProps {
  onFileSelect: (file: File | null) => void;
  accept?: string;
  disabled?: boolean;
  selectedFile: File | null;
}

/**
 * Validasi ekstensi di sini hanya filter awal supaya user tidak menunggu
 * upload sia-sia. Penentu akhir tetap backend.
 */
function isPdf(file: File): boolean {
  return (
    file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")
  );
}

export default function FilePicker({
  onFileSelect,
  accept = "application/pdf,.pdf",
  disabled = false,
  selectedFile,
}: FilePickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  function handleCandidate(file: File | null | undefined) {
    if (!file) return;

    if (!isPdf(file)) {
      setLocalError(
        "Hanya file PDF yang bisa diproses. Pilih file dengan ekstensi .pdf.",
      );
      onFileSelect(null);
      return;
    }

    setLocalError(null);
    onFileSelect(file);
  }

  function handleInputChange(event: ChangeEvent<HTMLInputElement>) {
    handleCandidate(event.target.files?.[0]);
    // Reset supaya memilih file yang sama dua kali tetap memicu onChange.
    event.target.value = "";
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    if (disabled) return;
    handleCandidate(event.dataTransfer.files?.[0]);
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    if (disabled) return;
    setIsDragging(true);
  }

  function handleClear() {
    setLocalError(null);
    onFileSelect(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <div className="stack" style={{ gap: "var(--space-2)" }}>
      <div
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={() => setIsDragging(false)}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          hidden
          onChange={handleInputChange}
        />
        <button
          type="button"
          className={`dropzone${isDragging ? " dragging" : ""}`}
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
        >
          <span className="dropzone-title">Pilih file PDF</span>
          <span>Klik di sini, atau seret file PDF ke area ini</span>
        </button>
      </div>

      {selectedFile && (
        <div className="file-chip">
          <div>
            <div className="file-chip-name">{selectedFile.name}</div>
            <div className="muted">{formatFileSize(selectedFile.size)}</div>
          </div>
          <button
            type="button"
            className="btn-link"
            onClick={handleClear}
            disabled={disabled}
          >
            Hapus
          </button>
        </div>
      )}

      {localError && (
        <p className="muted" style={{ color: "var(--color-error-text)" }}>
          {localError}
        </p>
      )}
    </div>
  );
}
