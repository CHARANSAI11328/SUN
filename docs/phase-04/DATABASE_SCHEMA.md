# SunLetter Phase 04-B — Database Schema & Storage

Migration file: `supabase/migrations/202612100002_phase04_timetable.sql` (applied to live Supabase project `xlocpuljdbfyozykivwe`).

## Tables

1. **`public.timetable_versions`**
   - `id` (uuid PK), `user_id` (uuid FK → `auth.users`), `academic_year`, `semester`, `title`, `status` (`draft | active | archived`), `effective_from` (date), `effective_until` (date), `source_type` (`manual | image`), `source_image_path`, `created_at`, `updated_at`.
   - Partial unique index enforces at most one `active` version per user (`status = 'active'`).
2. **`public.subjects`**
   - `id` (uuid PK), `user_id` (uuid FK → `auth.users`), `name`, `subject_code`, `faculty_name`, `color` (`lavender | sage | blush | sunshine`), `academic_year`, `semester`, `archived_at`, `created_at`, `updated_at`.
3. **`public.timetable_entries`**
   - `id` (uuid PK), `user_id` (uuid FK → `auth.users`), `timetable_version_id` (uuid FK → `timetable_versions` ON DELETE CASCADE), `subject_id` (uuid nullable FK → `subjects` ON DELETE SET NULL), `weekday` (1–7), `period_number`, `start_time` (time), `end_time` (time, `end_time > start_time`), `faculty_name`, `room`, `session_type` (`lecture | laboratory | tutorial | seminar | break | free | other`), `notes`, `verification_status`, `created_at`, `updated_at`.
4. **`public.timetable_extraction_jobs`**
   - `id` (uuid PK), `user_id` (uuid FK → `auth.users`), `timetable_version_id` (uuid nullable FK), `image_path`, `processing_status` (`uploaded | running | completed | failed | timed_out | cancelled`), `ocr_provider` (`tesseract.js`), `extracted_text`, `structured_result` (jsonb), `error_details`, `created_at`, `completed_at`.
5. **`public.timetable_exceptions`**
   - `id` (uuid PK), `user_id` (uuid FK → `auth.users`), `timetable_version_id` (uuid FK ON DELETE CASCADE), `exception_date` (date), `exception_type` (`holiday | cancellation | replacement`), `affected_entry_id` (uuid nullable FK → `timetable_entries` ON DELETE CASCADE), `replacement_details` (jsonb), `reason`, `created_at`, `updated_at`.

## Atomic Activation RPC

- `public.activate_timetable_version(p_version_id uuid, p_effective_from date DEFAULT NULL)`
  - Verifies ownership (`auth.uid()`), archives any existing `active` version for the user, and activates `p_version_id` transactionally in a single Postgres function.

## Private Storage Bucket

- Bucket ID: `timetables` (`public = false`, `file_size_limit = 10485760` bytes / 10 MiB, allowed MIME types: `image/jpeg`, `image/png`, `image/webp`).
- Object key convention: `${user.id}/${imageId}.${ext}`.
- Storage RLS policies restrict `SELECT`, `INSERT`, `UPDATE`, and `DELETE` to objects whose first folder segment equals `auth.uid()::text`.
