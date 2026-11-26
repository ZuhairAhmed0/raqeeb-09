import Link from "next/link";
import AccessView from "../components/AccessView";
import Header from "../components/Header";

export default function Access() {
  return (
    <>
      <Header
        title="الوصول إلى سجلي"
        backHref="/patient/profile"
        action={
          <Link href="/patient/access/log" className="text-sm text-primary-100 underline">
            سجل الوصول
          </Link>
        }
      />
      <section className="p-3">
        <AccessView />
      </section>
    </>
  );
}
