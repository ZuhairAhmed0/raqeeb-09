import {
  ChangeEvent,
  ComponentPropsWithoutRef,
  ComponentPropsWithRef,
  ReactNode,
} from "react";
import { twMerge } from "tailwind-merge";
import { toLatinDigits } from "@/lib/format";

const control =
  "w-full h-10 rounded-lg border border-slate-200 px-3 text-sm outline-none focus:bg-accent focus:border-primary-50 disabled:opacity-60";

type FieldProps = ComponentPropsWithoutRef<"label"> & {
  label: string;
  error?: string;
  hint?: ReactNode;
};

export function Field({ label, error, hint, children, className }: FieldProps) {
  return (
    <label className={twMerge("block", className)}>
      <span className="block text-sm text-slate-700 font-medium mb-1">
        {label}
      </span>
      {children}
      {error ? (
        <span className="block text-xs text-red-600 mt-1">{error}</span>
      ) : (
        hint && (
          <span className="block text-xs text-slate-500 mt-1">{hint}</span>
        )
      )}
    </label>
  );
}

export function Input({
  className = "",
  onChange,
  ...props
}: ComponentPropsWithRef<"input">) {
  function convertDigits(event: ChangeEvent<HTMLInputElement>) {
    if (event.target.type !== "file") {
      const latin = toLatinDigits(event.target.value);
      if (latin !== event.target.value) event.target.value = latin;
    }
    onChange?.(event);
  }
  return (
    <input
      className={`${control} ${className}`}
      onChange={convertDigits}
      {...props}
    />
  );
}

export function Select({
  className = "",
  children,
  ...props
}: ComponentPropsWithRef<"select">) {
  return (
    <select className={`${control} ${className}`} {...props}>
      {children}
    </select>
  );
}
