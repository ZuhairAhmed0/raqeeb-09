import { FileText, HeartPulse } from "lucide-react";
import { ButtonLink } from "@/components/Button";

export default function Landing() {
  return (
    <div className="h-full flex flex-col items-center justify-center gap-4 p-4 text-center">
      <div className="size-16 rounded-3xl bg-primary-100 text-white grid place-items-center">
        <HeartPulse size={34} />
      </div>
      <h1 className="text-3xl font-thmanyah-bold text-secondary">رقيب</h1>
      <p className="max-w-80 text-sm">
        سجلك الطبي في مكان واحد: أدويتك ونتائج فحوصاتك ومواعيدك، وطبيبك يتابعك بإذنك فقط.
      </p>
      <div className="flex gap-2">
        <ButtonLink href="/login" variant="primary" size="large">
          تسجيل الدخول
        </ButtonLink>
        <ButtonLink href="/register" size="large">
          إنشاء حساب
        </ButtonLink>
      </div>
      <a
        href="/raqeeb-proposal.pdf"
        target="_blank"
        className="inline-flex items-center gap-1.5 text-sm text-primary-100 underline"
      >
        <FileText size={16} />
        اقرأ مقترح المشروع
      </a>
    </div>
  );
}
