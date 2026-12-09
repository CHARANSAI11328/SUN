"use client";
import { ArrowLeft, ArrowRight, Check, LoaderCircle } from "lucide-react";
import { Button } from "../Button";

export function StepNavigation({
  onBack,
  backLabel = "Back",
  showBack = true,
  continueLabel = "Continue",
  pending = false,
  disabled = false,
  isFinalAction = false,
  savedHint,
}: {
  onBack?: () => void;
  backLabel?: string;
  showBack?: boolean;
  continueLabel?: string;
  pending?: boolean;
  disabled?: boolean;
  isFinalAction?: boolean;
  savedHint?: string;
}) {
  return (
    <div style={{ display: "grid", gap: 8 }}>
      {savedHint && <p className="ob-hint">{savedHint}</p>}
      <div className="ob-nav-footer">
        {showBack && onBack && (
          <button
            type="button"
            className="ob-btn-secondary"
            onClick={onBack}
            disabled={pending}
          >
            <ArrowLeft size={18} aria-hidden="true" />
            {backLabel}
          </button>
        )}
        <Button type="submit" disabled={pending || disabled}>
          {pending ? (
            <>
              <LoaderCircle className="spinner" size={18} aria-hidden="true" />
              Saving…
            </>
          ) : (
            <>
              {continueLabel}
              {isFinalAction ? (
                <Check size={20} aria-hidden="true" />
              ) : (
                <ArrowRight size={20} aria-hidden="true" />
              )}
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
