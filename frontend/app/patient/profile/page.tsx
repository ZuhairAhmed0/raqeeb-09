import Header from "../components/Header";
import ProfileView from "../components/ProfileView";

export default function Profile() {
  return (
    <>
      <Header title="حسابي" />
      <section className="p-3">
        <ProfileView />
      </section>
    </>
  );
}
