export type StatusType = "success" | "error" | "info" | "warning";

interface StatusMessageProps {
  type: StatusType;
  message: string;
}

export default function StatusMessage({ type, message }: StatusMessageProps) {
  return (
    <div
      className={`status status-${type}`}
      role={type === "error" ? "alert" : "status"}
    >
      {message}
    </div>
  );
}
