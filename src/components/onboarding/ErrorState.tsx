import Image from "next/image";
import { Button } from "../Button";

export function ErrorState({
  title = "Something got in the way",
  message,
  onRetry,
  retryLabel = "Try Again",
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  return (
    <div className="ob-card" role="alert">
      <div style={{ textAlign: "center", padding: "12px 8px", display: "grid", gap: 10 }}>
        <Image
          src="/assets/worried-cloud.webp"
          width={150}
          height={150}
          alt="A worried pastel cloud illustration."
          style={{ margin: "0 auto" }}
        />
        <h2 style={{ margin: 0, fontFamily: "Georgia, serif", fontSize: 22 }}>
          {title}
        </h2>
        <p className="ob-hint" style={{ fontSize: 14 }}>
          {message}
        </p>
        {onRetry && (
          <div style={{ maxWidth: 260, width: "100%", margin: "6px auto 0" }}>
            <Button type="button" onClick={onRetry}>
              {retryLabel}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
