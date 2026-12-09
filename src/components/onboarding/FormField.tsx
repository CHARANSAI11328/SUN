import type { ReactNode } from "react";

export function FormField({
  label,
  htmlFor,
  hint,
  error,
  optional = false,
  fullWidth = false,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  error?: string;
  optional?: boolean;
  fullWidth?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={`ob-field ${fullWidth ? "ob-field--full" : ""}`}>
      <label className="ob-label" htmlFor={htmlFor}>
        <span>{label}</span>
        {optional && <span className="ob-label-tag">Optional</span>}
      </label>
      {children}
      {hint && !error && <p className="ob-hint">{hint}</p>}
      {error && (
        <p role="alert" className="ob-error-inline">
          {error}
        </p>
      )}
    </div>
  );
}
