"use client";
import { useRef, useState } from "react";
import { Camera, LoaderCircle, Trash2 } from "lucide-react";
import { AVATAR_MAX_BYTES } from "../../lib/onboarding/validation";

export function ProfileImageUploader({
  preferredName,
  fullName,
  hasUploadedAvatar,
  oauthAvatarUrl,
  onAvatarChange,
}: {
  preferredName: string;
  fullName: string;
  hasUploadedAvatar: boolean;
  oauthAvatarUrl: string | null;
  onAvatarChange: (next: {
    hasUploaded: boolean;
    oauthAvatarUrl: string | null;
  }) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [cacheBust, setCacheBust] = useState<number>(0);

  const initials = (preferredName || fullName || "S")
    .trim()
    .charAt(0)
    .toUpperCase();

  const previewUrl = hasUploadedAvatar
    ? `/api/onboarding/avatar?v=${cacheBust}`
    : oauthAvatarUrl;

  const handleSelect = async (file: File | undefined) => {
    if (!file) return;
    setError("");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Please choose a JPEG, PNG, or WebP image.");
      return;
    }
    if (file.size <= 0 || file.size > AVATAR_MAX_BYTES) {
      setError("Image must be 5 MB or smaller.");
      return;
    }

    setBusy(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/onboarding/avatar", {
        method: "POST",
        body: form,
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        updatedAt?: number;
      };
      if (!res.ok || !data.ok) {
        setError(data.error ?? "Upload failed. Please try another photo.");
        return;
      }
      setCacheBust(data.updatedAt ?? Date.now());
      onAvatarChange({ hasUploaded: true, oauthAvatarUrl: null });
    } catch {
      setError("Could not upload your photo right now. Please try again.");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const handleRemove = async () => {
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/onboarding/avatar", { method: "DELETE" });
      if (!res.ok) {
        setError("Could not remove profile photo.");
        return;
      }
      setCacheBust(Date.now());
      onAvatarChange({ hasUploaded: false, oauthAvatarUrl: null });
    } catch {
      setError("Could not remove profile photo right now.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ob-card">
      <div className="ob-label">
        <span>Profile photograph</span>
        <span className="ob-label-tag">Optional</span>
      </div>
      <div className="ob-avatar-box">
        <div className="ob-avatar-preview" aria-label="Profile photo preview">
          {previewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={previewUrl} alt="Your profile photograph" />
          ) : (
            <span>{initials}</span>
          )}
        </div>
        <div style={{ display: "grid", gap: 8, flex: 1, minWidth: 200 }}>
          <div className="ob-avatar-actions">
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              onChange={(e) => handleSelect(e.target.files?.[0])}
            />
            <button
              type="button"
              className="ob-icon-btn"
              disabled={busy}
              onClick={() => inputRef.current?.click()}
            >
              {busy ? (
                <LoaderCircle className="spinner" size={16} />
              ) : (
                <Camera size={16} />
              )}
              {previewUrl ? "Replace Photo" : "Upload Photo"}
            </button>
            {previewUrl && (
              <button
                type="button"
                className="ob-icon-btn"
                disabled={busy}
                onClick={handleRemove}
              >
                <Trash2 size={16} />
                Remove
              </button>
            )}
          </div>
          <p className="ob-hint">
            Stored privately in your SunLetter account. JPEG, PNG, or WebP up to 5 MB.
          </p>
        </div>
      </div>
      {error && (
        <p role="alert" className="ob-error-inline">
          {error}
        </p>
      )}
    </div>
  );
}
