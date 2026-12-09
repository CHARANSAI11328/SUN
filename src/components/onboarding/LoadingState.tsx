import Image from "next/image";

export function LoadingState({
  title = "Saving your SunLetter setup…",
  subtitle = "This will only take a moment.",
}: {
  title?: string;
  subtitle?: string;
}) {
  return (
    <div className="ob-card" role="status" aria-live="polite">
      <div style={{ textAlign: "center", padding: "16px 8px" }}>
        <Image
          src="/assets/study-progress-ring.webp"
          width={140}
          height={140}
          alt=""
          style={{ margin: "0 auto 12px", borderRadius: 16 }}
        />
        <p style={{ margin: "0 0 4px", fontWeight: 700, fontSize: 16 }}>
          {title}
        </p>
        <p className="ob-hint">{subtitle}</p>
      </div>
    </div>
  );
}
