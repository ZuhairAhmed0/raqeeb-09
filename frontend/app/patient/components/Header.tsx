import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { ReactNode } from "react";

type Props = {
  title: string;
  action?: ReactNode;
  backHref?: string;
};

export default function Header({ title, action, backHref = "/patient" }: Props) {
  return (
    <header className="h-12 w-full sticky top-0 bg-primary-50 border-b border-accent flex items-center gap-3 px-3 z-4">
      <Link
        href={backHref}
        aria-label="رجوع"
        className="size-7 bg-secondary/40 rounded-full grid place-items-center text-white"
      >
        <ArrowRight size={20} />
      </Link>
      <h2 className="text-secondary font-thmanyah-medium flex-1">{title}</h2>
      {action}
    </header>
  );
}
