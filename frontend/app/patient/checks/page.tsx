import ChecksView from "../components/ChecksView";
import Header from "../components/Header";

export default function Checks() {
  return (
    <>
      <Header title="الفحوصات" />
      <section className="p-3">
        <ChecksView />
      </section>
    </>
  );
}
