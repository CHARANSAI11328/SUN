"use client";
import { useId, useState } from "react";
import { Copy, Plus, Scissors, Trash2 } from "lucide-react";
import {
  minutes,
  sessionLabels,
  timeString,
  validateEntries,
  weekdays,
} from "../../lib/timetable/logic";
import type {
  Subject,
  TimetableEntry,
  ValidationIssue,
  Weekday,
} from "../../lib/timetable/types";
import { ConfirmDialog, Dialog, Notice } from "./Primitives";

export function SubjectSelector({
  value,
  subjects,
  onChange,
}: {
  value: Subject;
  subjects: Subject[];
  onChange: (subject: Subject) => void;
}) {
  const id = useId();
  return (
    <>
      <label>
        Subject name
        <input
          list={id}
          value={value.name}
          maxLength={150}
          onChange={(e) => {
            const found = subjects.find((s) => s.name === e.target.value);
            onChange(
              found
                ? { ...found }
                : { ...value, id: crypto.randomUUID(), name: e.target.value },
            );
          }}
          placeholder="Enter or choose a subject"
          required
        />
      </label>
      <datalist id={id}>
        {subjects
          .filter(
            (s, i, a) => s.name && a.findIndex((x) => x.name === s.name) === i,
          )
          .map((s) => (
            <option key={s.id} value={s.name} />
          ))}
      </datalist>
      <label>
        Subject code <span>(optional)</span>
        <input
          value={value.code ?? ""}
          maxLength={40}
          onChange={(e) => onChange({ ...value, code: e.target.value })}
        />
      </label>
    </>
  );
}
export function PeriodTimePicker({
  entry,
  onChange,
}: {
  entry: TimetableEntry;
  onChange: (patch: Partial<TimetableEntry>) => void;
}) {
  return (
    <>
      <label>
        Period number
        <input
          type="number"
          min={1}
          step={1}
          value={entry.period ?? ""}
          onChange={(e) =>
            onChange({ period: e.target.value ? Number(e.target.value) : null })
          }
        />
      </label>
      <label>
        Start time
        <input
          type="time"
          required
          value={entry.startTime}
          onChange={(e) => onChange({ startTime: e.target.value })}
        />
      </label>
      <label>
        End time
        <input
          type="time"
          required
          value={entry.endTime}
          onChange={(e) => onChange({ endTime: e.target.value })}
        />
      </label>
    </>
  );
}
export function ClassEditor({
  entry,
  subjects,
  onSave,
  onClose,
  fixedWeekday = false,
  allowDuplicates = true,
}: {
  entry: TimetableEntry;
  subjects: Subject[];
  onSave: (entry: TimetableEntry, duplicates: Weekday[]) => void;
  onClose: () => void;
  fixedWeekday?: boolean;
  allowDuplicates?: boolean;
}) {
  const [value, setValue] = useState(entry);
  const [days, setDays] = useState<Weekday[]>([]);
  const [issues, setIssues] = useState<ValidationIssue[]>([]);
  const patch = (p: Partial<TimetableEntry>) =>
    setValue((v) => ({ ...v, ...p }));
  return (
    <Dialog
      title={entry.subject.name ? "Edit session" : "Add a class"}
      onClose={onClose}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const errors = validateEntries([value]).filter(
            (i) => i.severity === "error",
          );
          setIssues(errors);
          if (!errors.length) onSave({ ...value, confidence: undefined }, days);
        }}
      >
        <div className="tt-fields">
          <label>
            Weekday
            <select
              disabled={fixedWeekday}
              value={value.weekday}
              onChange={(e) =>
                patch({ weekday: Number(e.target.value) as Weekday })
              }
            >
              {weekdays.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Session type
            <select
              value={value.sessionType}
              onChange={(e) =>
                patch({
                  sessionType: e.target.value as TimetableEntry["sessionType"],
                })
              }
            >
              {Object.entries(sessionLabels).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <SubjectSelector
            value={value.subject}
            subjects={subjects}
            onChange={(subject) => patch({ subject })}
          />
          <PeriodTimePicker entry={value} onChange={patch} />
          <label>
            Faculty <span>(optional)</span>
            <input
              value={value.faculty}
              maxLength={120}
              onChange={(e) => patch({ faculty: e.target.value })}
            />
          </label>
          <label>
            Classroom <span>(optional)</span>
            <input
              value={value.room}
              maxLength={80}
              onChange={(e) => patch({ room: e.target.value })}
            />
          </label>
          <label>
            Subject color
            <select
              value={value.subject.color}
              onChange={(e) =>
                patch({
                  subject: {
                    ...value.subject,
                    color: e.target.value as Subject["color"],
                  },
                })
              }
            >
              <option value="lavender">Lavender</option>
              <option value="sage">Sage</option>
              <option value="blush">Blush</option>
              <option value="sunshine">Sunshine</option>
            </select>
          </label>
          <label className="tt-span">
            Notes <span>(optional)</span>
            <textarea
              value={value.notes ?? ""}
              maxLength={1000}
              onChange={(e) => patch({ notes: e.target.value })}
            />
          </label>
        </div>
        {allowDuplicates && (
          <fieldset className="tt-duplicate">
            <legend>
              <Copy size={16} /> Also add to selected days
            </legend>
            {weekdays
              .filter((d) => d.value !== value.weekday)
              .map((d) => (
                <label key={d.value}>
                  <input
                    type="checkbox"
                    checked={days.includes(d.value)}
                    onChange={(e) =>
                      setDays((prev) =>
                        e.target.checked
                          ? [...prev, d.value]
                          : prev.filter((x) => x !== d.value),
                      )
                    }
                  />
                  {d.short}
                </label>
              ))}
          </fieldset>
        )}
        {issues.map((i, n) => (
          <Notice key={n} error>
            {i.message}
          </Notice>
        ))}
        <div className="tt-actions">
          <button
            type="button"
            className="tt-button tt-secondary"
            onClick={onClose}
          >
            Cancel
          </button>
          <button className="tt-button">Apply to draft</button>
        </div>
      </form>
    </Dialog>
  );
}
export function ExtractedClassCard({
  entry,
  issues,
  onEdit,
  onRemove,
  onSplit,
}: {
  entry: TimetableEntry;
  issues: ValidationIssue[];
  onEdit: () => void;
  onRemove: () => void;
  onSplit: () => void;
}) {
  return (
    <article className={`tt-editor-card tt-tone-${entry.subject.color}`}>
      <div className="tt-row">
        <span className="tt-tag">
          {sessionLabels[entry.sessionType]}
          {entry.period ? ` · Period ${entry.period}` : ""}
        </span>
        <button
          type="button"
          className="tt-icon-button"
          aria-label={`Remove ${entry.subject.name || "session"}`}
          onClick={onRemove}
        >
          <Trash2 size={17} />
        </button>
      </div>
      <h3>{entry.subject.name || "Subject needs a name"}</h3>
      <p>
        {entry.startTime || "Start time missing"} –{" "}
        {entry.endTime || "End time missing"}
      </p>
      <p className="tt-muted">
        {[entry.faculty, entry.room].filter(Boolean).join(" · ") ||
          "Faculty and room are optional"}
      </p>
      {issues.map((i, n) => (
        <p className={`tt-issue ${i.severity}`} key={n}>
          {i.message}
        </p>
      ))}
      <div className="tt-actions">
        <button
          className="tt-button tt-secondary"
          type="button"
          onClick={onEdit}
        >
          Edit session
        </button>
        <button
          className="tt-text-button"
          type="button"
          onClick={onSplit}
          disabled={
            !Number.isFinite(
              minutes(entry.endTime) - minutes(entry.startTime),
            ) || minutes(entry.endTime) - minutes(entry.startTime) < 2
          }
        >
          <Scissors size={15} /> Split in half
        </button>
      </div>
    </article>
  );
}
export function SessionListEditor({
  entries,
  day,
  onChange,
  externalIssues = [],
}: {
  entries: TimetableEntry[];
  day: Weekday;
  onChange: (entries: TimetableEntry[]) => void;
  externalIssues?: ValidationIssue[];
}) {
  const [editing, setEditing] = useState<TimetableEntry | null>(null);
  const [removing, setRemoving] = useState<TimetableEntry | null>(null);
  const [mergeIds, setMergeIds] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const issues = [...validateEntries(entries), ...externalIssues];
  const displayed = entries
    .filter((e) => e.weekday === day)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
  const merge = () => {
    const selected = displayed
      .filter((e) => mergeIds.includes(e.id))
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
    if (
      selected.length < 2 ||
      selected.some(
        (e, i) =>
          e.subject.name !== selected[0].subject.name ||
          e.sessionType !== selected[0].sessionType ||
          e.faculty !== selected[0].faculty ||
          e.room !== selected[0].room ||
          (i > 0 && selected[i - 1].endTime !== e.startTime),
      )
    ) {
      setMessage(
        "Select adjacent sessions with the same subject, type, faculty and room to merge.",
      );
      return;
    }
    onChange([
      ...entries.filter((e) => !selected.some((s) => s.id === e.id)),
      {
        ...selected[0],
        endTime: selected[selected.length - 1].endTime,
        notes: selected
          .map((e) => e.notes)
          .filter(Boolean)
          .join("\n"),
      },
    ]);
    setMergeIds([]);
    setMessage("");
  };
  return (
    <>
      <div className="tt-row">
        <h2>{weekdays.find((d) => d.value === day)?.label}</h2>
        <span className="tt-muted">{displayed.length} sessions</span>
      </div>
      {!displayed.length && (
        <div className="tt-quiet-empty">
          <Plus size={24} />
          <h3>A little room to begin.</h3>
          <p>Add your first class for this day.</p>
        </div>
      )}
      <div className="tt-editor-list">
        {displayed.map((entry) => (
          <div key={entry.id}>
            <label className="tt-check">
              <input
                type="checkbox"
                checked={mergeIds.includes(entry.id)}
                onChange={(e) =>
                  setMergeIds((ids) =>
                    e.target.checked
                      ? [...ids, entry.id]
                      : ids.filter((id) => id !== entry.id),
                  )
                }
              />
              Select {entry.subject.name || "session"} for merge
            </label>
            <ExtractedClassCard
              entry={entry}
              issues={issues.filter((i) => i.entryId === entry.id)}
              onEdit={() => setEditing(entry)}
              onRemove={() => setRemoving(entry)}
              onSplit={() => {
                const mid = timeString(
                  Math.floor(
                    (minutes(entry.startTime) + minutes(entry.endTime)) / 2,
                  ),
                );
                onChange(
                  entries.flatMap((e) =>
                    e.id === entry.id
                      ? [
                          { ...e, endTime: mid },
                          {
                            ...e,
                            id: crypto.randomUUID(),
                            startTime: mid,
                            period: null,
                          },
                        ]
                      : [e],
                  ),
                );
              }}
            />
          </div>
        ))}
      </div>
      {displayed.length > 1 && (
        <button
          type="button"
          className="tt-text-button"
          disabled={mergeIds.length < 2}
          onClick={merge}
        >
          Merge selected sessions
        </button>
      )}
      {message && <Notice error>{message}</Notice>}
      {editing && (
        <ClassEditor
          entry={editing}
          subjects={entries.map((e) => e.subject)}
          onClose={() => setEditing(null)}
          onSave={(value, days) => {
            const sameSubject = entries.find(
              (e) =>
                e.id !== value.id &&
                e.subject.name.trim().toLowerCase() ===
                  value.subject.name.trim().toLowerCase(),
            );
            const subject = {
              ...value.subject,
              id: sameSubject?.subject.id ?? value.subject.id,
            };
            const updated = { ...value, subject };
            onChange([
              ...entries.map((e) =>
                e.id === value.id
                  ? updated
                  : e.subject.name.trim().toLowerCase() ===
                      subject.name.trim().toLowerCase()
                    ? { ...e, subject }
                    : e,
              ),
              ...days
                .filter((d) => d !== value.weekday)
                .map((weekday) => ({
                  ...updated,
                  id: crypto.randomUUID(),
                  weekday,
                })),
            ]);
            setEditing(null);
          }}
        />
      )}
      {removing && (
        <ConfirmDialog
          title="Remove this session?"
          message="This removes the session from your unsaved draft. Your saved timetable stays unchanged until you confirm it."
          onClose={() => setRemoving(null)}
          onConfirm={() => {
            onChange(entries.filter((e) => e.id !== removing.id));
            setRemoving(null);
          }}
        />
      )}
    </>
  );
}
