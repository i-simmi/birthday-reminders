import { screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openStore } from "../src/db/store.ts";
import { dueNotifications, sendDueReminders } from "../src/reminders/check.ts";
import { makePerson } from "./people.ts";
import { renderApp } from "./render.tsx";

const today = { year: 2026, month: 12, day: 4 };
const settings = { leapDayRule: "feb28", dateFormat: "dmy" } as const;
const mira = makePerson({
  id: "mira",
  name: "Mira",
  birthday: { month: 12, day: 4, year: 1996 },
  remindDaysBefore: 3,
});
const tomas = makePerson({
  id: "tomas",
  name: "Tomás",
  birthday: { month: 12, day: 6, year: 1985 },
  remindDaysBefore: 3,
});
const hana = makePerson({ id: "hana", name: "Hana", birthday: { month: 12, day: 5 }, remindDaysBefore: 1 });
const june = makePerson({ id: "june", name: "June", birthday: { month: 6, day: 1 }, remindDaysBefore: 7 });

describe("reminder wording", () => {
  it("words the day itself, tomorrow and a few days ahead, and skips what is not due", () => {
    expect(dueNotifications([june, tomas, hana, mira], settings, today, new Set())).toEqual([
      {
        title: "Mira's birthday is today",
        body: "Turning 30. Open the app to write a greeting.",
        tag: "mira|2026-12-04|on_the_day",
        url: "/people/mira",
      },
      {
        title: "Hana's birthday is tomorrow",
        body: "Saturday, 5 December.",
        tag: "hana|2026-12-05|ahead",
        url: "/people/hana",
      },
      {
        title: "Tomás's birthday is in 2 days",
        body: "Turning 41. Sunday, 6 December.",
        tag: "tomas|2026-12-06|ahead",
        url: "/people/tomas",
      },
    ]);
  });

  it("uses the chosen date format", () => {
    const [notification] = dueNotifications([tomas], { ...settings, dateFormat: "mdy" }, today, new Set());
    expect(notification?.body).toBe("Turning 41. Sunday, December 6.");
  });
});

describe("sending due reminders", () => {
  it("shows each one once and records it after it was shown", async () => {
    const store = await openStore(`reminders-${Date.now()}`);
    const shown: string[] = [];
    const run = async () =>
      sendDueReminders({
        people: [mira, tomas],
        settings,
        today,
        sent: await store.loadSentReminders(),
        markSent: (keys) => store.markRemindersSent(keys),
        show: (notification) => {
          shown.push(notification.title);
          return Promise.resolve();
        },
      });

    expect(await run()).toBe(2);
    expect(await run()).toBe(0);
    expect(shown).toEqual(["Mira's birthday is today", "Tomás's birthday is in 2 days"]);
  });

  it("leaves a reminder due when showing it fails", async () => {
    const marked: string[][] = [];
    const attempt = sendDueReminders({
      people: [mira],
      settings,
      today,
      sent: new Set(),
      markSent: (keys) => {
        marked.push(keys);
        return Promise.resolve();
      },
      show: () => Promise.reject(new Error("permission was withdrawn")),
    });
    await expect(attempt).rejects.toThrow("permission was withdrawn");
    expect(marked).toEqual([]);
  });
});

/** A stand-in for the browser's Notification, which jsdom does not have. */
function fakeNotifications(permission: NotificationPermission, answer: NotificationPermission = permission) {
  const shown: { title: string; options: NotificationOptions | undefined }[] = [];
  class FakeNotification {
    static permission = permission;
    static requestPermission = vi.fn(() => {
      FakeNotification.permission = answer;
      return Promise.resolve(answer);
    });
    readonly title: string;
    constructor(title: string, options?: NotificationOptions) {
      this.title = title;
      shown.push({ title, options });
    }
  }
  vi.stubGlobal("Notification", FakeNotification);
  return { shown, requestPermission: FakeNotification.requestPermission };
}

describe("reminders in the app", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("explains the browser's limits before asking for anything", async () => {
    const { requestPermission } = fakeNotifications("default");
    await renderApp("/settings", { people: [mira] });
    expect(await screen.findByText(/a website has no way to set an alarm/)).toBeTruthy();
    expect(screen.getByText(/Firefox and Safari cannot/)).toBeTruthy();
    expect(screen.getByText("Reminders are off.")).toBeTruthy();
    expect(requestPermission).not.toHaveBeenCalled();
  });

  it("asks for permission on the button, then shows what is due and does not repeat it", async () => {
    const { shown, requestPermission } = fakeNotifications("default", "granted");
    const { user, databaseName, unmount } = await renderApp("/settings", { people: [mira, tomas, june] });
    await user.click(await screen.findByRole("button", { name: "Turn on reminders" }));

    expect(requestPermission).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(/Reminders are on\. This browser has no background checks/)).toBeTruthy();
    await waitFor(() => {
      expect(shown.map((n) => n.title)).toEqual([
        "Mira's birthday is today",
        "Tomás's birthday is in 2 days",
      ]);
    });
    expect(shown[0]?.options).toMatchObject({
      tag: "mira|2026-12-04|on_the_day",
      icon: "/icons/icon-192.png",
      data: { url: "/people/mira" },
    });

    const store = await openStore(databaseName);
    expect((await store.loadSettings()).remindersOn).toBe(true);
    expect((await store.loadSentReminders()).size).toBe(2);
    store.close();
    unmount();

    // Opening the app again the same day stays quiet.
    const again = fakeNotifications("granted");
    await renderApp("/", { databaseName });
    await screen.findByRole("heading", { name: /Mira turns 30 today/ });
    expect(again.shown).toEqual([]);
  });

  it("stays off when permission is refused, and says how to unblock it", async () => {
    const { shown } = fakeNotifications("default", "denied");
    const { user, databaseName } = await renderApp("/settings", { people: [mira] });
    await user.click(await screen.findByRole("button", { name: "Turn on reminders" }));

    expect(await screen.findByText(/Notifications are blocked for this site/)).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Turn on reminders" }).disabled).toBe(true);
    expect((await (await openStore(databaseName)).loadSettings()).remindersOn).toBe(false);
    expect(shown).toEqual([]);
  });

  it("checks when the app opens with reminders already on", async () => {
    const { shown } = fakeNotifications("granted");
    await renderApp("/", { people: [mira], settings: { remindersOn: true } });
    await waitFor(() => {
      expect(shown.map((n) => n.title)).toEqual(["Mira's birthday is today"]);
    });
  });

  it("shows nothing if the permission was taken away in the browser", async () => {
    const { shown } = fakeNotifications("denied");
    await renderApp("/", { people: [mira], settings: { remindersOn: true } });
    await screen.findByRole("heading", { name: /Mira turns 30 today/ });
    expect(shown).toEqual([]);
  });

  it("sends a test notification and can be turned off", async () => {
    const { shown } = fakeNotifications("granted");
    const { user, databaseName } = await renderApp("/settings", { settings: { remindersOn: true } });
    await user.click(await screen.findByRole("button", { name: "Send a test notification" }));
    await waitFor(() => {
      expect(shown.map((n) => n.title)).toEqual(["This is a test reminder"]);
    });
    await user.click(screen.getByRole("button", { name: "Turn off" }));
    expect(await screen.findByText("Reminders are off.")).toBeTruthy();
    expect((await (await openStore(databaseName)).loadSettings()).remindersOn).toBe(false);
  });

  it("says so where the browser has no notifications at all", async () => {
    await renderApp("/settings");
    expect(await screen.findByText(/This browser has no notifications/)).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Turn on reminders" }).disabled).toBe(true);
  });
});
