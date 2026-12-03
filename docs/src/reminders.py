"""Reminders: the three ways a reminder can reach the user, and which of them the browser guarantees."""
from scene import INK, Scene
from style_b_svg import MUTED

c = Scene("reminders", 1240, 760, "How a reminder reaches you")

W, H = 330, 108
X = [20, 455, 890]
ROWS = [104, 276, 448]

labels = [
    "1. The app is open, in a tab or installed: works in every browser that has notifications",
    "2. The app is closed: only where the browser has periodic background sync, and only when it chooses to run it",
    "3. The calendar file: the path that does not depend on this app or this browser at all",
]
for y, label in zip(ROWS, labels):
    c.text(20, y - 14, label, 14, INK, "bold", "start")

c.node(X[0], ROWS[0], W, H, "App opens or returns", ["Also once an hour while it stays open"], "browser")
c.node(X[1], ROWS[0], W, H, "Who is due today?", ["On the day, or inside the days-before window"], "shield", "action")
c.node(X[2], ROWS[0], W, H, "Notification", ["Shown by the service worker, once"], "browser", "result")

c.node(X[0], ROWS[1], W, H, "Periodic sync fires", ["Chrome and Edge, installed app only"], "process", "ghost")
c.node(X[1], ROWS[1], W, H, "Worker runs the check", ["Same rule, same list from IndexedDB"], "process", "action")
c.node(X[2], ROWS[1], W, H, "Notification", ["Timing is the browser's decision"], "browser", "result")

c.node(X[0], ROWS[2], W, H, "Add to my calendar", ["An .ics file for one person or everyone"], "file")
c.node(X[1], ROWS[2], W, H, "Your calendar app", ["A yearly event with two alarms"], "module", "action")
c.node(X[2], ROWS[2], W, H, "Alarm at 09:00", ["On every device the calendar syncs to"], "shield", "result")

for row, (first, second, dashed) in zip(ROWS, [("check", "due", False), ("event", "due", True), ("import", "each year", False)]):
    mid = row + H / 2
    c.link([(X[0] + W, mid), (X[1], mid)], first, (X[0] + W + 52, mid - 12), None, dashed=dashed)
    c.link([(X[1] + W, mid), (X[2], mid)], second, (X[1] + W + 52, mid - 12), None, dashed=dashed)

c.text(1220, ROWS[1] + H + 22, "dashed: may not happen", 13, MUTED, "normal", "end")

c.note(20, 606, 1200, 132, [
    "A website has no API to schedule a notification for a time when it is closed. Notification Triggers was dropped by Chrome.",
    "Periodic Background Sync exists in Chromium browsers only, needs the app to be installed, and gives no promise about timing.",
    "A reminder missed while the app was closed is shown the next time it opens, if the birthday has not passed.",
    "Each reminder is recorded in IndexedDB after it is shown, so the page and the worker never show it twice.",
], title="What the browser does and does not promise")

c.finish("Three paths for a reminder. With the app open, it checks on opening, on returning and every hour who is "
         "due, and the service worker shows a notification once. With the app closed, a Chromium browser may fire "
         "a periodic sync for an installed app, and the worker runs the same check; the browser decides whether "
         "and when. The calendar file puts a yearly event with two alarms in the user's own calendar, which works "
         "without the app. The web has no way to schedule a notification for a closed site.")
