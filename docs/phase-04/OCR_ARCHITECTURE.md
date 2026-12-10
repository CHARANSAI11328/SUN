# SunLetter Phase 04-B — OCR Architecture

## Engine Choice

- **Library**: `tesseract.js` (zero-cost, open-source local OCR running in a browser Web Worker).
- **Privacy**: Timetable images never leave the user's device + private Supabase Storage bucket; no third-party paid vision API is called.
- **Lazy Loading**: `tesseract.js` is imported dynamically (`await import("tesseract.js")`) inside `src/lib/timetable/ocr.ts` only when `retrieveExtraction` executes, so unrelated routes pay zero bundle cost.

## Processing Pipeline (`src/lib/timetable/ocr.ts`)

1. **Image Decode & Contrast Preprocessing**: `preprocessBlobForOCR` decodes the prepared JPEG blob via `createImageBitmap`, converts to grayscale, and applies a 1.35x contrast stretch on an offscreen `<canvas>` to sharpen grid lines and small text.
2. **Worker Execution & Progress**: Creates a Tesseract worker (`createWorker("eng")`), emits real `OCRProcessingState` stages (`preparing`, `reading`, `identifying`, `organizing`, `review`) driven by worker progress callbacks (never artificial timers).
3. **Cancellation & Timeout**: Enforces a 60-second deadline (`OCR_TIMEOUT_MS = 60_000`) and honors `AbortSignal` by terminating the worker cleanly in a `finally` block.
4. **Server Job Sync**: Updates `/api/timetable/extractions/[jobId]` with `completed`, `failed`, or `timed_out` (and respects `cancelled` if cancelled concurrently).

## Structured Parser (`src/lib/timetable/parser.ts`)

- **Horizontal Column Mode**: Detects weekday headers (`Mon`..`Sun`) across `line.words` or separate top-band `bbox` lines, groups row tokens by y-band, and assigns classes to the nearest weekday column.
- **Vertical Row / Line Mode**: Falls back to line-by-line weekday + time-range (`HH:MM - HH:MM`, 12h/24h) + period extraction.
- **Session Classification**: Detects `laboratory`, `tutorial`, `seminar`, `break`, `free`, and `lecture`; extracts room tokens; assigns deterministic pastel subject colors.
- **Safety & Uncertainty**: Treats OCR text as untrusted data; preserves `confidence` (0–1); flags missing timings or low-confidence (`< 0.65`) entries as `ValidationIssue` warnings for mandatory user review before confirmation.

## Known Real-World OCR Limitations

- Heavily skewed, low-contrast, or handwritten timetable photos may yield partial cells or missing timings; users can correct every field in `/timetable/review` or switch to `/timetable/manual`.
