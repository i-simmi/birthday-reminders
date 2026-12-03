"""Architecture: the browser with its database and service worker, the API, Claude, and where the key lives."""
from scene import Scene

c = Scene("architecture", 1240, 620, "The parts, the key, and what leaves the browser")

W, H = 245, 128
X = [20, 338, 656, 974]
TOP, LOW = 80, 300

c.node(X[0], TOP, W, H, "Service worker", ["Offline copy of the app", "Shows notifications"], "process")
c.node(X[1], TOP, W, H, "Browser app", ["React page, installable", "Holds no key"], "browser")
c.node(X[2], TOP, W, H, "API server", ["Holds ANTHROPIC_API_KEY", "Limits, budget, templates"], "process", "action")
c.node(X[3], TOP, W, H, "Claude model", ["Writes greetings and gifts", "Used only when a key is set"], "cloud", "action")
c.store(X[1], LOW, W, 120, "IndexedDB", ["People, photos, settings", "Stays on this device"])

mid = TOP + H / 2
c.link([(X[1], mid), (X[0] + W, mid)], "registers", (X[0] + W + 36, mid - 12), None)
c.link([(X[1] + W, mid), (X[2], mid)], "request", (X[1] + W + 36, mid - 12), None)
c.link([(X[2] + W, mid), (X[3], mid)], "model call", (X[2] + W + 36, mid - 12), None)
c.link([(X[1] + W / 2, TOP + H), (X[1] + W / 2, LOW)], "reads, writes", (X[1] + W / 2 + 54, 262), None)
c.link([(X[0] + W / 2, TOP + H), (X[0] + W / 2, LOW + 60), (X[1], LOW + 60)], "reads the list", (X[0] + W / 2 + 56, 262), None)

c.note(X[2], LOW - 20, 563, 150, [
    "A greeting request carries the name to use, the relationship,",
    "the age if known, and the interest tags. A gift request",
    "carries the same without the name.",
    "Notes, photos, dates of birth and the rest of the list are",
    "never sent anywhere.",
], title="What leaves the browser")

c.note(20, 470, 1200, 110, [
    "ANTHROPIC_API_KEY is read by the API server at start-up, from its environment or .env. It goes only from the API to Claude.",
    "The browser receives greetings, gift ideas and the cost of the call. With no key the same API answers from templates.",
    "The page and the service worker open the same IndexedDB database, so a background check sees the same list as the page.",
], title="Where the key lives")

c.finish("The browser app keeps people, photos and settings in IndexedDB on the device and registers a service "
         "worker, which holds an offline copy of the app, shows notifications and reads the same database. The "
         "browser sends the API only the name to use, the relationship, the age and the interests. The API holds "
         "the Anthropic key, applies limits and a daily budget, and calls Claude when a key is set; otherwise it "
         "answers from templates. The key never reaches the browser.")
