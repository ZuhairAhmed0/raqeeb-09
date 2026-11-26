import Header from "../components/Header";
import MedicinesView from "../components/MedicinesView";

export default function Medicines() {
  return (
    <>
      <Header title="علاجي" />
      <section className="p-3">
        <MedicinesView />
      </section>
    </>
  );
}
