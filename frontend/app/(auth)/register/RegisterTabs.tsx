import Link from "next/link";
import { twMerge } from "tailwind-merge";

type Props = {
  active: "patient" | "doctor";
};

const TABS = [
  { role: "patient", label: "مريض", href: "/register" },
  { role: "doctor", label: "طبيب", href: "/register/doctor" },
] as const;

export default function RegisterTabs({ active }: Props) {
  return (
    <nav className="flex bg-accent border border-primary-50 rounded-full p-1 mb-3">
      {TABS.map(({ role, label, href }) => (
        <Link
          key={role}
          href={href}
          aria-current={role === active ? "page" : undefined}
          className={twMerge(
            "flex-1 h-8 rounded-full grid place-items-center text-sm duration-150",
            role === active ? "bg-primary-100 text-white font-thmanyah-medium" : "text-secondary",
          )}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
