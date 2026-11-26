import Link from "next/link";
import RegisterTabs from "../RegisterTabs";
import DoctorRegisterForm from "./DoctorRegisterForm";

export default function RegisterDoctor() {
  return (
    <div className="bg-white w-[calc(100%-32px)] max-w-100 rounded-3xl p-3 border border-primary-50 mx-auto my-10">
      <h1 className="font-thmanyah-medium text-secondary text-center mb-2">إنشاء حساب جديد</h1>
      <RegisterTabs active="doctor" />
      <DoctorRegisterForm />
      <hr className="border-primary-50 my-2" />
      <p className="text-sm text-center">
        لديك حساب؟{" "}
        <Link href="/login" className="text-primary-100 underline">
          تسجيل الدخول
        </Link>
      </p>
    </div>
  );
}
