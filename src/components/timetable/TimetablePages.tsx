"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CalendarPlus, ImagePlus, PencilLine } from "lucide-react";
import { emptyDraft } from "../../lib/timetable/logic";
import type {
  Resource,
  TimetableSummary as Summary,
  TimetableVersion,
} from "../../lib/timetable/types";
import {
  ConfirmDialog,
  Illustration,
  Notice,
  PageHeading,
  StatePanel,
} from "./Primitives";
import { useTimetable } from "./TimetableProvider";

export function TimetableSetup() {
  const { academic } = useTimetable();
  return (
    <>
      <PageHeading
        title="Let's organize your college day."
        description="Upload your timetable once, and keep your classes beautifully organized throughout the week."
        back="/dashboard"
      />
      <div className="tt-setup">
        <div className="tt-setup-art">
          <Illustration />
          <p>
            A little planning.
            <br />
            <em>A lot more peace of mind.</em>
          </p>
        </div>
        <section
          className="tt-setup-choices"
          aria-label="Choose how to set up your timetable"
        >
          {academic.semester && (
            <span className="tt-tag">Semester {academic.semester}</span>
          )}
          <Link className="tt-choice tt-tone-lavender" href="/timetable/upload">
            <span className="tt-choice-icon">
              <ImagePlus size={24} />
            </span>
            <span>
              <strong>Upload timetable image</strong>
              <small>Start with a photo of your college timetable.</small>
            </span>
            <ArrowRight size={20} />
          </Link>
          <Link className="tt-choice tt-tone-sage" href="/timetable/manual">
            <span className="tt-choice-icon">
              <PencilLine size={24} />
            </span>
            <span>
              <strong>Enter timetable manually</strong>
              <small>Build your week, one class at a time.</small>
            </span>
            <ArrowRight size={20} />
          </Link>
          <Link className="tt-choice tt-choice-later" href="/dashboard">
            <span className="tt-choice-icon">
              <CalendarPlus size={24} />
            </span>
            <span>
              <strong>Set up later</strong>
              <small>Come back whenever you are ready.</small>
            </span>
            <ArrowRight size={20} />
          </Link>
          <p className="tt-muted">
            Your timetable can grow and change with you.
          </p>
        </section>
      </div>
    </>
  );
}
export function TimetableSummary({ summary }: { summary: Summary }) {
  return (
    <>
      <dl className="tt-summary">
        {[
          [summary.totalSubjects, "Subjects"],
          [summary.weeklyClasses, "Weekly classes"],
          [summary.workingDays, "Working days"],
          [summary.academicHours, "Academic hours"],
        ].map(([value, label]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <div className="tt-panel">
        <h2>Next scheduled class</h2>
        {summary.nextClass ? (
          <p>
            <strong>{summary.nextClass.subject.name}</strong>
            <br />
            {summary.nextClass.startTime}–{summary.nextClass.endTime}
            {summary.nextClass.room ? ` · ${summary.nextClass.room}` : ""}
          </p>
        ) : (
          <p>No upcoming classes.</p>
        )}
      </div>
    </>
  );
}
export function ConfirmationScreen() {
  const { confirmed } = useTimetable();
  if (!confirmed)
    return (
      <>
        <PageHeading title="Your timetable confirmation" />
        <StatePanel
          kind="pending"
          title="Your timetable isn't confirmed yet"
          message="This page celebrates a saved timetable only after SunLetter confirms the save."
        >
          <Link href="/timetable/manual" className="tt-button">
            Return to your draft
          </Link>
        </StatePanel>
      </>
    );
  return (
    <>
      <PageHeading
        title="Your week is beautifully organized!"
        description="A little clarity for every college day."
      />
      <section className="tt-confirmation">
        <Illustration kind="confirmed" />
        <span className="tt-tag">Saved to your account</span>
        <TimetableSummary summary={confirmed.summary} />
        <div className="tt-actions">
          <Link className="tt-button" href="/timetable">
            View My Timetable
          </Link>
          <Link className="tt-button tt-secondary" href="/timetable/edit">
            Edit Timetable
          </Link>
        </div>
      </section>
    </>
  );
}
export function TimetableVersionCard({
  version,
  onAction,
  onOpen,
}: {
  version: TimetableVersion;
  onAction: (
    action: "activate" | "archive" | "effective-date",
    date?: string,
  ) => void;
  onOpen: () => void;
}) {
  const [date, setDate] = useState(version.effectiveFrom);
  return (
    <article
      className={`tt-panel tt-version ${version.status === "active" ? "tt-active-version" : ""}`}
    >
      <div className="tt-row">
        <span className="tt-tag">
          {version.status === "active"
            ? "Current active timetable"
            : version.status === "draft"
              ? "Saved draft"
              : "Previous version"}
        </span>
        <span className="tt-muted">{version.entries.length} sessions</span>
      </div>
      <h2>{version.name || "Untitled timetable"}</h2>
      <p className="tt-muted">
        Updated {new Date(version.updatedAt).toLocaleDateString()} · Effective{" "}
        {version.effectiveFrom || "Not set"}
      </p>
      <label>
        Effective date
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
      </label>
      <div className="tt-actions">
        <button className="tt-button tt-secondary" onClick={onOpen}>
          Open timetable
        </button>
        <button
          className="tt-text-button"
          disabled={!date || date === version.effectiveFrom}
          onClick={() => onAction("effective-date", date)}
        >
          Change effective date
        </button>
        {version.status !== "active" && (
          <button
            className="tt-text-button"
            onClick={() => onAction("activate")}
          >
            Activate
          </button>
        )}
        {version.status !== "archived" && (
          <button
            className="tt-text-button"
            onClick={() => onAction("archive")}
          >
            Archive
          </button>
        )}
      </div>
    </article>
  );
}
export function ManagementScreen() {
  const { service, setDraft, setDirty, dirty, setConfirmed, setExtraction } =
    useTimetable();
  const router = useRouter();
  const [resource, setResource] = useState<Resource<TimetableVersion[]>>({
    status: "loading",
  });
  const [retry, setRetry] = useState(0);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [action, setAction] = useState<{
    version: TimetableVersion;
    kind: "activate" | "archive" | "effective-date";
    date?: string;
  } | null>(null);
  const [replaceDraft, setReplaceDraft] = useState<{
    version?: TimetableVersion;
    route: string;
  } | null>(null);
  useEffect(() => {
    let active = true;
    service
      .listVersions()
      .then((r) => {
        if (active)
          setResource(
            r.ok
              ? { status: "ready", data: r.data }
              : r.code === "pending-integration"
                ? { status: "pending-integration" }
                : { status: "error", message: r.message },
          );
      })
      .catch(() => {
        if (active)
          setResource({
            status: "error",
            message: "Saved timetables could not be loaded.",
          });
      });
    return () => {
      active = false;
    };
  }, [service, retry]);
  async function perform() {
    if (!action) return;
    setBusy(true);
    try {
      const r = await service.manageVersion(
        action.version.id,
        action.kind,
        action.date,
      );
      if (r.ok) {
        setAction(null);
        setRetry((n) => n + 1);
        setMessage("Timetable updated.");
      } else {
        setMessage(r.message);
        setAction(null);
      }
    } catch {
      setMessage("The change could not be confirmed. Please try again.");
      setAction(null);
    } finally {
      setBusy(false);
    }
  }
  function open(version: TimetableVersion | undefined, route: string) {
    if (dirty) {
      setReplaceDraft({ version, route });
      return;
    }
    replace(version, route);
  }
  function replace(version: TimetableVersion | undefined, route: string) {
    setDraft(version || emptyDraft());
    setDirty(false);
    setConfirmed(null);
    setExtraction(null);
    setReplaceDraft(null);
    router.push(route);
  }
  return (
    <>
      <PageHeading
        title="A fresh chapter, a familiar rhythm."
        description="Keep your current week close, and your previous timetables together."
      />
      <div className="tt-management-actions">
        <button
          className="tt-button"
          onClick={() => open(undefined, "/timetable/upload")}
        >
          <ImagePlus size={18} />
          Upload revised timetable
        </button>
        <button
          className="tt-button tt-secondary"
          onClick={() => open(undefined, "/timetable/manual")}
        >
          <CalendarPlus size={18} />
          New semester timetable
        </button>
      </div>
      {resource.status === "loading" ? (
        <StatePanel
          kind="loading"
          title="Finding your timetables…"
          message="Your saved versions will appear here."
        />
      ) : resource.status === "pending-integration" ? (
        <StatePanel
          kind="pending"
          title="A home for every semester."
          message="Saved drafts and previous timetables will appear here when the timetable connection is ready."
        />
      ) : resource.status === "error" ? (
        <StatePanel
          kind="error"
          title="Your timetables couldn't be loaded"
          message={resource.message}
        >
          <button className="tt-button" onClick={() => setRetry((n) => n + 1)}>
            Try again
          </button>
        </StatePanel>
      ) : resource.data.length ? (
        <div className="tt-version-list">
          {[...resource.data]
            .sort(
              (a, b) =>
                Number(b.status === "active") - Number(a.status === "active"),
            )
            .map((v) => (
              <TimetableVersionCard
                key={v.id}
                version={v}
                onOpen={() => open(v, "/timetable/edit")}
                onAction={(kind, date) => setAction({ version: v, kind, date })}
              />
            ))}
        </div>
      ) : (
        <StatePanel
          title="Your first timetable belongs here."
          message="Create a timetable to start collecting your college weeks."
        />
      )}
      {message && (
        <Notice error={message !== "Timetable updated."}>{message}</Notice>
      )}
      {action && (
        <ConfirmDialog
          title={`${action.kind === "activate" ? "Activate" : action.kind === "archive" ? "Archive" : "Change effective date for"} this timetable?`}
          message={`${action.version.name || "This timetable"}${action.date ? ` will take effect on ${action.date}` : action.kind === "activate" ? " will become your active timetable" : " will move to your previous versions"}. This change takes effect only when the service confirms it.`}
          onClose={() => setAction(null)}
          onConfirm={() => void perform()}
          busy={busy}
        />
      )}
      {replaceDraft && (
        <ConfirmDialog
          title="Replace your unsaved draft?"
          message="Your current local changes will be discarded. Saved timetables will not be deleted."
          onClose={() => setReplaceDraft(null)}
          onConfirm={() => replace(replaceDraft.version, replaceDraft.route)}
        />
      )}
    </>
  );
}
