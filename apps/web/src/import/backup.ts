import { type Backup, BackupSchema, type Person, type Settings } from "../people/schema.ts";

export function createBackup(people: readonly Person[], settings: Settings, now: Date): Backup {
  return {
    app: "birthday-reminders",
    version: 1,
    exportedAt: now.toISOString(),
    settings,
    people: [...people],
  };
}

export type BackupReadResult = { ok: true; backup: Backup } | { ok: false; message: string };

/** Reads a backup file's text. Every field is checked, because a file from disk is as untrusted as any other input. */
export function readBackup(text: string): BackupReadResult {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, message: "That file is not JSON. Choose a backup made with Export." };
  }
  const parsed = BackupSchema.safeParse(json);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const where = issue?.path.join(".");
    return {
      ok: false,
      message: `That file is not a Birthday Reminders backup${where ? ` (problem at "${where}")` : ""}.`,
    };
  }
  return { ok: true, backup: parsed.data };
}
