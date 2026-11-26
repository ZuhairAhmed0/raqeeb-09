"use client";

import { History, LogOut, Phone, ShieldCheck } from "lucide-react";
import Link from "next/link";
import Button from "@/components/Button";
import CardsSkeleton from "@/components/CardsSkeleton";
import ErrorState from "@/components/ErrorState";
import { PatientMe } from "@/lib/schemas";
import { useApi } from "@/lib/swr";
import { logout } from "@/app/(auth)/actions";
import ProfileForm from "./ProfileForm";

const linkRow = "flex items-center gap-2 text-sm text-secondary p-2";

export default function ProfileView() {
  const { data, error, mutate } = useApi("me/profile/", PatientMe);
  if (error) return <ErrorState error={error} retry={() => mutate()} />;
  if (!data) return <CardsSkeleton count={4} />;

  return (
    <div className="space-y-3">
      <div className="border rounded-2xl p-2 bg-white border-slate-200 flex items-center gap-2 text-sm">
        <Phone size={15} />
        <span>رقم الهاتف</span>
        <span className="text-secondary font-thmanyah-medium" dir="ltr">
          {data.phone}
        </span>
      </div>
      <div className="border rounded-2xl p-2 bg-white border-slate-200">
        <ProfileForm profile={data.profile} />
      </div>
      <div className="border rounded-2xl bg-white border-slate-200 divide-y divide-slate-100">
        <Link href="/patient/access" className={linkRow}>
          <ShieldCheck size={15} />
          الأطباء الذين يصلون إلى سجلي
        </Link>
        <Link href="/patient/access/log" className={linkRow}>
          <History size={15} />
          سجل الوصول
        </Link>
      </div>
      <form action={logout}>
        <Button type="submit" variant="dangerSoft" className="w-full">
          <LogOut size={15} />
          تسجيل الخروج
        </Button>
      </form>
    </div>
  );
}
