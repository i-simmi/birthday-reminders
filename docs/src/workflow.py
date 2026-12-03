"""Workflow: from adding a person to the reminder and the greeting, with the places it stops."""
from scene import Scene

c = Scene("workflow", 1240, 650, "From a birthday to a reminder and a greeting")

W, H = 245, 128
X = [20, 338, 656, 974]
TOP, LOW = 80, 290

c.node(X[0], TOP, W, H, "Add a person", ["Name, birthday, interests", "Typed, or imported from CSV"], "person")
c.node(X[1], TOP, W, H, "Kept in the browser", ["IndexedDB on this device", "No account, no server copy"], "file", "data")
c.node(X[2], TOP, W, H, "Reminder check", ["On open, on return, hourly", "Needs your permission"], "shield", "action")
c.node(X[3], TOP, W, H, "Notification", ["On the day and days before", "Shown once per birthday"], "browser")

c.node(X[3], LOW, W, H, "Write a greeting", ["Tone, length and language", "Name, age, interests are sent"], "person")
c.node(X[2], LOW, W, H, "API asks the model", ["Rate limit and daily budget", "Claude, or templates"], "process", "action")
c.node(X[1], LOW, W, H, "Pick, edit, send", ["Three variants to choose from", "Copy, share, card, read aloud"], "browser", "data")
c.node(X[0], LOW, W, H, "Calendar file", ["Yearly event with two alarms", "Works with the app closed"], "file", "data")

mid_top, mid_low = TOP + H / 2, LOW + H / 2
for i, label in enumerate(["save", "the list", "due"]):
    c.link([(X[i] + W, mid_top), (X[i + 1], mid_top)], label, (X[i] + W + 36, mid_top - 12), None)
    c.step(X[i] + W + 36, mid_top + 24, i + 1)
c.link([(X[3] + W / 2, TOP + H), (X[3] + W / 2, LOW)], "you open it", (X[3] + W / 2 + 46, 252), None)
c.step(X[3] + W / 2 - 24, 248, 4)
for n, (i, label) in enumerate([(3, "request"), (2, "variants")], start=5):
    c.link([(X[i], mid_low), (X[i - 1] + W, mid_low)], label, (X[i] - 36, mid_low - 12), None)
    c.step(X[i] - 36, mid_low + 24, n)
c.link([(X[0] + W / 2, TOP + H), (X[0] + W / 2, LOW)], "or export", (X[0] + W / 2 + 42, 252), None, dashed=True)

c.note(20, 458, 1200, 152, [
    "No notification permission: no reminders. The settings page says so and points to the calendar file.",
    "App closed: a website cannot schedule a notification. Only an installed app in Chrome or Edge may be checked in the background.",
    "Rate limit or daily budget reached: the API answers 429, and the browser builds template greetings itself.",
    "Model refusal, cut-off or unusable answer: the server falls back to templates, and the page labels them as templates.",
    "No network: the app still opens from its cache, and greetings come from the templates on the device.",
], title="Where the flow stops, by design")

c.finish("A person is added by hand or from a CSV file and kept in the browser's IndexedDB. While the app is open "
         "it checks who is due and, with permission, shows a notification on the day and some days before. The "
         "calendar file is the path that works with the app closed. From a notification or the Today page the user "
         "writes a greeting: the API applies a rate limit and a daily budget, asks Claude when a key is set, and "
         "falls back to templates on a refusal or a bad answer. The user picks one of three variants, edits it and "
         "sends it, puts it on a card or has it read aloud.")
