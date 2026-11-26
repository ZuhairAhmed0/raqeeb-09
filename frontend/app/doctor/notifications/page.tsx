import NotificationList from "@/components/NotificationList";
import { readNotification } from "../actions";

export default function Notifications() {
  return (
    <div className="max-w-2xl">
      <h3 className="font-thmanyah-bold text-secondary mb-3">الإشعارات</h3>
      <NotificationList keys={["notifications/"]} readNotification={readNotification} />
    </div>
  );
}
