# Phase 04-A screen inventory

Every production route below is inside the authenticated timetable layout. No main dashboard implementation is included.

| Screen | Route / component | Frontend behavior |
| --- | --- | --- |
| Setup | `/timetable/setup` · TimetableSetup | Original illustration, authenticated semester, upload/manual/later choices |
| Image upload | `/timetable/upload` · TimetableImageUploader | Camera request, gallery/browser, drag/drop, type/size/decode errors, preview/replace/remove |
| Image preparation | `/timetable/prepare` · ImagePreparation | Local canvas rotation/crop, readable scrollable zoom preview, original comparison, reset, processed blob |
| OCR processing | `/timetable/processing` · OCRProgress | External stages/progress, cancellation, retry, timeout/failure, manual fallback; production adapter remains pending |
| Extracted review | `/timetable/review` · TimetableEditor(review) | Mobile image/schedule segments, desktop split view, class editing, confidence/missing warnings, merge/split, add/remove |
| Manual creation | `/timetable/manual` · TimetableEditor(manual) | Weekdays, subject datalist, periods/times/type/faculty/room/notes/color, duplication, draft and confirm callbacks |
| Confirmation | `/timetable/confirmation` · ConfirmationScreen | Only real confirmed state displays original celebration illustration and summary; direct access is pending |
| Daily timetable | `/timetable` · DailyTimetable | Date/day selection, chronological cards, current/upcoming/elapsed, break/free/cancelled/replacement treatments |
| Weekly timetable | `/timetable` weekly segment · WeeklyTimetable | Dynamic time boundaries, multi-row lab cells, confined horizontal scroll, accessible list alternative |
| Class details | Modal sheet · ClassDetailsSheet | All supplied fields, duration/notes, related sessions, edit navigation and confirmed deletion callback |
| Editing | `/timetable/edit` · TimetableEditor(edit) | Load complete version, edit local draft, change colors, laboratory/break types, date-specific exceptions |
| Versions | `/timetable/manage` · ManagementScreen | Active/saved-draft/archived cards, effective date, revised upload/new semester, activation/archive confirmations |

## State inventory

- No timetable: genuine `version:null` from the adapter, with setup link.
- No classes / holiday / no upcoming class: derived from supplied schedules and date exceptions.
- Upload invalid/empty/oversized/unreadable: actionable validation notice retaining the previous valid selection.
- Upload connection failure: service error in processing; file/prepared image remain in the provider.
- OCR failure/timeout/cancelled: supplied state, retry/manual entry.
- Missing periods and low confidence: per-class warnings; invalid times/name/overlaps: local errors.
- Database unavailable: fetch/save/version errors, without claiming success or discarding edits.
- Loading: route boundary, schedule fetch, version fetch, real upload and extraction state.
- Integration pending: explicit pending responses; no fictional class list or fake progress.
- Confirmation without persistence: guarded pending panel.

## Navigation and scope

The shell links only to existing home and timetable surfaces. Set up later returns to the existing dashboard. Weekly view and class details are state-driven, not separate routes. Draft state lives in the persistent timetable layout. Camera capture requests the environment camera where supported; desktop browsers may open a file picker.

Desktop uses a modest sidebar and content workspace; mobile uses the reference's segmented timetable controls and a compact bottom navigation. No new palette tokens or replacement illustrations were introduced.
