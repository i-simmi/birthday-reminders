// Sets the theme before the stylesheet paints, so a dark-theme visitor never sees a white flash.
// It is a separate file, not an inline script, because the Content-Security-Policy allows scripts
// from this origin only. Keep the key and the defaults in step with src/theme/appearance.ts.
(function () {
  var theme = "system";
  var accent = "raspberry";
  try {
    var saved = JSON.parse(localStorage.getItem("birthday-reminders:appearance") || "{}");
    if (saved.theme === "light" || saved.theme === "dark") theme = saved.theme;
    if (/^[a-z]+$/.test(saved.accent || "")) accent = saved.accent;
  } catch {
    // Unreadable storage: fall through to the defaults.
  }
  if (theme === "system") theme = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  document.documentElement.dataset.theme = theme;
  document.documentElement.dataset.accent = accent;
})();
