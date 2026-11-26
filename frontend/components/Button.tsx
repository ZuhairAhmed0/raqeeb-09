import Link from "next/link";
import { LoaderCircle } from "lucide-react";
import { ComponentPropsWithRef } from "react";

type Variant = "normal" | "primary" | "danger" | "dangerSoft" | "ghost";
type Size = "normal" | "large";

const variants: Record<Variant, string> = {
  normal: "bg-slate-300 text-slate-800",
  primary: "bg-primary-100 text-white font-semibold",
  danger: "bg-red-500 text-white font-semibold",
  dangerSoft: "bg-red-50 text-red-600",
  ghost: "bg-transparent text-blue-600 hover:bg-blue-50",
};

const sizes: Record<Size, string> = {
  normal: "px-3 h-8 text-sm",
  large: "px-4 h-10 text-sm",
};

export function buttonClasses(
  variant: Variant = "normal",
  size: Size = "normal",
  className = "",
) {
  return `inline-flex items-center justify-center gap-1.5 rounded-full duration-150 enabled:hover:scale-97 disabled:opacity-50 disabled:cursor-not-allowed ${variants[variant]} ${sizes[size]} ${className}`;
}

type Props = ComponentPropsWithRef<"button"> & {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
};

export default function Button({
  className = "",
  children,
  variant = "normal",
  size = "normal",
  loading = false,
  disabled,
  type = "button",
  ...props
}: Props) {
  return (
    <button
      type={type}
      className={buttonClasses(variant, size, className)}
      disabled={disabled || loading}
      {...props}
    >
      {loading && <LoaderCircle size={16} className="animate-spin" />}
      {children}
    </button>
  );
}

type LinkProps = ComponentPropsWithRef<typeof Link> & {
  variant?: Variant;
  size?: Size;
};

export function ButtonLink({
  className = "",
  variant = "normal",
  size = "normal",
  ...props
}: LinkProps) {
  return (
    <Link
      className={`${buttonClasses(variant, size, className)} hover:scale-97`}
      {...props}
    />
  );
}
