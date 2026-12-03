/** Saves text or a blob as a file through a temporary link, the only way a page can name a download. */
export function downloadFile(filename: string, content: string | Blob, type: string) {
  const blob = typeof content === "string" ? new Blob([content], { type }) : content;
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  // Revoking straight away can cancel the download in Safari, so it waits a moment.
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 10_000);
}

/** A file name made from a person's name: lower case, ASCII, hyphens. */
export function slug(text: string): string {
  const ascii = text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return ascii || "birthday";
}
