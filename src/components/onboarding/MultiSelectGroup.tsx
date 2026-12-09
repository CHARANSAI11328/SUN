"use client";
import type { ReactNode } from "react";
import { PreferenceCard } from "./PreferenceCard";

export interface MultiSelectOption<T extends string> {
  value: T;
  title: string;
  description?: string;
  icon?: ReactNode;
  exclusive?: boolean;
}

export function MultiSelectGroup<T extends string>({
  options,
  selected,
  onChange,
  label,
}: {
  options: ReadonlyArray<MultiSelectOption<T>>;
  selected: T[];
  onChange: (next: T[]) => void;
  label: string;
}) {
  const activeSet = new Set(selected);
  const exclusiveValues = new Set(
    options.filter((o) => o.exclusive).map((o) => o.value),
  );

  const toggle = (option: MultiSelectOption<T>) => {
    if (option.exclusive) {
      onChange(activeSet.has(option.value) ? [] : [option.value]);
      return;
    }

    const withoutExclusive = selected.filter((v) => !exclusiveValues.has(v));
    if (activeSet.has(option.value)) {
      onChange(withoutExclusive.filter((v) => v !== option.value));
    } else {
      onChange([...withoutExclusive, option.value]);
    }
  };

  return (
    <div className="ob-pref-grid" role="group" aria-label={label}>
      {options.map((opt) => (
        <PreferenceCard
          key={opt.value}
          title={opt.title}
          description={opt.description}
          icon={opt.icon}
          selected={activeSet.has(opt.value)}
          onClick={() => toggle(opt)}
        />
      ))}
    </div>
  );
}
