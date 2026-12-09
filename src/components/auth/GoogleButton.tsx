"use client";
import { useFormStatus } from "react-dom";
import { Button } from "../Button";
export function GoogleButton({ configured }: { configured: boolean }) {
  const { pending } = useFormStatus();
  return (
    <Button
      className="google-button"
      disabled={!configured || pending}
      aria-busy={pending}
    >
      {pending ? "Connecting to Google…" : "Continue with Google"}
    </Button>
  );
}
