# SunLetter Phase 04-B — Security Verification

## Implemented Controls

- **Authentication**: Every `/api/timetable/**` endpoint checks `authClient(false).auth.getUser()` and requires `user.email_confirmed_at`. `src/proxy.ts` includes `"/api/timetable/:path*"` and `"/timetable/:path*"` in its matcher.
- **Row Level Security (RLS)**: Enabled (`relrowsecurity = true`) on `timetable_versions`, `subjects`, `timetable_entries`, `timetable_extraction_jobs`, and `timetable_exceptions`. Each table has `Select own rows`, `Insert own rows`, `Update own rows`, and `Delete own rows` policies keyed to `auth.uid() = user_id`.
- **Private Storage**: `timetables` bucket has `public = false` and `file_size_limit = 10485760` (10 MiB). Storage RLS restricts all operations to `${auth.uid()}/...`.
- **Input & File Validation**: `POST /api/timetable/images` validates file size (`1..10 MiB`) and inspects binary magic bytes (`detectTimetableImageExt`) for JPEG, PNG, and WEBP.
- **No Service-Role Exposure**: `NEXT_PUBLIC_*` contains only the Supabase URL and publishable key.
- **No-Store Caching**: All API responses include `Cache-Control: private, no-store, max-age=0`.

## Live Database Verification Results

- `npx supabase db advisors` (on `xlocpuljdbfyozykivwe`): `No issues found`.
- `pg_class.relrowsecurity`: `true` on all 5 Phase 04 tables.
- `pg_policies`: 4 per-operation policies (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) verified on all 5 tables.
- `storage.buckets`: `timetables` verified with `public = false`, `file_size_limit = 10485760`.
