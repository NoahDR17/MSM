/**
 * Small shared building blocks for forms and pages. Phone-first: full-width fields,
 * large tap targets, one column.
 */

import { type ComponentProps, type ReactNode, useId } from "react";

export function Page({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col gap-6 px-5 py-10">
      <p className="text-sm font-semibold tracking-wide text-sky-700 uppercase">
        Mobile Service Manager
      </p>
      <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
      {children}
    </main>
  );
}

export function FullPageMessage({
  children,
  tone = "info",
}: {
  children: ReactNode;
  tone?: "info" | "error";
}) {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <p className={tone === "error" ? "font-medium text-red-700" : "text-slate-500"}>{children}</p>
    </main>
  );
}

type FieldProps = ComponentProps<"input"> & { label: string; error?: string; hint?: string };

export function Field({ label, error, hint, className, ...inputProps }: FieldProps) {
  const id = useId();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-slate-800">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`rounded-lg border px-3 py-2.5 text-base text-slate-900 shadow-sm outline-none focus:ring-2 focus:ring-sky-500 ${
          error ? "border-red-500" : "border-slate-300"
        } ${className ?? ""}`}
        {...inputProps}
      />
      {hint && !error && (
        <p id={`${id}-hint`} className="text-sm text-slate-500">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

type ButtonProps = ComponentProps<"button"> & {
  loading?: boolean;
  variant?: "primary" | "secondary";
};

export function Button({
  loading = false,
  variant = "primary",
  children,
  disabled,
  className,
  ...props
}: ButtonProps) {
  const styles =
    variant === "primary"
      ? "bg-sky-700 text-white hover:bg-sky-800 disabled:bg-sky-300"
      : "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 disabled:text-slate-400";
  return (
    <button
      type="submit"
      disabled={disabled || loading}
      className={`rounded-lg px-4 py-3 text-base font-semibold ${styles} ${className ?? ""}`}
      {...props}
    >
      {loading ? "Please wait…" : children}
    </button>
  );
}

export function Alert({
  children,
  tone = "error",
}: {
  children: ReactNode;
  tone?: "error" | "success" | "info";
}) {
  const styles = {
    error: "border-red-200 bg-red-50 text-red-800",
    success: "border-emerald-200 bg-emerald-50 text-emerald-800",
    info: "border-sky-200 bg-sky-50 text-sky-900",
  }[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`rounded-lg border p-3 ${styles}`}>
      {children}
    </div>
  );
}

export function FormErrors({ messages }: { messages: string[] }) {
  if (messages.length === 0) return null;
  return (
    <Alert>
      {messages.map((message) => (
        <p key={message}>{message}</p>
      ))}
    </Alert>
  );
}

type TextAreaProps = ComponentProps<"textarea"> & { label: string; error?: string; hint?: string };

export function TextArea({ label, error, hint, className, ...props }: TextAreaProps) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-slate-800">
        {label}
      </label>
      <textarea
        id={id}
        rows={3}
        aria-invalid={error ? true : undefined}
        className={`rounded-lg border px-3 py-2.5 text-base text-slate-900 shadow-sm outline-none focus:ring-2 focus:ring-sky-500 ${
          error ? "border-red-500" : "border-slate-300"
        } ${className ?? ""}`}
        {...props}
      />
      {hint && !error && <p className="text-sm text-slate-500">{hint}</p>}
      {error && <p className="text-sm text-red-700">{error}</p>}
    </div>
  );
}

/** A row of large tap targets for picking one option, e.g. a vehicle size. */
export function ChoiceChips({
  legend,
  options,
  value,
  onChange,
  error,
}: {
  legend: string;
  options: { value: string; label: string; hint?: string }[];
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  const name = useId();
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-medium text-slate-800">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={option.value}
            title={option.hint}
            className={`cursor-pointer rounded-full border px-4 py-2 text-sm font-medium ${
              value === option.value
                ? "border-sky-700 bg-sky-700 text-white"
                : "border-slate-300 bg-white text-slate-800"
            }`}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="sr-only"
            />
            {option.label}
          </label>
        ))}
      </div>
      {error && <p className="text-sm text-red-700">{error}</p>}
    </fieldset>
  );
}
