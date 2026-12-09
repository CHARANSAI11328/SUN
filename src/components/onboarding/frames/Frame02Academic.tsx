"use client";
import { useState, type FormEvent } from "react";
import { GraduationCap } from "lucide-react";
import type { AcademicInfoData } from "../../../lib/onboarding/types";
import { validateStep2 } from "../../../lib/onboarding/validation";
import { FormField } from "../FormField";
import { StepNavigation } from "../StepNavigation";
import { ValidationMessage } from "../ValidationMessage";

const COMMON_DEGREES = [
  "B.Tech",
  "B.E",
  "B.Sc",
  "B.Com",
  "B.A",
  "BBA",
  "BCA",
  "M.Tech",
  "M.Sc",
  "MBA",
  "Diploma",
];

const COMMON_YEARS = [
  "1st Year",
  "2nd Year",
  "3rd Year",
  "4th Year",
  "5th Year",
];

const COMMON_SEMESTERS = [
  "Semester 1",
  "Semester 2",
  "Semester 3",
  "Semester 4",
  "Semester 5",
  "Semester 6",
  "Semester 7",
  "Semester 8",
];

export function Frame02Academic({
  value,
  onChange,
  onSave,
  onBack,
  pending,
  serverError,
  fieldErrors,
  savedHint,
}: {
  value: AcademicInfoData;
  onChange: (next: AcademicInfoData) => void;
  onSave: (data: AcademicInfoData) => Promise<void>;
  onBack: () => void;
  pending: boolean;
  serverError?: string;
  fieldErrors?: Record<string, string>;
  savedHint?: string;
}) {
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});
  const [localBanner, setLocalBanner] = useState("");
  const errors = { ...localErrors, ...fieldErrors };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const check = validateStep2(value);
    if (!check.ok || !check.data) {
      setLocalErrors(check.fieldErrors ?? {});
      setLocalBanner(check.error ?? "Please review your academic information.");
      return;
    }
    setLocalErrors({});
    setLocalBanner("");
    await onSave(check.data);
  };

  return (
    <form onSubmit={handleSubmit} className="ob-section" noValidate>
      <div className="ob-card">
        <p className="ob-card-title">
          <GraduationCap size={18} aria-hidden="true" />
          Institution & Program
        </p>

        <FormField
          label="College or institution name"
          htmlFor="institutionName"
          hint="Enter your exact college, university, or institute name."
          error={errors.institutionName}
          fullWidth
        >
          <input
            id="institutionName"
            name="institutionName"
            className="ob-input"
            value={value.institutionName}
            onChange={(e) =>
              onChange({ ...value, institutionName: e.target.value })
            }
            maxLength={160}
            required
            placeholder="Enter your college or institution name"
            aria-invalid={!!errors.institutionName || undefined}
          />
        </FormField>

        <FormField
          label="Degree or course"
          htmlFor="degree"
          hint="Tap a quick option below or type any custom degree or program."
          error={errors.degree}
          fullWidth
        >
          <input
            id="degree"
            name="degree"
            className="ob-input"
            value={value.degree}
            onChange={(e) => onChange({ ...value, degree: e.target.value })}
            maxLength={100}
            required
            placeholder="Enter your degree or course"
            aria-invalid={!!errors.degree || undefined}
          />
          <div className="ob-chip-row" style={{ marginTop: 4 }}>
            {COMMON_DEGREES.map((deg) => (
              <button
                key={deg}
                type="button"
                className="ob-chip"
                style={{ minHeight: 38, fontSize: 12, padding: "6px 12px" }}
                aria-pressed={value.degree.trim() === deg}
                onClick={() => onChange({ ...value, degree: deg })}
              >
                {deg}
              </button>
            ))}
          </div>
        </FormField>

        <FormField
          label="Department or specialization"
          htmlFor="department"
          hint="For example, Computer Science, Commerce, Biotechnology, or General."
          error={errors.department}
          fullWidth
        >
          <input
            id="department"
            name="department"
            className="ob-input"
            value={value.department}
            onChange={(e) => onChange({ ...value, department: e.target.value })}
            maxLength={120}
            required
            placeholder="Enter your department or specialization"
            aria-invalid={!!errors.department || undefined}
          />
        </FormField>
      </div>

      <div className="ob-card">
        <div className="ob-field-grid">
          <FormField
            label="Academic year"
            htmlFor="academicYear"
            hint="Pick or enter your current academic year."
            error={errors.academicYear}
          >
            <input
              id="academicYear"
              name="academicYear"
              list="academic-year-options"
              className="ob-input"
              value={value.academicYear}
              onChange={(e) =>
                onChange({ ...value, academicYear: e.target.value })
              }
              maxLength={40}
              required
              placeholder="Select or type year"
              aria-invalid={!!errors.academicYear || undefined}
            />
            <datalist id="academic-year-options">
              {COMMON_YEARS.map((y) => (
                <option key={y} value={y} />
              ))}
            </datalist>
            <div className="ob-chip-row" style={{ marginTop: 4 }}>
              {COMMON_YEARS.slice(0, 4).map((y) => (
                <button
                  key={y}
                  type="button"
                  className="ob-chip"
                  style={{ minHeight: 36, fontSize: 12, padding: "4px 10px" }}
                  aria-pressed={value.academicYear.trim() === y}
                  onClick={() => onChange({ ...value, academicYear: y })}
                >
                  {y}
                </button>
              ))}
            </div>
          </FormField>

          <FormField
            label="Current semester"
            htmlFor="semester"
            hint="Pick or type your semester, trimester, or term."
            error={errors.semester}
          >
            <input
              id="semester"
              name="semester"
              list="semester-options"
              className="ob-input"
              value={value.semester}
              onChange={(e) => onChange({ ...value, semester: e.target.value })}
              maxLength={40}
              required
              placeholder="Select or type semester"
              aria-invalid={!!errors.semester || undefined}
            />
            <datalist id="semester-options">
              {COMMON_SEMESTERS.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
            <div className="ob-chip-row" style={{ marginTop: 4 }}>
              {COMMON_SEMESTERS.slice(0, 4).map((s) => (
                <button
                  key={s}
                  type="button"
                  className="ob-chip"
                  style={{ minHeight: 36, fontSize: 12, padding: "4px 10px" }}
                  aria-pressed={value.semester.trim() === s}
                  onClick={() => onChange({ ...value, semester: s })}
                >
                  {s.replace("Semester ", "Sem ")}
                </button>
              ))}
            </div>
          </FormField>

          <FormField
            label="Section or batch"
            htmlFor="section"
            optional
            hint="Optional class section or lab batch label."
            error={errors.section}
            fullWidth
          >
            <input
              id="section"
              name="section"
              className="ob-input"
              value={value.section}
              onChange={(e) => onChange({ ...value, section: e.target.value })}
              maxLength={30}
              placeholder="Optional section"
              aria-invalid={!!errors.section || undefined}
            />
          </FormField>
        </div>
      </div>

      <ValidationMessage error={serverError || localBanner} />
      <StepNavigation
        onBack={onBack}
        continueLabel="Save & Continue"
        pending={pending}
        savedHint={savedHint}
      />
    </form>
  );
}
