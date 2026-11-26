import NotificationList from "@/components/NotificationList";
import { readNotification } from "../actions";
import Header from "../components/Header";

export default function Notifications() {
  return (
    <>
      <Header title="الإشعارات" />
      <section className="p-3">
        <NotificationList keys={["notifications/", "patient/today/"]} readNotification={readNotification} />
      </section>
    </>
  );
}
