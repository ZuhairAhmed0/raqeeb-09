import { isAxiosError } from "axios";
import { CircleAlert } from "lucide-react";
import { ReactNode } from "react";
import Button from "./Button";

type Props = {
  error: unknown;
  retry?: () => void;
  children?: ReactNode;
};

function errorDetail(error: unknown) {
  if (isAxiosError(error)) {
    const detail = error.response?.data?.detail;
    if (typeof detail === "string") return detail;
  }
  return "تعذر تحميل البيانات، حاول مرة أخرى";
}

export default function ErrorState({ error, retry, children }: Props) {
  return (
    <div className="border rounded-2xl p-4 bg-white border-slate-200 flex flex-col items-center gap-2 text-center">
      <CircleAlert size={24} className="text-red-600" />
      <p className="text-sm text-secondary">{errorDetail(error)}</p>
      {retry && (
        <Button variant="primary" onClick={retry}>
          إعادة المحاولة
        </Button>
      )}
      {children}
    </div>
  );
}
