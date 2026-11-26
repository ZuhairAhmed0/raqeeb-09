"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { twMerge } from "tailwind-merge";
import { DOCTOR_LINKS } from "@/lib/constants";
import UnreadBadge from "./UnreadBadge";

function isActive(pathname: string, href: string) {
  return href === "/doctor" ? pathname === href : pathname.startsWith(href);
}

export function SidebarLinks({ pathname }: { pathname: string }) {
  return (
    <nav className="text-white space-y-2">
      {DOCTOR_LINKS.map(({ label, href, Icon }) => (
        <Link
          href={href}
          key={href}
          className={twMerge(
            "flex text-sm items-center px-2 h-9 rounded-lg gap-2 duration-150",
            isActive(pathname, href) ? "bg-accent text-primary-100" : "hover:bg-white/20",
          )}
        >
          <Icon size={18} />
          <span className="flex-1">{label}</span>
          {href === "/doctor/notifications" && <UnreadBadge />}
        </Link>
      ))}
    </nav>
  );
}

export default function ActiveSidebarLinks() {
  return <SidebarLinks pathname={usePathname()} />;
}
