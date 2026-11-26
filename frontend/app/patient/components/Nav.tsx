"use client";

import { PATIENT_NAV_LINKS } from "@/lib/constants";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { twMerge } from "tailwind-merge";

export default function Nav() {
  const pathname = usePathname();
  return (
    <nav className="fixed bottom-5 left-1/2 -translate-x-1/2 flex w-85 bg-secondary/30 rounded-3xl p-1 backdrop-blur-xl">
      {PATIENT_NAV_LINKS.map(({ label, href, Icon }) => {
        const active = pathname === href;
        return (
          <Link
            href={href}
            key={href}
            className={twMerge(
              "text-xs flex-1 flex flex-col items-center rounded-[20px] p-2 text-white",
              active ? "bg-primary-100/80 font-bold" : "",
            )}
          >
            <Icon size={20} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
