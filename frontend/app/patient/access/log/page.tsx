import AccessLogView from "../../components/AccessLogView";
import Header from "../../components/Header";

export default function AccessLog() {
  return (
    <>
      <Header title="سجل الوصول" backHref="/patient/access" />
      <section className="p-3">
        <AccessLogView />
      </section>
    </>
  );
}
