"use client";

import { ChevronLeft, UserRoundX } from "lucide-react";
import Link from "next/link";
import { ButtonLink } from "@/components/Button";
import CardsSkeleton from "@/components/CardsSkeleton";
import EmptyState from "@/components/EmptyState";
import ErrorState from "@/components/ErrorState";
import { formatDate, SEX_LABELS } from "@/lib/format";
import { DoctorPatients } from "@/lib/schemas";
import { useApi } from "@/lib/swr";

export default function PatientsView() {
  const { data, error, mutate } = useApi("doctor/patients/", DoctorPatients);
  if (error) return <ErrorState error={error} retry={() => mutate()} />;
  if (!data) return <CardsSkeleton />;
  if (data.length === 0) {
    return (
      <div className="space-y-2">
        <EmptyState text="لا يوجد مرضى منحوك الوصول حاليا" Icon={UserRoundX} />
        <ButtonLink href="/doctor/request-access" variant="primary">
          طلب وصول
        </ButtonLink>
      </div>
    );
  }
  return (
    <div className="border rounded-2xl bg-white border-slate-200 overflow-hidden">
      <table className="w-full text-sm">
        <thead className="bg-accent text-secondary font-thmanyah-medium">
          <tr>
            <th className="text-right p-2">الاسم</th>
            <th className="text-right p-2">العمر</th>
            <th className="text-right p-2">الجنس</th>
            <th className="text-right p-2">ينتهي الوصول</th>
            <th className="p-2" />
          </tr>
        </thead>
        <tbody>
          {data.map(({ patient, access_id, expires_at }) => (
            <tr key={access_id} className="border-t border-slate-200">
              <td className="p-2 font-thmanyah-medium text-secondary">{patient.full_name}</td>
              <td className="p-2">{patient.age} سنة</td>
              <td className="p-2">{SEX_LABELS[patient.sex]}</td>
              <td className="p-2">{formatDate(expires_at)}</td>
              <td className="p-2 text-left">
                <Link
                  href={`/doctor/patients/${patient.id}`}
                  className="inline-flex items-center gap-1 text-primary-100 underline"
                >
                  الملخص
                  <ChevronLeft size={15} />
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
