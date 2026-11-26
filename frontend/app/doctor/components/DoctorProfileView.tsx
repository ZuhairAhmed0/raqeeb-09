"use client";

import { Phone, ShieldAlert } from "lucide-react";
import { logout } from "@/app/(auth)/actions";
import Button from "@/components/Button";
import CardsSkeleton from "@/components/CardsSkeleton";
import ErrorState from "@/components/ErrorState";
import { DoctorMe } from "@/lib/schemas";
import { useApi } from "@/lib/swr";
import DoctorProfileForm from "./DoctorProfileForm";

export default function DoctorProfileView() {
  const { data, error, mutate } = useApi("me/profile/", DoctorMe);
  if (error) return <ErrorState error={error} retry={() => mutate()} />;
  if (!data) return <CardsSkeleton count={1} className="max-w-lg" />;
  return (
    <div className="max-w-lg space-y-3">
      <div className="border rounded-2xl p-3 bg-white border-slate-200">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-thmanyah-medium text-secondary">{data.profile.full_name}</h3>
          {!data.profile.verified && (
            <span className="flex items-center gap-1 text-xs px-2.5 py-1 bg-amber-50 text-amber-700 rounded-full">
              <ShieldAlert size={13} />
              غير موثق
            </span>
          )}
        </div>
        <p className="flex items-center gap-2 text-sm mb-3">
          <Phone size={15} />
          <span dir="ltr">{data.phone}</span>
        </p>
        <DoctorProfileForm profile={data.profile} />
      </div>
      <form action={logout}>
        <Button type="submit" variant="dangerSoft">
          تسجيل الخروج
        </Button>
      </form>
    </div>
  );
}
