import { useEffect, useState } from "react";
import { useAppData } from "../app/data.tsx";
import { useToast } from "../app/toasts.tsx";
import { Icon } from "../components/Icon.tsx";
import { REMINDER_BADGE, REMINDER_ICON } from "./check.ts";
import {
  type BackgroundState,
  type NotificationState,
  notificationState,
  registerBackgroundCheck,
  showNotification,
  unregisterBackgroundCheck,
} from "./support.ts";

const BACKGROUND_TEXT: Record<BackgroundState, string> = {
  registered:
    "A background check is registered, so this browser may also remind you while the app is closed.",
  not_allowed:
    "Background checks are not allowed here yet. Chrome and Edge allow them once the app is installed and has been used for a while.",
  unsupported: "This browser has no background checks, so reminders appear while the app is open.",
};

/** The permission flow for notifications, with a plain account of what a browser can and cannot do. */
export function RemindersPanel() {
  const { settings, updateSettings } = useAppData();
  const toast = useToast();
  const [permission, setPermission] = useState<NotificationState>(notificationState);
  const [background, setBackground] = useState<BackgroundState | null>(null);
  const on = settings.remindersOn && permission === "granted";

  useEffect(() => {
    if (!on) return;
    let cancelled = false;
    void registerBackgroundCheck().then((state) => {
      if (!cancelled) setBackground(state);
    });
    return () => {
      cancelled = true;
    };
  }, [on]);

  const turnOn = async () => {
    // The browser shows its own prompt here. It only does so in answer to a click, which is why
    // the app never asks on page load.
    const answer = await Notification.requestPermission();
    setPermission(answer);
    if (answer !== "granted") return;
    await updateSettings({ remindersOn: true });
    toast("Reminders are on");
  };

  const turnOff = async () => {
    await updateSettings({ remindersOn: false });
    await unregisterBackgroundCheck();
    setBackground(null);
    toast("Reminders are off");
  };

  return (
    <>
      <p>
        A reminder is a notification from this browser on the day of a birthday, and once more a few days
        before. Each person has their own number of days.
      </p>

      <div className="callout">
        <h3>
          <Icon name="info" size={18} /> What a browser can and cannot do
        </h3>
        <ul>
          <li>
            <strong>While the app is open</strong>, in a tab or installed, it checks when it opens, when you
            come back to it, and every hour. This works wherever notifications do.
          </li>
          <li>
            <strong>While it is closed</strong>, a website has no way to set an alarm. Chrome and Edge can run
            a background check for an installed app, at times they choose. Firefox and Safari cannot.
          </li>
          <li>
            <strong>For a reminder you can count on</strong>, use “Add to my calendar”. Your calendar app then
            does the reminding, on every device.
          </li>
        </ul>
      </div>

      <p role="status" className="reminder-status">
        {permission === "unsupported" && "This browser has no notifications. The calendar file still works."}
        {permission === "denied" &&
          "Notifications are blocked for this site. Allow them in the browser's site settings (the icon beside the address), then try again."}
        {permission !== "unsupported" &&
          permission !== "denied" &&
          (on ? "Reminders are on." : "Reminders are off.")}
        {on && background && ` ${BACKGROUND_TEXT[background]}`}
      </p>

      <div className="settings__actions">
        {on ? (
          <>
            <button
              type="button"
              className="btn"
              onClick={() => {
                void showNotification("This is a test reminder", {
                  body: "Birthday reminders will look like this.",
                  tag: "test",
                  icon: REMINDER_ICON,
                  badge: REMINDER_BADGE,
                  data: { url: "/settings" },
                });
              }}
            >
              <Icon name="bell" /> Send a test notification
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                void turnOff();
              }}
            >
              Turn off
            </button>
          </>
        ) : (
          <button
            type="button"
            className="btn btn--primary"
            disabled={permission === "unsupported" || permission === "denied"}
            onClick={() => {
              void turnOn();
            }}
          >
            <Icon name="bell" /> Turn on reminders
          </button>
        )}
      </div>
    </>
  );
}
