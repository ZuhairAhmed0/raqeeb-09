import Link from "next/link";
import LoginForm from "./LoginForm";

export default function Login() {
  return (
    <div className="bg-white w-[calc(100%-32px)] max-w-100 rounded-3xl p-3 border border-primary-50 mx-auto mt-10">
      <h1 className="font-thmanyah-medium text-secondary text-center mb-2">
        مرحباً بعودتك!
      </h1>
      <LoginForm />
      <hr className="border-primary-50 my-2" />
      <p className="text-sm text-center">
        ليس لديك حساب ؟{" "}
        <Link href="/register" className="text-primary-100 underline">
          إنشاء حساب
        </Link>
      </p>
    </div>
  );
}
