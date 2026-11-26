"use client";

import { Stethoscope } from "lucide-react";
import { DoctorMe } from "@/lib/schemas";
import { useApi } from "@/lib/swr";

export default function DoctorName() {
  const { data } = useApi("me/profile/", DoctorMe);
  return (
    <div className="flex items-center gap-2">
      <span className="size-8 rounded-full bg-accent border border-primary-50 text-primary-100 grid place-items-center">
        <Stethoscope size={17} />
      </span>
      {data ? (
        <p className="text-secondary font-thmanyah-medium">{data.profile.full_name}</p>
      ) : (
        <span className="h-4 w-28 rounded-full bg-slate-200 animate-pulse" />
      )}
    </div>
  );
}
