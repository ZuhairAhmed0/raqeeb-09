import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import CardsSkeleton from "@/components/CardsSkeleton";
import SummaryView from "../../components/SummaryView";

export default function PatientSummary() {
  return (
    <>
      <Link href="/doctor/patients" className="inline-flex items-center gap-1 text-sm text-primary-100 mb-3">
        <ArrowRight size={16} />
        مرضاي
      </Link>
      <Suspense fallback={<CardsSkeleton count={4} />}>
        <SummaryView />
      </Suspense>
    </>
  );
}
