"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  Check,
  ClipboardCheck,
  FilePlus2,
  MapPin,
  MoreHorizontal,
  Pencil,
  Play,
  Sun,
  UploadCloud,
  UserRound,
  Utensils,
} from "lucide-react";
import {
  addDays,
  dateInZone,
  minutes,
  scheduleForDate,
  sessionLabels,
  weekdayOf,
  weekdays,
} from "../../lib/timetable/logic";
import type {
  AcademicContext,
  Resource,
  ScheduleData,
  TimetableEntry,
  Weekday,
} from "../../lib/timetable/types";
import {
  ConfirmDialog,
  Dialog,
  Notice,
  PageHeading,
  Segmented,
  StatePanel,
  WeekdaySelector,
} from "./Primitives";
import { useTimetable } from "./TimetableProvider";

// Synchronize the external wall clock after hydration, then subscribe to actual time.
function useClock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}
function currentMinutes(now: Date, timezone?: string) {
  try {
    return minutes(
      new Intl.DateTimeFormat("en-GB", {
        timeZone: timezone,
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).format(now),
    );
  } catch {
    return now.getHours() * 60 + now.getMinutes();
  }
}
export function ClassTimeline({
  entries,
  date,
  now,
  timezone,
  onSelect,
}: {
  entries: TimetableEntry[];
  date: string;
  now: Date | null;
  timezone?: string;
  onSelect: (entry: TimetableEntry) => void;
}) {
  const isToday = now && date === dateInZone(now, timezone);
  const at = now ? currentMinutes(now, timezone) : -1;
  const sorted = [...entries].sort((a, b) =>
    a.startTime.localeCompare(b.startTime),
  );
  const upcoming = isToday
    ? sorted.find(
        (e) =>
          e.status !== "cancelled" &&
          e.sessionType !== "break" &&
          e.sessionType !== "free" &&
          minutes(e.startTime) > at,
      )?.id
    : null;
  return (
    <ol className="tt-timeline">
      {sorted.map((entry) => {
        const current =
          isToday &&
          entry.status !== "cancelled" &&
          minutes(entry.startTime) <= at &&
          at < minutes(entry.endTime);
        const elapsed = isToday && at >= minutes(entry.endTime);
        const status =
          entry.status === "cancelled"
            ? "Cancelled"
            : entry.status === "replacement"
              ? "Replacement"
              : current
                ? "Now"
                : upcoming === entry.id
                  ? "Up next"
                  : elapsed
                    ? "Elapsed"
                    : null;
        return (
          <li key={entry.id}>
            <div className="tt-time">
              <time>{entry.startTime}</time>
              <span>{entry.endTime}</span>
            </div>
            <button
              className={`tt-class-card tt-tone-${entry.subject.color} ${current ? "tt-current" : ""} ${elapsed ? "tt-elapsed" : ""} ${entry.status === "cancelled" ? "tt-cancelled" : ""} ${entry.sessionType === "break" || entry.sessionType === "free" ? "tt-rest" : ""}`}
              onClick={() => onSelect(entry)}
            >
              <div className="tt-row">
                <span className="tt-type">
                  {sessionLabels[entry.sessionType]}
                </span>
                {status && <span className="tt-tag">{status}</span>}
              </div>
              <h3>{entry.subject.name}</h3>
              {entry.subject.code && (
                <span className="tt-muted">{entry.subject.code}</span>
              )}
              <div className="tt-class-meta">
                {entry.faculty && (
                  <span>
                    <UserRound size={14} />
                    {entry.faculty}
                  </span>
                )}
                {entry.room && (
                  <span>
                    <MapPin size={14} />
                    {entry.room}
                  </span>
                )}
              </div>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
export function DailyTimetable({
  data,
  date,
  now,
  academic,
  onSelect,
}: {
  data: ScheduleData;
  date: string;
  now: Date | null;
  academic: AcademicContext;
  onSelect: (entry: TimetableEntry) => void;
}) {
  const holiday = data.exceptions.find(
    (e) => e.date === date && e.kind === "holiday",
  );
  const entries = scheduleForDate(data.entries, data.exceptions, date);
  if (holiday)
    return (
      <StatePanel
        title="A little pause in your week."
        message={
          holiday.note ||
          "College holiday. There are no scheduled classes on this date."
        }
      />
    );
  if (!entries.length)
    return (
      <StatePanel
        title="A little breathing space."
        message="No classes are scheduled for this day. Enjoy the time for yourself."
      />
    );
  const noNext =
    now &&
    date === dateInZone(now, academic.timezone) &&
    !entries.some(
      (e) =>
        e.status !== "cancelled" &&
        e.sessionType !== "break" &&
        e.sessionType !== "free" &&
        minutes(e.endTime) > currentMinutes(now, academic.timezone),
    );
  return (
    <>
      <ClassTimeline
        entries={entries}
        date={date}
        now={now}
        timezone={academic.timezone}
        onSelect={onSelect}
      />
      {noNext && (
        <Notice>
          No upcoming classes today. Make a little time for yourself.
        </Notice>
      )}
      <p className="tt-muted tt-attendance-note">
        Elapsed means the scheduled time has passed. It does not record
        attendance.
      </p>
    </>
  );
}
export function WeeklyTimetable({
  data,
  weekStart,
  onSelect,
}: {
  data: ScheduleData;
  weekStart: string;
  onSelect: (entry: TimetableEntry) => void;
}) {
  const [mode, setMode] = useState<"grid" | "list">("grid");
  const days = weekdays.map((d) => ({
    ...d,
    date: addDays(weekStart, d.value - 1),
    entries: scheduleForDate(
      data.entries,
      data.exceptions,
      addDays(weekStart, d.value - 1),
    ),
  }));
  const boundaries = [
    ...new Set(
      days.flatMap((d) => d.entries.flatMap((e) => [e.startTime, e.endTime])),
    ),
  ].sort();
  return (
    <>
      <div className="tt-row">
        <p className="tt-muted">Your whole week, at a glance.</p>
        <Segmented
          label="Weekly display"
          value={mode}
          onChange={setMode}
          options={[
            { value: "grid", label: "Grid" },
            { value: "list", label: "List" },
          ]}
        />
      </div>
      {mode === "list" ? (
        <div className="tt-week-list">
          {days.map((d) => (
            <section key={d.value}>
              <h2>{d.label}</h2>
              {d.entries.length ? (
                <ClassTimeline
                  entries={d.entries}
                  date={d.date}
                  now={null}
                  onSelect={onSelect}
                />
              ) : (
                <p className="tt-muted">
                  {data.exceptions.some(
                    (e) => e.date === d.date && e.kind === "holiday",
                  )
                    ? "College holiday"
                    : "No classes scheduled"}
                </p>
              )}
            </section>
          ))}
        </div>
      ) : (
        <div
          className="tt-week-scroll"
          tabIndex={0}
          role="region"
          aria-label="Weekly timetable. Scroll horizontally for more days, or choose List."
        >
          <div
            className="tt-week-grid"
            style={{
              gridTemplateRows: `auto ${boundaries
                .slice(0, -1)
                .map(
                  (t, i) =>
                    `minmax(${Math.max(64, Math.min(200, (minutes(boundaries[i + 1]) - minutes(t)) * 1.5))}px, auto)`,
                )
                .join(" ")}`,
            }}
          >
            <div
              className="tt-week-heading"
              style={{ gridColumn: 1, gridRow: 1 }}
            >
              Time
            </div>
            {days.map((d) => (
              <div
                className="tt-week-heading"
                key={d.value}
                style={{ gridColumn: d.value + 1, gridRow: 1 }}
              >
                {d.short}
                <small>{d.date.slice(5)}</small>
              </div>
            ))}
            {boundaries.slice(0, -1).map((time, i) => (
              <div
                key={time}
                className="tt-grid-time"
                style={{ gridColumn: 1, gridRow: i + 2 }}
              >
                {time}
              </div>
            ))}
            {days.map((d) =>
              d.entries.length ? (
                d.entries.map((e) => {
                  const startIdx = boundaries.indexOf(e.startTime);
                  const endIdx = boundaries.indexOf(e.endTime);
                  const rowStart = startIdx >= 0 ? startIdx + 2 : 2;
                  const rowEnd = endIdx > startIdx ? endIdx + 2 : rowStart + 1;
                  return (
                    <button
                      key={`${d.value}-${e.id}`}
                      className={`tt-week-cell tt-tone-${e.subject.color}`}
                      style={{
                        gridColumn: d.value + 1,
                        gridRow: `${rowStart} / ${rowEnd}`,
                      }}
                      onClick={() => onSelect(e)}
                    >
                      <strong>{e.subject.name}</strong>
                      <span>
                        {e.startTime}–{e.endTime}
                      </span>
                      <small>{sessionLabels[e.sessionType]}</small>
                      {e.room && <small>{e.room}</small>}
                      {e.status && e.status !== "scheduled" && (
                        <small>{e.status}</small>
                      )}
                    </button>
                  );
                })
              ) : (
                <div
                  key={d.value}
                  className="tt-grid-empty"
                  style={{
                    gridColumn: d.value + 1,
                    gridRow: `2 / ${Math.max(3, boundaries.length + 1)}`,
                  }}
                >
                  {data.exceptions.some(
                    (e) => e.date === d.date && e.kind === "holiday",
                  )
                    ? "Holiday"
                    : "A little space"}
                </div>
              ),
            )}
          </div>
        </div>
      )}
    </>
  );
}
export function ClassDetailsSheet({
  entry,
  related,
  onClose,
  onEdit,
  onDelete,
  onRelated,
  busy = false,
  error,
}: {
  entry: TimetableEntry;
  related: TimetableEntry[];
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => Promise<void>;
  onRelated: (entry: TimetableEntry) => void;
  busy?: boolean;
  error?: string;
}) {
  const [showRelated, setShowRelated] = useState(false);
  const [confirm, setConfirm] = useState(false);
  return (
    <Dialog title={entry.subject.name} onClose={onClose}>
      <span className={`tt-tag tt-tone-${entry.subject.color}`}>
        {sessionLabels[entry.sessionType]}
      </span>
      <dl className="tt-detail-list">
        <div>
          <dt>Subject code</dt>
          <dd>{entry.subject.code || "Not provided"}</dd>
        </div>
        <div>
          <dt>Faculty</dt>
          <dd>{entry.faculty || "Not provided"}</dd>
        </div>
        <div>
          <dt>Classroom</dt>
          <dd>{entry.room || "Not provided"}</dd>
        </div>
        <div>
          <dt>Weekday</dt>
          <dd>{weekdays.find((d) => d.value === entry.weekday)?.label}</dd>
        </div>
        <div>
          <dt>Scheduled time</dt>
          <dd>
            {entry.startTime}–{entry.endTime}
          </dd>
        </div>
        <div>
          <dt>Duration</dt>
          <dd>{minutes(entry.endTime) - minutes(entry.startTime)} minutes</dd>
        </div>
        {entry.notes && (
          <div>
            <dt>Notes</dt>
            <dd>{entry.notes}</dd>
          </div>
        )}
      </dl>
      <div className="tt-actions">
        <button className="tt-button" onClick={onEdit}>
          Edit class
        </button>
        <button
          className="tt-button tt-secondary"
          onClick={() => setConfirm(true)}
        >
          Delete class
        </button>
        <button
          className="tt-text-button"
          onClick={() => setShowRelated((v) => !v)}
        >
          View related classes
        </button>
      </div>
      {showRelated && (
        <section>
          <h3>Related classes</h3>
          {related.length ? (
            related.map((e) => (
              <button
                className="tt-related"
                key={e.id}
                onClick={() => onRelated(e)}
              >
                {weekdays.find((d) => d.value === e.weekday)?.label} ·{" "}
                {e.startTime} · {e.subject.name}
              </button>
            ))
          ) : (
            <p>No other classes for this subject.</p>
          )}
        </section>
      )}
      {error && <Notice error>{error}</Notice>}
      {confirm && (
        <ConfirmDialog
          title="Delete this class?"
          message="This will remove the saved class only after the timetable service confirms the deletion."
          onClose={() => setConfirm(false)}
          busy={busy}
          onConfirm={() => {
            void onDelete().finally(() => setConfirm(false));
          }}
        />
      )}
    </Dialog>
  );
}
export function TimetableScreen() {
  const router = useRouter();
  const { academic, service, setDraft, setDirty } = useTimetable();
  const now = useClock();
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [mode, setMode] = useState<"weekly" | "daily" | "subjects">("weekly");
  const [resultResource, setResource] = useState<Resource<ScheduleData>>({
    status: "loading",
  });
  const [retry, setRetry] = useState(0);
  const [selected, setSelected] = useState<TimetableEntry | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [loadedKey, setLoadedKey] = useState("");
  const date = selectedDate || (now ? dateInZone(now, academic.timezone) : "");
  const weekStart = date ? addDays(date, 1 - weekdayOf(date)) : "";
  const requestKey = `${mode}/${date}/${retry}`;
  const resource: Resource<ScheduleData> =
    loadedKey === requestKey ? resultResource : { status: "loading" };
  useEffect(() => {
    if (!date) return;
    let active = true;
    const request =
      mode === "daily"
        ? service.fetchDailySchedule(date)
        : service.fetchWeeklySchedule(weekStart);
    request
      .then((result) => {
        if (active) {
          setLoadedKey(requestKey);
          setResource(
            result.ok
              ? { status: "ready", data: result.data }
              : result.code === "pending-integration"
                ? { status: "pending-integration" }
                : { status: "error", message: result.message },
          );
        }
      })
      .catch(() => {
        if (active) {
          setLoadedKey(requestKey);
          setResource({
            status: "error",
            message:
              "The timetable connection is unavailable. Please try again.",
          });
        }
      });
    return () => {
      active = false;
    };
  }, [date, weekStart, mode, retry, service, requestKey]);
  async function select(entry: TimetableEntry) {
    setMessage("");
    setSelected(entry);
  }
  async function remove() {
    if (resource.status !== "ready" || !resource.data.version || !selected)
      return;
    setBusy(true);
    try {
      const result = await service.deleteClass(
        resource.data.version.id,
        selected.id,
      );
      if (result.ok) {
        setSelected(null);
        setRetry((n) => n + 1);
      } else setMessage(result.message);
    } catch {
      setMessage("Deletion could not be confirmed. Please retry.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <PageHeading
        title="My Timetable"
        description={
          academic.semester
            ? `Semester ${academic.semester}${academic.institution ? ` · ${academic.institution}` : ""}`
            : "A little structure for your college day."
        }
        back="/dashboard"
      >
        <div className="tt-head-actions">
          <Link
            className="tt-icon-button"
            aria-label="Edit timetable"
            href="/timetable/edit"
          >
            <Pencil size={19} />
          </Link>
          <Link
            className="tt-icon-button"
            aria-label="Manage timetable versions"
            href="/timetable/manage"
          >
            <MoreHorizontal size={19} />
          </Link>
        </div>
      </PageHeading>
      <div className="tt-date-bar">
        <CalendarDays size={19} />
        <label>
          Viewing date
          <input
            aria-label="Viewing date"
            type="date"
            value={date}
            onChange={(e) => {
              if (e.target.value) setSelectedDate(e.target.value);
            }}
          />
        </label>
        <button
          className="tt-text-button"
          onClick={() => setSelectedDate(null)}
        >
          Today
        </button>
      </div>
      <Segmented
        label="Timetable view"
        value={mode}
        onChange={setMode}
        options={[
          { value: "weekly", label: "Week" },
          { value: "daily", label: "Today" },
          { value: "subjects", label: "Subjects" },
        ]}
      />
      {date && (
        <WeekdaySelector
          value={weekdayOf(date)}
          today={
            now &&
            weekStart ===
              addDays(
                dateInZone(now, academic.timezone),
                1 - weekdayOf(dateInZone(now, academic.timezone)),
              )
              ? weekdayOf(dateInZone(now, academic.timezone))
              : undefined
          }
          onChange={(day: Weekday) =>
            setSelectedDate(addDays(weekStart, day - 1))
          }
        />
      )}
      {resource.status === "loading" ? (
        <StatePanel
          kind="loading"
          title="Gathering your week…"
          message="Your timetable will appear here."
        />
      ) : resource.status === "pending-integration" ? (
        <StatePanel
          kind="pending"
          title="Your week is waiting to take shape."
          message="Saved timetables are not available yet. You can prepare an image or start a timetable draft."
        >
          <Link href="/timetable/setup" className="tt-button">
            Set up my timetable
          </Link>
          <p className="tt-muted">Timetable connection pending</p>
        </StatePanel>
      ) : resource.status === "error" ? (
        <StatePanel
          kind="error"
          title="Let's try that again."
          message={resource.message}
        >
          <button className="tt-button" onClick={() => setRetry((n) => n + 1)}>
            Try again
          </button>
        </StatePanel>
      ) : !resource.data.version ? (
        <StatePanel
          title="A fresh start for your week."
          message="You haven't saved a timetable yet."
        >
          <Link className="tt-button" href="/timetable/setup">
            Add a timetable
          </Link>
        </StatePanel>
      ) : mode === "daily" ? (
        <DailyTimetable
          data={resource.data}
          date={date}
          now={now}
          academic={academic}
          onSelect={select}
        />
      ) : mode === "subjects" ? (
        <SubjectsOverview entries={resource.data.entries} onSelect={select} />
      ) : (
        <WeeklyTimetable
          data={resource.data}
          weekStart={weekStart}
          onSelect={select}
        />
      )}
      {resource.status === "ready" && resource.data.version ? (
        <TodayStripCard
          entries={resource.data.entries}
          exceptions={resource.data.exceptions}
          date={date}
          now={now}
          timezone={academic.timezone}
          onViewDayPlan={() => setMode("daily")}
          onSelect={select}
        />
      ) : null}
      <section className="tt-quick-grid" aria-label="Quick timetable actions">
        <Link href="/timetable/edit" className="tt-quick-tile">
          <ClipboardCheck size={20} strokeWidth={1.8} />
          <span>Update Today&apos;s Classes</span>
        </Link>
        <Link href="/tasks" className="tt-quick-tile">
          <FilePlus2 size={20} strokeWidth={1.8} />
          <span>Add Assignment</span>
        </Link>
        <Link href="/timetable/upload" className="tt-quick-tile">
          <UploadCloud size={20} strokeWidth={1.8} />
          <span>Upload Timetable</span>
        </Link>
        <Link href="/sun-ai" className="tt-quick-tile is-sun">
          <Sun size={20} strokeWidth={1.8} />
          <span>Ask SUN AI</span>
        </Link>
      </section>
      {message && <Notice error>{message}</Notice>}
      {selected && resource.status === "ready" && (
        <ClassDetailsSheet
          key={selected.id}
          entry={selected}
          related={resource.data.entries.filter(
            (e) => e.id !== selected.id && e.subject.id === selected.subject.id,
          )}
          onRelated={setSelected}
          onClose={() => setSelected(null)}
          onEdit={() => {
            if (resource.data.version) {
              setDraft(resource.data.version);
              setDirty(false);
              setSelected(null);
              router.push("/timetable/edit");
            }
          }}
          onDelete={remove}
          error={message}
          busy={busy}
        />
      )}
    </>
  );
}

function TodayStripCard({
  entries,
  exceptions,
  date,
  now,
  timezone,
  onViewDayPlan,
  onSelect,
}: {
  entries: TimetableEntry[];
  exceptions: ScheduleData["exceptions"];
  date: string;
  now: Date | null;
  timezone?: string;
  onViewDayPlan: () => void;
  onSelect: (entry: TimetableEntry) => void;
}) {
  const dayClasses = scheduleForDate(entries, exceptions, date);
  const currentMins = now ? currentMinutes(now, timezone || "UTC") : -1;
  const nextId =
    dayClasses.find(
      (c) =>
        c.status !== "cancelled" &&
        c.sessionType !== "break" &&
        c.sessionType !== "free" &&
        minutes(c.endTime) > currentMins,
    )?.id ?? null;

  return (
    <section className="tt-today-strip-card" aria-label="Today's classes strip">
      <div className="tt-today-strip-head">
        <div>
          <h3>Today&apos;s Classes</h3>
          <p>{date}</p>
        </div>
        <button
          type="button"
          className="tt-pill-link"
          onClick={onViewDayPlan}
        >
          View Day Plan →
        </button>
      </div>
      {dayClasses.length > 0 ? (
        <div className="tt-today-strip-row">
          {dayClasses.map((entry) => {
            const isBreak =
              entry.sessionType === "break" || entry.sessionType === "free";
            const isElapsed =
              currentMins >= 0 && minutes(entry.endTime) <= currentMins;
            const isNext = entry.id === nextId;
            return (
              <button
                key={entry.id}
                type="button"
                className={`tt-strip-pill tt-tone-${entry.subject.color}${isNext ? " is-next" : ""}${isBreak ? " is-break" : ""}`}
                onClick={() => onSelect(entry)}
              >
                {isBreak ? (
                  <Utensils size={14} aria-hidden="true" />
                ) : isElapsed ? (
                  <span className="tt-strip-badge is-done" aria-hidden="true">
                    <Check size={10} strokeWidth={3} />
                  </span>
                ) : isNext ? (
                  <span className="tt-strip-badge is-next" aria-hidden="true">
                    <Play size={9} fill="currentColor" />
                  </span>
                ) : null}
                <strong>{entry.subject.name}</strong>
                <span>{entry.startTime}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <p className="tt-muted">No classes scheduled for this date.</p>
      )}
    </section>
  );
}

function SubjectsOverview({
  entries,
  onSelect,
}: {
  entries: TimetableEntry[];
  onSelect: (entry: TimetableEntry) => void;
}) {
  const bySubject = new Map<
    string,
    { first: TimetableEntry; count: number }
  >();
  for (const e of entries) {
    if (e.sessionType === "break" || e.sessionType === "free") continue;
    const key = e.subject.id || e.subject.name.toLowerCase();
    const existing = bySubject.get(key);
    if (existing) existing.count += 1;
    else bySubject.set(key, { first: e, count: 1 });
  }
  const list = Array.from(bySubject.values());
  if (list.length === 0) {
    return (
      <StatePanel
        title="No subjects yet."
        message="Add classes to your timetable to see your subjects grouped here."
      />
    );
  }
  return (
    <section className="tt-subjects-grid" aria-label="Subjects overview">
      {list.map(({ first, count }) => (
        <button
          key={first.id}
          type="button"
          className={`tt-subject-card tt-tone-${first.subject.color}`}
          onClick={() => onSelect(first)}
        >
          <strong>{first.subject.name}</strong>
          <span>
            {count} {count === 1 ? "session" : "sessions"} / week
            {first.faculty ? ` · ${first.faculty}` : ""}
          </span>
        </button>
      ))}
    </section>
  );
}
