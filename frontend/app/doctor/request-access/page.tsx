import RequestAccessForm from "../components/RequestAccessForm";

export default function RequestAccess() {
  return (
    <div className="max-w-lg">
      <h3 className="font-thmanyah-bold text-secondary mb-1">طلب وصول إلى سجل مريض</h3>
      <p className="text-sm mb-3">يصل الطلب إلى المريض، ولا ترى سجله إلا بعد موافقته.</p>
      <div className="border rounded-2xl p-3 bg-white border-slate-200">
        <RequestAccessForm />
      </div>
    </div>
  );
}
