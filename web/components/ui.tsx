"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";
import { LoaderCircle, TriangleAlert } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { EmptyStateArt } from "@/components/graphics";

function cx(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(" ");
}

export function PageHeader({
  icon: Icon,
  title,
  description,
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
}) {
  return (
    <header className="mb-5 flex items-start gap-3">
      {Icon && (
        <span className="wb-icon-badge mt-0.5 h-9 w-9">
          <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
        </span>
      )}
      <div>
        <h1 className="text-[22px] font-semibold leading-tight tracking-tight">
          {title}
        </h1>
        {description && (
          <p className="mt-1 max-w-[78ch] text-[14px] text-[var(--mute)]">
            {description}
          </p>
        )}
      </div>
    </header>
  );
}

export function Card({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <section className={cx("wb-card min-w-0", className)}>{children}</section>;
}

export function CardHeader({
  icon: Icon,
  title,
  description,
  actions,
}: {
  icon?: LucideIcon;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-start gap-2.5">
        {Icon && (
          <span className="wb-icon-badge">
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
        )}
        <div>
          <h2 className="text-[15px] font-semibold leading-tight">{title}</h2>
          {description && (
            <p className="mt-0.5 text-[13px] text-[var(--mute)]">
              {description}
            </p>
          )}
        </div>
      </div>
      {actions}
    </div>
  );
}

export function FieldGroup({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="mt-5 border-t border-[var(--line)] pt-4 first:mt-0 first:border-0 first:pt-0">
      <h3 className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--mute)]">
        {title}
      </h3>
      <div className="grid gap-3">{children}</div>
    </section>
  );
}

export function Field({
  label,
  hint,
  className,
  children,
}: {
  label: string;
  hint?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={cx("grid gap-1.5", className)}>
      <span className="wb-label">{label}</span>
      {children}
      {hint && (
        <small className="text-[12px] leading-snug text-[var(--mute)]">
          {hint}
        </small>
      )}
    </label>
  );
}

export function SegTabs<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (next: T) => void;
  options: ReadonlyArray<{ value: T; label: string; icon?: LucideIcon }>;
  label: string;
}) {
  return (
    <div className="wb-seg mb-4" role="group" aria-label={label}>
      {options.map((option) => {
        const Icon = option.icon;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={value === option.value}
            className={value === option.value ? "on" : ""}
            onClick={() => onChange(option.value)}
          >
            {Icon && <Icon className="h-4 w-4" aria-hidden="true" />}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function KpiCard({
  icon: Icon,
  label,
  value,
  unit,
  sub,
}: {
  icon?: LucideIcon;
  label: string;
  value: string | number;
  unit?: string;
  sub?: string;
}) {
  return (
    <div className="wb-kpi">
      <div className="flex items-center gap-1.5">
        {Icon && (
          <Icon className="h-3.5 w-3.5 text-[var(--acc)]" aria-hidden="true" />
        )}
        <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--mute)]">
          {label}
        </span>
      </div>
      <b className="mt-1.5 block text-[22px] font-semibold leading-none tabular-nums">
        {value}
        {unit && (
          <span className="ml-1 text-[13px] font-normal text-[var(--mute)]">
            {unit}
          </span>
        )}
      </b>
      {sub && (
        <span className="mt-2 block text-[12px] leading-snug text-[var(--mute)]">
          {sub}
        </span>
      )}
    </div>
  );
}

export function ActionButton({
  loading = false,
  icon: Icon,
  iconAfter = false,
  variant = "primary",
  fullWidth = false,
  className,
  children,
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  loading?: boolean;
  icon?: LucideIcon;
  iconAfter?: boolean;
  variant?: "primary" | "ghost";
  fullWidth?: boolean;
}) {
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || loading}
      className={cx(
        "wb-btn",
        variant === "ghost" && "wb-btn-ghost",
        fullWidth && "w-full",
        className
      )}
    >
      {loading ? (
        <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
      ) : Icon && !iconAfter ? (
        <Icon className="h-4 w-4" aria-hidden="true" />
      ) : null}
      <span>{children}</span>
      {!loading && Icon && iconAfter ? (
        <Icon className="h-4 w-4" aria-hidden="true" />
      ) : null}
    </button>
  );
}

export function CheckToggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-[var(--line)] bg-[var(--bg)] px-3 py-2.5">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--acc)]"
      />
      <span>
        <span className="block text-[13px] font-medium">{label}</span>
        {description && (
          <span className="mt-0.5 block text-[12px] leading-snug text-[var(--mute)]">
            {description}
          </span>
        )}
      </span>
    </label>
  );
}

export function EmptyPanel({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("wb-empty", className)}>
      <EmptyStateArt className="mx-auto h-20 w-auto text-[var(--acc)]" />
      <p className="mt-3 text-[14px] font-medium">{title}</p>
      {description && (
        <p className="mx-auto mt-1 max-w-[52ch] text-[13px] leading-snug text-[var(--mute)]">
          {description}
        </p>
      )}
      {children && <div className="mt-4 flex justify-center">{children}</div>}
    </div>
  );
}

export function ErrorNote({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="mt-4 flex items-start gap-2 rounded-lg border border-[var(--danger)] bg-[var(--danger-bg)] px-3.5 py-2.5 text-[13px] text-[var(--danger)]"
    >
      <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}

export function Note({
  children,
  tone = "warn",
}: {
  children: ReactNode;
  tone?: "warn" | "info";
}) {
  return (
    <p className={cx("wb-note", tone === "info" && "wb-note-info")}>
      {children}
    </p>
  );
}

export function Chip({
  tone = "mute",
  title,
  children,
}: {
  tone?: "mute" | "warn" | "ok";
  title?: string;
  children: ReactNode;
}) {
  return (
    <span
      title={title}
      className={cx(
        "wb-chip",
        tone === "warn" && "wb-chip-warn",
        tone === "ok" && "wb-chip-ok"
      )}
    >
      {children}
    </span>
  );
}

export function TableShell({
  children,
  maxHeightClass = "max-h-72",
  minWidthClass = "min-w-[560px]",
  className,
}: {
  children: ReactNode;
  maxHeightClass?: string;
  minWidthClass?: string;
  className?: string;
}) {
  return (
    <div className={cx("wb-table-wrap", maxHeightClass, className)}>
      <table className={cx("wb-table", minWidthClass)}>{children}</table>
    </div>
  );
}
