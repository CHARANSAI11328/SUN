"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Coffee, Plus } from "lucide-react";
import {
  addDays,
  dateInZone,
  newEntry,
  validateEntries,
  weekdays,
  weekdayOf,
} from "../../lib/timetable/logic";
import type {
  TimetableDraft,
  TimetableEntry,
  TimetableException,
  ValidationIssue,
  Weekday,
} from "../../lib/timetable/types";
import { ClassEditor, SessionListEditor } from "./ClassEditor";
import {
  ConfirmDialog,
  Notice,
  PageHeading,
  Segmented,
  StatePanel,
  WeekdaySelector,
} from "./Primitives";
import { useObjectURL } from "./ImageWorkflow";
import { useTimetable } from "./TimetableProvider";

export function ExceptionEditor({
  entries,
  exceptions,
  onChange,
}: {
  entries: TimetableEntry[];
  exceptions: TimetableException[];
  onChange: (exceptions: TimetableException[]) => void;
}) {
  const [date, setDate] = useState("");
  const [kind, setKind] = useState<TimetableException["kind"]>("holiday");
  const [entryId, setEntryId] = useState("");
  const [note, setNote] = useState("");
  const [replacement, setReplacement] = useState<TimetableEntry | null>(null);
  const [error, setError] = useState("");
  const [remove, setRemove] = useState<string | null>(null);
  const candidates = entries.filter(
    (e) =>
      !date || e.weekday === (new Date(`${date}T12:00:00Z`).getUTCDay() || 7),
  );
  function add(replace?: TimetableEntry) {
    if (
      !date ||
      (kind !== "holiday" && !candidates.some((e) => e.id === entryId))
    ) {
      setError(
        "Choose a date and, for a class change, a session scheduled that weekday.",
      );
      return;
    }
    if (
      exceptions.some(
        (e) =>
          e.date === date &&
          (e.kind === "holiday" || kind === "holiday" || e.entryId === entryId),
      )
    ) {
      setError(
        "This date or class already has an exception. Remove it before adding another.",
      );
      return;
    }
    if (kind === "replacement" && !replace) {
      setReplacement({
        ...entries.find((e) => e.id === entryId)!,
        id: crypto.randomUUID(),
        status: "replacement",
      });
      return;
    }
    onChange([
      ...exceptions,
      {
        id: crypto.randomUUID(),
        date,
        kind,
        note,
        ...(kind !== "holiday" ? { entryId } : {}),
        ...(replace ? { replacement: replace } : {}),
      },
    ]);
    setReplacement(null);
    setError("");
    setNote("");
  }
  return (
    <section className="tt-panel tt-exceptions">
      <h2>When plans change</h2>
      <p className="tt-muted">
        Add date-specific holidays, cancellations and replacement classes.
      </p>
      <div className="tt-fields">
        <label>
          Date
          <input
            type="date"
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setEntryId("");
            }}
          />
        </label>
        <label>
          Change type
          <select
            value={kind}
            onChange={(e) =>
              setKind(e.target.value as TimetableException["kind"])
            }
          >
            <option value="holiday">College holiday</option>
            <option value="cancellation">Cancel a class</option>
            <option value="replacement">Replace a class</option>
          </select>
        </label>
        {kind !== "holiday" && (
          <label className="tt-span">
            Scheduled class
            <select
              value={entryId}
              onChange={(e) => setEntryId(e.target.value)}
            >
              <option value="">Choose a class</option>
              {candidates.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.subject.name} · {e.startTime}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="tt-span">
          Reason or note <span>(optional)</span>
          <input
            value={note}
            maxLength={250}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
      </div>
      <button
        type="button"
        className="tt-button tt-secondary"
        onClick={() => add()}
      >
        {kind === "replacement"
          ? "Configure replacement"
          : "Add change to draft"}
      </button>
      {error && <Notice error>{error}</Notice>}
      {exceptions.map((e) => (
        <div key={e.id} className="tt-exception-row">
          <div>
            <strong>
              {e.date} · {e.kind}
            </strong>
            <p>
              {e.note ||
                (e.replacement ? e.replacement.subject.name : "No note")}
            </p>
          </div>
          <button
            type="button"
            className="tt-text-button"
            onClick={() => setRemove(e.id)}
          >
            Remove
          </button>
        </div>
      ))}
      {replacement && (
        <ClassEditor
          fixedWeekday
          allowDuplicates={false}
          entry={replacement}
          subjects={entries.map((e) => e.subject)}
          onClose={() => setReplacement(null)}
          onSave={(value) => add({ ...value, weekday: replacement.weekday })}
        />
      )}
      {remove && (
        <ConfirmDialog
          title="Remove this change?"
          message="This removes the exception from your unsaved draft."
          onClose={() => setRemove(null)}
          onConfirm={() => {
            onChange(exceptions.filter((e) => e.id !== remove));
            setRemove(null);
          }}
        />
      )}
    </section>
  );
}
export function TimetableEditor({
  mode,
}: {
  mode: "manual" | "review" | "edit";
}) {
  const {
    draft,
    setDraft,
    dirty,
    setDirty,
    academic,
    extraction,
    file,
    service,
    setConfirmed,
  } = useTimetable();
  const router = useRouter();
  const [day, setDay] = useState<Weekday>(1);
  const [newClass, setNewClass] = useState<TimetableEntry | null>(null);
  const [pane, setPane] = useState<"schedule" | "image">("schedule");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(
    mode === "edit" && !draft.id && !dirty && !draft.entries.length,
  );
  const [serverIssues, setServerIssues] = useState<ValidationIssue[]>([]);
  const [showExceptions, setShowExceptions] = useState(false);
  const image = useObjectURL(file);
  useEffect(() => {
    if (mode !== "edit" || draft.id || dirty || draft.entries.length) return;
    let active = true;
    service
      .fetchWeeklySchedule(
        addDays(
          dateInZone(new Date(), academic.timezone),
          1 - weekdayOf(dateInZone(new Date(), academic.timezone)),
        ),
      )
      .then((result) => {
        if (!active) return;
        if (result.ok && result.data.version) setDraft(result.data.version);
        else
          setMessage(
            result.ok
              ? "No active timetable yet. You can begin a new draft below."
              : result.message,
          );
        setLoading(false);
      })
      .catch(() => {
        if (active) {
          setMessage(
            "The saved timetable could not be loaded. Your local edits remain available.",
          );
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [
    mode,
    draft.id,
    draft.entries.length,
    dirty,
    service,
    academic.timezone,
    setDraft,
  ]);
  function change(patch: Partial<TimetableDraft>) {
    setLoading(false);
    setDraft((d) => ({ ...d, ...patch }));
    setDirty(true);
    setServerIssues([]);
  }
  async function save(confirm: boolean) {
    setMessage("");
    setServerIssues([]);
    if (confirm) {
      const errors = validateEntries(draft.entries).filter(
        (i) => i.severity === "error",
      );
      if (
        !draft.name.trim() ||
        !draft.effectiveFrom ||
        !draft.entries.length ||
        errors.length
      ) {
        setServerIssues(errors);
        setMessage(
          "Add a timetable name, effective date and at least one valid session. Resolve the highlighted issues before confirming.",
        );
        if (errors[0]?.entryId)
          setDay(
            draft.entries.find((e) => e.id === errors[0].entryId)!.weekday,
          );
        return;
      }
    }
    setBusy(true);
    try {
      if (confirm) {
        const result = await service.confirmTimetable(draft);
        if (result.ok) {
          setConfirmed(result.data);
          setDraft(result.data.version);
          setDirty(false);
          router.push("/timetable/confirmation");
        } else {
          setMessage(result.message);
          setServerIssues(result.issues ?? []);
        }
      } else {
        const result = await service.saveDraft(draft);
        if (result.ok) {
          setDraft(result.data);
          setDirty(false);
          setMessage("Draft saved to your account.");
        } else {
          setMessage(result.message);
          setServerIssues(result.issues ?? []);
        }
      }
    } catch {
      setMessage(
        "We couldn't confirm a save. Your edits are still in this tab. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  const issues = [...(extraction?.issues ?? []), ...serverIssues];
  if (mode === "review" && !extraction)
    return (
      <>
        <PageHeading title="Let's make sure everything is right." />
        <StatePanel
          kind="pending"
          title="No extracted timetable to review yet"
          message="Extracted classes will appear here after the image service returns a result."
        >
          <Link className="tt-button" href="/timetable/upload">
            Choose a timetable image
          </Link>
          <Link className="tt-text-button" href="/timetable/manual">
            Enter manually instead
          </Link>
        </StatePanel>
      </>
    );
  return (
    <>
      <PageHeading
        title={
          mode === "review"
            ? "Let's make sure everything is right."
            : mode === "edit"
              ? "A little change to your week."
              : "Create your timetable, your way."
        }
        description={
          mode === "review"
            ? "Check every subject and time. You know your week best."
            : "Start with one day. Make room for classes, breaks and everything in between."
        }
        back={mode === "manual" ? "/timetable/setup" : "/timetable"}
      />
      <div className="tt-draft-banner">
        <span className="tt-tag">
          {dirty ? "Unsaved draft" : draft.id ? "Saved timetable" : "New draft"}
        </span>
        <p>
          Local edits stay in this tab while you navigate timetable pages.
          Refreshing or leaving this area may discard them.
        </p>
      </div>
      {loading && <Notice>Loading your saved timetable…</Notice>}
      <div className="tt-panel tt-draft-fields">
        <div className="tt-fields">
          <label>
            Timetable name
            <input
              value={draft.name}
              maxLength={120}
              placeholder="Name this timetable"
              onChange={(e) => change({ name: e.target.value })}
            />
          </label>
          <label>
            Effective from
            <input
              type="date"
              value={draft.effectiveFrom}
              onChange={(e) => change({ effectiveFrom: e.target.value })}
            />
          </label>
        </div>
      </div>
      {mode === "review" && (
        <div className="tt-review-toggle">
          <Segmented
            label="Review panel"
            value={pane}
            onChange={setPane}
            options={[
              { value: "schedule", label: "Timetable" },
              { value: "image", label: "Original image" },
            ]}
          />
        </div>
      )}
      <div
        className={mode === "review" ? `tt-review-layout tt-show-${pane}` : ""}
      >
        {mode === "review" && (
          <aside className="tt-panel tt-review-image">
            <h2>Your original timetable</h2>
            {image ? (
              <a href={image} target="_blank" rel="noreferrer">
                <img
                  src={image}
                  alt="Original uploaded timetable. Open to inspect at full size."
                />
              </a>
            ) : (
              <p>The original image is no longer in this tab.</p>
            )}
            <p className="tt-muted">Open the image to inspect small text.</p>
          </aside>
        )}
        <section className="tt-review-schedule">
          <WeekdaySelector value={day} onChange={setDay} />
          <div className="tt-add-actions">
            <button
              className="tt-button"
              type="button"
              onClick={() => setNewClass(newEntry(day))}
            >
              <Plus size={18} />
              Add class
            </button>
            <button
              className="tt-button tt-secondary"
              type="button"
              onClick={() => setNewClass(newEntry(day, "break"))}
            >
              <Coffee size={18} />
              Add break
            </button>
          </div>
          <SessionListEditor
            key={day}
            entries={draft.entries}
            day={day}
            onChange={(entries) => change({ entries })}
            externalIssues={issues}
          />
        </section>
      </div>
      <div className="tt-exception-toggle">
        <button
          type="button"
          className="tt-text-button"
          aria-expanded={showExceptions}
          onClick={() => setShowExceptions((v) => !v)}
        >
          Holidays, cancellations & replacements
        </button>
      </div>
      {showExceptions && (
        <ExceptionEditor
          entries={draft.entries}
          exceptions={draft.exceptions}
          onChange={(exceptions) => change({ exceptions })}
        />
      )}
      {message && (
        <Notice error={message !== "Draft saved to your account."}>
          {message}
        </Notice>
      )}
      {issues
        .filter((i) => !i.entryId)
        .map((i, n) => (
          <Notice error={i.severity === "error"} key={n}>
            {i.message}
          </Notice>
        ))}
      <div className="tt-save-bar">
        <p>
          {draft.entries.length} sessions ·{" "}
          {new Set(draft.entries.map((e) => e.weekday)).size} days
          <span>Not saved until confirmed by SunLetter.</span>
        </p>
        <div className="tt-actions">
          <button
            type="button"
            className="tt-button tt-secondary"
            disabled={busy || loading}
            onClick={() => void save(false)}
          >
            {busy ? "Please wait…" : "Save draft"}
          </button>
          <button
            type="button"
            className="tt-button"
            disabled={busy || loading}
            onClick={() => void save(true)}
          >
            Confirm My Timetable
          </button>
        </div>
      </div>
      {newClass && (
        <ClassEditor
          entry={newClass}
          subjects={draft.entries.map((e) => e.subject)}
          onClose={() => setNewClass(null)}
          onSave={(entry, days) => {
            const matching = draft.entries.find(
              (e) =>
                e.subject.name.trim().toLowerCase() ===
                entry.subject.name.trim().toLowerCase(),
            );
            const value = {
              ...entry,
              subject: {
                ...entry.subject,
                id: matching?.subject.id ?? entry.subject.id,
              },
            };
            change({
              entries: [
                ...draft.entries,
                value,
                ...days
                  .filter((d) => d !== entry.weekday)
                  .map((weekday) => ({
                    ...value,
                    id: crypto.randomUUID(),
                    weekday,
                  })),
              ],
            });
            setDay(entry.weekday);
            setNewClass(null);
          }}
        />
      )}
    </>
  );
}
