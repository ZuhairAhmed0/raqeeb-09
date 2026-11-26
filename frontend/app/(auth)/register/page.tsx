import Link from "next/link";
import PatientRegisterForm from "./PatientRegisterForm";
import RegisterTabs from "./RegisterTabs";

export default function Register() {
  return (
    <div className="bg-white w-[calc(100%-32px)] max-w-100 rounded-3xl p-3 border border-primary-50 mx-auto my-10">
      <h1 className="font-thmanyah-medium text-secondary text-center mb-2">إنشاء حساب</h1>
      <RegisterTabs active="patient" />
      <PatientRegisterForm />
      <hr className="border-primary-50 my-2" />
      <p className="text-sm text-center">
        لديك حساب ؟{" "}
        <Link href="/login" className="text-primary-100 underline">
          تسجيل الدخول
        </Link>
      </p>
    </div>
  );
}
