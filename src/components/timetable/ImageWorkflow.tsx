"use client";
/* Browser-owned object URLs are intentionally rendered with native img elements. */
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Camera,
  ImagePlus,
  RotateCcw,
  RotateCw,
  Upload,
  X,
} from "lucide-react";
import { prepareImage, validateImage } from "../../lib/timetable/image";
import type {
  OCRProcessingState,
  PreparedTimetableImage,
} from "../../lib/timetable/types";
import { Illustration, Notice, PageHeading, StatePanel } from "./Primitives";
import { useTimetable } from "./TimetableProvider";

export function useObjectURL(blob: Blob | null) {
  const [value, setValue] = useState<{ blob: Blob; url: string } | null>(null);
  // Browser object URLs require allocation and cleanup tied to the resource lifecycle.
  useEffect(() => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setValue({ blob, url });
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  return value?.blob === blob ? value.url : "";
}
export function UploadProgress({ progress }: { progress?: number }) {
  return (
    <div className="tt-progress">
      <label>
        Uploading image{" "}
        {progress !== undefined
          ? `${Math.round(Math.max(0, Math.min(100, progress)))}%`
          : ""}
        <progress
          max={100}
          value={
            progress === undefined
              ? undefined
              : Math.max(0, Math.min(100, progress))
          }
        />
      </label>
    </div>
  );
}
export function TimetableImageUploader() {
  const { file, setFile, setPrepared, setExtraction } = useTimetable();
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const gallery = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const preview = useObjectURL(file);
  const router = useRouter();
  async function choose(candidate?: File) {
    if (!candidate) return;
    const problem = validateImage(candidate);
    if (problem) {
      setError(problem);
      return;
    }
    try {
      const bitmap = await createImageBitmap(candidate);
      const pixels = bitmap.width * bitmap.height;
      bitmap.close();
      if (pixels > 40_000_000)
        throw new Error("Choose an image below 40 megapixels.");
      setFile(candidate);
      setPrepared(null);
      setExtraction(null);
      setError("");
    } catch (e) {
      setError(
        e instanceof Error
          ? `Unreadable image. ${e.message}`
          : "This image could not be opened. Choose a different image.",
      );
    }
  }
  return (
    <>
      <PageHeading
        title="Your timetable, made simpler."
        description="One clear image is all you need to get started."
        back="/timetable/setup"
      />
      <div className="tt-upload-layout">
        <div
          className={`tt-upload-zone ${dragging ? "tt-dragging" : ""}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            void choose(e.dataTransfer.files[0]);
          }}
        >
          {preview ? (
            <img
              className="tt-image-preview"
              src={preview}
              alt="Selected timetable"
            />
          ) : (
            <>
              <Illustration />
              <h2>A clearer week starts here.</h2>
              <p>Drop your timetable image here, or choose a file below.</p>
            </>
          )}
          <input
            ref={gallery}
            className="tt-file-input"
            aria-label="Choose timetable image file"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              void choose(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <input
            ref={camera}
            className="tt-file-input"
            aria-label="Capture timetable photo"
            type="file"
            accept="image/*"
            capture="environment"
            onChange={(e) => {
              void choose(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <div className="tt-actions">
            <button
              type="button"
              className="tt-button"
              onClick={() => gallery.current?.click()}
            >
              <ImagePlus size={18} />
              {file ? "Replace image" : "Choose from gallery"}
            </button>
            <button
              type="button"
              className="tt-button tt-secondary"
              onClick={() => camera.current?.click()}
            >
              <Camera size={18} />
              Take a photo
            </button>
          </div>
          <button
            type="button"
            className="tt-text-button"
            onClick={() => gallery.current?.click()}
          >
            <Upload size={16} /> Browse files
          </button>
          <p className="tt-muted">JPG, PNG or WebP · Up to 10 MB</p>
        </div>
        <aside className="tt-panel tt-upload-tips">
          <span className="tt-tag">A little preparation helps</span>
          <h2>Let every detail shine.</h2>
          <ol>
            <li>Keep the whole timetable in the frame.</li>
            <li>Use even light and avoid shadows.</li>
            <li>Keep the camera straight and text in focus.</li>
          </ol>
          <p>You can rotate and crop your image next.</p>
          {file && (
            <div className="tt-file-info">
              <strong>{file.name}</strong>
              <span>
                {(file.size / 1024 / 1024).toFixed(2)} MB · Selected on this
                device
              </span>
              <button
                type="button"
                className="tt-text-button"
                onClick={() => {
                  setFile(null);
                  setPrepared(null);
                  setExtraction(null);
                }}
              >
                <X size={16} />
                Remove image
              </button>
            </div>
          )}
          <p className="tt-muted">
            Selecting a file does not upload it. Extraction starts only when you
            continue from image preparation.
          </p>
        </aside>
      </div>
      {error && <Notice error>{error}</Notice>}
      <div className="tt-footer-actions">
        <Link href="/timetable/manual" className="tt-text-button">
          Enter manually instead
        </Link>
        <button
          type="button"
          className="tt-button"
          disabled={!file}
          onClick={() => router.push("/timetable/prepare")}
        >
          Continue
        </button>
      </div>
    </>
  );
}
export function ImagePreparation() {
  const { file, setPrepared } = useTimetable();
  const router = useRouter();
  const [rotation, setRotation] =
    useState<PreparedTimetableImage["rotation"]>(0);
  const [trim, setTrim] = useState({ left: 0, right: 0, top: 0, bottom: 0 });
  const [zoom, setZoom] = useState(100);
  const [output, setOutput] = useState<PreparedTimetableImage | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const original = useObjectURL(file);
  const processed = useObjectURL(output?.blob ?? null);
  useEffect(() => {
    // Expose the pending state of the asynchronous canvas operation.
    if (!file) return;
    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBusy(true);
    setError("");
    prepareImage(file, rotation, {
      x: trim.left / 100,
      y: trim.top / 100,
      width: 1 - (trim.left + trim.right) / 100,
      height: 1 - (trim.top + trim.bottom) / 100,
    })
      .then((value) => {
        if (active) {
          setOutput(value);
          setBusy(false);
        }
      })
      .catch((e) => {
        if (active) {
          setOutput(null);
          setError(
            e instanceof Error ? e.message : "Image preparation failed.",
          );
          setBusy(false);
        }
      });
    return () => {
      active = false;
    };
  }, [file, rotation, trim]);
  if (!file)
    return (
      <>
        <PageHeading title="Make every detail readable." />
        <StatePanel
          title="Choose an image first"
          message="Your image stays in this tab while you prepare it."
        >
          <Link className="tt-button" href="/timetable/upload">
            Choose image
          </Link>
        </StatePanel>
      </>
    );
  return (
    <>
      <PageHeading
        title="Make every detail readable."
        description="Trim the edges, straighten the page, and keep every day and time visible."
        back="/timetable/upload"
      />
      <div className="tt-preparation">
        <section className="tt-panel">
          <div className="tt-row">
            <h2>Prepared image</h2>
            <span className="tt-tag">
              {busy
                ? "Preparing…"
                : output
                  ? `${output.width} × ${output.height}`
                  : "Not prepared"}
            </span>
          </div>
          <div className="tt-crop-preview" aria-busy={busy}>
            {processed && (
              <img
                src={processed}
                style={{ width: `${zoom}%`, maxWidth: "none" }}
                alt="Rotated and cropped timetable preview"
              />
            )}
          </div>
          <label className="tt-zoom">
          Preview zoom <span aria-hidden="true">{zoom}%</span>
            <input
            aria-label="Preview zoom"
              type="range"
              min={100}
              max={250}
              step={10}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
            />
          </label>
          <details>
            <summary>Compare with original</summary>
            {original && (
              <img
                className="tt-image-preview"
                src={original}
                alt="Original timetable before preparation"
              />
            )}
          </details>
        </section>
        <section className="tt-panel">
          <h2>Fine-tune your image</h2>
          <div className="tt-actions">
            <button
              className="tt-button tt-secondary"
              onClick={() =>
                setRotation(
                  (r) =>
                    ((r + 270) % 360) as PreparedTimetableImage["rotation"],
                )
              }
            >
              <RotateCcw size={17} />
              Left
            </button>
            <button
              className="tt-button tt-secondary"
              onClick={() =>
                setRotation(
                  (r) => ((r + 90) % 360) as PreparedTimetableImage["rotation"],
                )
              }
            >
              <RotateCw size={17} />
              Right
            </button>
          </div>
          <p className="tt-muted">Rotation: {rotation}°</p>
          <fieldset className="tt-crop-controls">
            <legend>Crop edges</legend>
            {(["top", "right", "bottom", "left"] as const).map((edge) => (
              <label key={edge}>
                {edge} <output>{trim[edge]}%</output>
                <input
                  aria-label={`Crop ${edge}`}
                  type="range"
                  min={0}
                  max={40}
                  value={trim[edge]}
                  onChange={(e) =>
                    setTrim((t) => ({ ...t, [edge]: Number(e.target.value) }))
                  }
                />
              </label>
            ))}
          </fieldset>
          <button
            type="button"
            className="tt-text-button"
            onClick={() => {
              setRotation(0);
              setTrim({ left: 0, right: 0, top: 0, bottom: 0 });
              setZoom(100);
            }}
          >
            Reset all adjustments
          </button>
          <Notice>
            Check that small text is readable and no periods are cut off. Crop
            controls apply to the rotated image. Zoom only changes the preview.
          </Notice>
        </section>
      </div>
      {error && <Notice error>{error}</Notice>}
      <div className="tt-footer-actions">
        <Link href="/timetable/upload" className="tt-text-button">
          Choose another image
        </Link>
        <button
          type="button"
          className="tt-button"
          disabled={busy || !output}
          onClick={() => {
            if (output) {
              setPrepared(output);
              router.push("/timetable/processing");
            }
          }}
        >
          Continue to extraction
        </button>
      </div>
    </>
  );
}
const stages = [
  { id: "preparing", label: "Preparing image" },
  { id: "reading", label: "Reading timetable text" },
  { id: "identifying", label: "Identifying days and periods" },
  { id: "organizing", label: "Organizing recognized classes" },
  { id: "review", label: "Preparing your review" },
];
export function OCRProgress({
  state,
  onCancel,
  onRetry,
}: {
  state: OCRProcessingState;
  onCancel: () => void;
  onRetry: () => void;
}) {
  const active = stages.findIndex((s) => s.id === state.stage);
  return (
    <section
      className="tt-processing tt-panel"
      aria-busy={state.status === "running"}
    >
      <Illustration />
      <h2>
        {state.status === "pending-integration"
          ? "Extraction is not connected yet"
          : state.status === "failed"
            ? "We couldn't read this image"
            : state.status === "timed-out"
              ? "This is taking longer than expected"
              : state.status === "cancelled"
                ? "Extraction cancelled"
                : "A little order is on its way."}
      </h2>
      <p role="status">
        {state.message ||
          "You will be able to review every class before saving."}
      </p>
      {state.status === "running" && (
        <progress
          aria-label="Timetable extraction"
          max={100}
          value={
            state.progress === undefined
              ? undefined
              : Math.max(0, Math.min(100, state.progress))
          }
        />
      )}
      <ol className="tt-stages">
        {stages.map((stage, i) => (
          <li
            key={stage.id}
            aria-current={
              state.status === "running" && i === active ? "step" : undefined
            }
          >
            <span>{i + 1}</span>
            {stage.label}
            {state.status === "running" && i === active && (
              <span className="tt-spinner" />
            )}
          </li>
        ))}
      </ol>
      <div className="tt-actions">
        {state.status === "running" ? (
          <button className="tt-button tt-secondary" onClick={onCancel}>
            Cancel extraction
          </button>
        ) : (
          <button className="tt-button tt-secondary" onClick={onRetry}>
            Try again
          </button>
        )}
        <Link className="tt-button" href="/timetable/manual">
          Enter manually
        </Link>
      </div>
    </section>
  );
}
export function ProcessingScreen() {
  const { prepared, service, setExtraction, setDraft, setDirty } =
    useTimetable();
  const router = useRouter();
  const [state, setState] = useState<OCRProcessingState>({ status: "idle" });
  const [upload, setUpload] = useState<{ active: boolean; progress?: number }>({
    active: false,
  });
  const controller = useRef<AbortController | null>(null);
  const job = useRef<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!prepared) return;
    const abort = new AbortController();
    controller.current = abort;
    job.current = null;
    const fail = (code: string, message: string) =>
      setState({
        status:
          code === "pending-integration"
            ? "pending-integration"
            : code === "timeout"
              ? "timed-out"
              : "failed",
        message,
      });
    const update = (next: OCRProcessingState) => {
      if (!abort.signal.aborted) {
        if (next.jobId) job.current = next.jobId;
        setState(next);
      }
    };
    async function run() {
      try {
        setState({ status: "running", stage: "preparing" });
        setUpload({ active: true });
        const uploaded = await service.uploadImage(
          prepared!,
          (progress) => {
            if (!abort.signal.aborted) setUpload({ active: true, progress });
          },
          abort.signal,
        );
        if (abort.signal.aborted) return;
        setUpload({ active: false });
        if (!uploaded.ok) {
          fail(uploaded.code, uploaded.message);
          return;
        }
        const started = await service.startExtraction(
          uploaded.data.imageId,
          update,
          abort.signal,
        );
        if (abort.signal.aborted) return;
        if (!started.ok) {
          fail(started.code, started.message);
          return;
        }
        job.current = started.data.jobId;
        const result = await service.retrieveExtraction(
          started.data.jobId,
          update,
          abort.signal,
        );
        if (abort.signal.aborted) return;
        if (!result.ok) {
          fail(result.code, result.message);
          return;
        }
        job.current = null;
        setExtraction(result.data);
        setDraft(result.data.draft);
        setDirty(true);
        router.replace("/timetable/review");
      } catch {
        if (!abort.signal.aborted) {
          setUpload({ active: false });
          fail(
            "unavailable",
            "The connection was interrupted. Retry or enter your timetable manually.",
          );
        }
      }
    }
    void run();
    return () => {
      abort.abort();
      if (job.current)
        void service.cancelExtraction(job.current).catch(() => {});
    };
  }, [prepared, service, attempt, router, setDraft, setExtraction, setDirty]);
  async function cancel() {
    controller.current?.abort();
    setUpload({ active: false });
    setState({
      status: "cancelled",
      message: "Stopped waiting for extraction.",
    });
    if (job.current) {
      try {
        const result = await service.cancelExtraction(job.current);
        if (!result.ok)
          setState({
            status: "failed",
            message: `Could not confirm cancellation: ${result.message}`,
          });
      } catch {
        setState({
          status: "failed",
          message:
            "Could not confirm server cancellation. The request may still be running.",
        });
      }
    }
  }
  return (
    <>
      <PageHeading
        title="We're organizing your timetable."
        description="A clearer week, one class at a time."
        back="/timetable/prepare"
      />
      {prepared ? (
        <>
          {upload.active && <UploadProgress progress={upload.progress} />}
          <OCRProgress
            state={state}
            onCancel={() => void cancel()}
            onRetry={() => setAttempt((a) => a + 1)}
          />
        </>
      ) : (
        <StatePanel
          title="Prepare an image first"
          message="Choose and check an image before starting extraction."
        >
          <Link className="tt-button" href="/timetable/upload">
            Choose image
          </Link>
        </StatePanel>
      )}
    </>
  );
}
