"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  timetableService,
  type TimetableService,
} from "../../lib/timetable/service";
import { emptyDraft } from "../../lib/timetable/logic";
import type {
  AcademicContext,
  ConfirmedTimetable,
  PreparedTimetableImage,
  TimetableDraft,
  TimetableExtractionResult,
} from "../../lib/timetable/types";

export interface InitialTimetableData {
  draft?: TimetableDraft;
  extraction?: TimetableExtractionResult;
  confirmed?: ConfirmedTimetable;
}
function useTimetableState(
  academic: AcademicContext,
  service: TimetableService,
  initial?: InitialTimetableData,
) {
  const [draft, setDraft] = useState<TimetableDraft>(
    () => initial?.draft ?? emptyDraft(),
  );
  const [dirty, setDirty] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [prepared, setPrepared] = useState<PreparedTimetableImage | null>(null);
  const [extraction, setExtraction] =
    useState<TimetableExtractionResult | null>(initial?.extraction ?? null);
  const [confirmed, setConfirmed] = useState<ConfirmedTimetable | null>(
    initial?.confirmed ?? null,
  );
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  return {
    academic,
    service,
    draft,
    setDraft,
    dirty,
    setDirty,
    file,
    setFile,
    prepared,
    setPrepared,
    extraction,
    setExtraction,
    confirmed,
    setConfirmed,
  };
}
const Context = createContext<ReturnType<typeof useTimetableState> | null>(
  null,
);
export function TimetableProvider({
  children,
  academic,
  service = timetableService,
  initial,
}: {
  children: ReactNode;
  academic: AcademicContext;
  service?: TimetableService;
  initial?: InitialTimetableData;
}) {
  const state = useTimetableState(academic, service, initial);
  return <Context.Provider value={state}>{children}</Context.Provider>;
}
export function useTimetable() {
  const value = useContext(Context);
  if (!value) throw new Error("TimetableProvider is required");
  return value;
}
