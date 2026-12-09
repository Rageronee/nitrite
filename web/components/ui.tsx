"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import { Check, ChevronDown, LoaderCircle, Search, TriangleAlert } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { EmptyStateArt } from "@/components/graphics";

function cx(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(" ");
}

export function PageHeader({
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
    <header className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-[20px] font-semibold leading-tight tracking-tight sm:text-[22px]">
          {title}
        </h1>
        {description && (
          <p className="mt-1 max-w-[68ch] text-[13.5px] text-[var(--mute)]">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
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
    <div className="mb-4 flex flex-wrap items-start justify-between gap-2.5">
      <div className="min-w-0">
        <h2 className="text-[14.5px] font-semibold leading-snug tracking-tight">
          {title}
        </h2>
        {description && (
          <p className="mt-0.5 text-[12.5px] leading-snug text-[var(--mute)]">
            {description}
          </p>
        )}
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
    <div className={cx("flex flex-col gap-1.5", className)}>
      <span className="wb-label">{label}</span>
      {children}
      {hint && (
        <small className="text-[11.5px] leading-snug text-[var(--mute)]">
          {hint}
        </small>
      )}
    </div>
  );
}

export function CustomSelect<T extends string>({
  value,
  onChange,
  options,
  disabled = false,
  mono = false,
  placeholder = "Pilih...",
  className,
}: {
  value: T;
  onChange: (next: T) => void;
  options: ReadonlyArray<{ value: T; label: string }>;
  disabled?: boolean;
  mono?: boolean;
  placeholder?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const selected = options.find((opt) => opt.value === value);

  return (
    <div ref={rootRef} className={cx("relative", className)}>
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={cx(
          "wb-input flex items-center justify-between gap-2 px-3 text-left",
          mono && "font-mono",
          disabled && "cursor-not-allowed opacity-55",
          open && "border-[var(--acc)]"
        )}
      >
        <span className={cx("truncate", !selected && "text-[var(--mute)]")}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          className={cx(
            "h-4 w-4 shrink-0 text-[var(--mute)] transition-transform duration-150",
            open && "rotate-180 text-[var(--acc)]"
          )}
          aria-hidden="true"
        />
      </button>

      {open && !disabled && (
        <div
          role="listbox"
          className="wb-popover wb-pop-in absolute left-0 right-0 top-[calc(100%+6px)] z-40 max-h-64 space-y-1 overflow-y-auto p-1.5"
        >
          {options.map((opt) => {
            const active = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={cx(
                  "flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left text-[13px] transition-colors",
                  mono && "font-mono",
                  active
                    ? "bg-[var(--acc-soft)] font-medium text-[var(--acc)]"
                    : "text-[var(--ink)] hover:bg-[var(--bg-elevated)]"
                )}
              >
                <span className="truncate">{opt.label}</span>
                {active && (
                  <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function CustomMultiSelect({
  values,
  onChange,
  options,
  allLabel = "Semua",
  emptyLabel = "Tidak ada dipilih",
  mono = false,
  className,
}: {
  values: string[];
  onChange: (next: string[]) => void;
  options: ReadonlyArray<{ value: string; label: string }>;
  allLabel?: string;
  emptyLabel?: string;
  mono?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const filteredOptions = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, search]);

  const allSelected = options.length > 0 && values.length === options.length;

  const summary = useMemo(() => {
    if (options.length === 0) return emptyLabel;
    if (allSelected) return `${allLabel} (${options.length})`;
    if (values.length === 0) return emptyLabel;
    if (values.length <= 2) {
      return values
        .map((v) => options.find((o) => o.value === v)?.label ?? v)
        .join(", ");
    }
    return `${values.length} dari ${options.length} dipilih`;
  }, [allLabel, allSelected, emptyLabel, options, values]);

  function toggleValue(val: string) {
    if (values.includes(val)) {
      onChange(values.filter((v) => v !== val));
    } else {
      onChange([...values, val]);
    }
  }

  return (
    <div ref={rootRef} className={cx("relative", className)}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={cx(
          "wb-input flex items-center justify-between gap-2 px-3 text-left",
          mono && "font-mono",
          open && "border-[var(--acc)]"
        )}
      >
        <span
          className={cx(
            "truncate",
            values.length === 0 && "text-[var(--mute)]"
          )}
        >
          {summary}
        </span>
        <ChevronDown
          className={cx(
            "h-4 w-4 shrink-0 text-[var(--mute)] transition-transform duration-150",
            open && "rotate-180 text-[var(--acc)]"
          )}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div className="wb-popover wb-pop-in absolute left-0 right-0 top-[calc(100%+6px)] z-40 overflow-hidden">
          <div className="flex items-center justify-between border-b border-[var(--line)] px-3 py-2 text-[11.5px]">
            <button
              type="button"
              onClick={() => onChange(options.map((o) => o.value))}
              className="cursor-pointer font-medium text-[var(--acc)] hover:underline"
            >
              Pilih semua
            </button>
            <button
              type="button"
              onClick={() => onChange([])}
              className="cursor-pointer text-[var(--mute)] hover:text-[var(--ink)]"
            >
              Kosongkan
            </button>
          </div>

          {options.length > 6 && (
            <div className="border-b border-[var(--line)] p-2">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--mute)]"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari..."
                  className="w-full rounded-md border border-[var(--line)] bg-[var(--bg)] py-1.5 pl-7 pr-2 text-[12.5px] text-[var(--ink)] outline-none focus:border-[var(--acc)]"
                />
              </div>
            </div>
          )}

          <div role="listbox" className="max-h-56 space-y-1 overflow-y-auto p-1.5">
            {filteredOptions.length > 0 ? (
              filteredOptions.map((opt) => {
                const checked = values.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={checked}
                    onClick={() => toggleValue(opt.value)}
                    className={cx(
                      "flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[13px] transition-colors",
                      mono && "font-mono",
                      checked
                        ? "bg-[var(--acc-soft)] text-[var(--ink)]"
                        : "text-[var(--ink)] hover:bg-[var(--bg-elevated)]"
                    )}
                  >
                    <span
                      className={cx(
                        "grid h-4 w-4 shrink-0 place-items-center rounded border transition-colors",
                        checked
                          ? "border-[var(--acc)] bg-[var(--acc)] text-[var(--acc-ink)]"
                          : "border-[var(--line)] bg-[var(--bg)]"
                      )}
                    >
                      {checked && <Check className="h-3 w-3" aria-hidden="true" />}
                    </span>
                    <span className="truncate">{opt.label}</span>
                  </button>
                );
              })
            ) : (
              <p className="px-2 py-3 text-center text-[12px] text-[var(--mute)]">
                Tidak ada hasil
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function SegTabs<T extends string>({
  value,
  onChange,
  options,
  label,
  fullWidth = false,
}: {
  value: T;
  onChange: (next: T) => void;
  options: ReadonlyArray<{ value: T; label: string; icon?: LucideIcon }>;
  label: string;
  fullWidth?: boolean;
}) {
  return (
    <div
      className={cx("wb-seg mb-4", fullWidth && "w-full")}
      role="group"
      aria-label={label}
    >
      {options.map((option) => {
        const Icon = option.icon;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={value === option.value}
            className={cx(
              value === option.value && "on",
              fullWidth && "flex-1 justify-center"
            )}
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
  label,
  value,
  unit,
  sub,
}: {
  icon?: LucideIcon;
  label: string;
  value: ReactNode;
  unit?: string;
  sub?: string;
}) {
  return (
    <div className="wb-kpi">
      <span className="block text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--mute)]">
        {label}
      </span>
      <b className="mt-1.5 block text-[21px] font-semibold leading-none tracking-tight tabular-nums">
        {value}
        {unit && (
          <span className="ml-1 text-[12.5px] font-normal text-[var(--mute)]">
            {unit}
          </span>
        )}
      </b>
      {sub && (
        <span className="mt-2 block text-[11.5px] leading-snug text-[var(--mute)]">
          {sub}
        </span>
      )}
    </div>
  );
}

export function AnimatedNumber({
  value,
  decimals = 2,
  durationMs = 580,
}: {
  value: number;
  decimals?: number;
  durationMs?: number;
}) {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    let rafId = 0;
    const start = performance.now();

    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(value * eased);
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      }
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [value, durationMs]);

  return <>{display.toFixed(decimals)}</>;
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
        "wb-btn active:scale-[0.985]",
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
      <EmptyStateArt className="mx-auto h-16 w-auto text-[var(--acc)]" />
      <p className="mt-3 text-[14px] font-medium">{title}</p>
      {description && (
        <p className="mx-auto mt-1 max-w-[44ch] text-[13px] leading-snug text-[var(--mute)]">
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
  className,
  children,
}: {
  tone?: "mute" | "warn" | "ok";
  title?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      title={title}
      className={cx(
        "wb-chip",
        tone === "warn" && "wb-chip-warn",
        tone === "ok" && "wb-chip-ok",
        className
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
