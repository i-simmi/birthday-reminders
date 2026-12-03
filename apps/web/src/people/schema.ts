import { LANGUAGES, LIMITS, RELATIONSHIPS } from "@birthday/shared";
import { z } from "zod";

export const AVATAR_COLORS = ["rose", "amber", "lime", "teal", "sky", "violet", "slate"] as const;
export type AvatarColor = (typeof AVATAR_COLORS)[number];

export const ACCENTS = ["raspberry", "tangerine", "gold", "emerald", "ocean", "violet"] as const;
export type Accent = (typeof ACCENTS)[number];

export const MAX_REMIND_DAYS = 30;
/** A cropped photo is 256 px square; as a JPEG data URL that stays well under this. */
const MAX_PHOTO_CHARS = 200_000;

export const AvatarSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("initials"), color: z.enum(AVATAR_COLORS) }),
  z.object({
    kind: z.literal("photo"),
    dataUrl: z
      .string()
      .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/)
      .max(MAX_PHOTO_CHARS),
  }),
]);
export type Avatar = z.infer<typeof AvatarSchema>;

export const BirthdaySchema = z.object({
  month: z.number().int().min(1).max(12),
  day: z.number().int().min(1).max(31),
  year: z.number().int().min(1900).max(2200).optional(),
});

export const PersonSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().trim().min(1).max(LIMITS.nameChars),
  birthday: BirthdaySchema,
  relationship: z.enum(RELATIONSHIPS),
  interests: z.array(z.string().trim().min(1).max(LIMITS.interestChars)).max(LIMITS.interests),
  notes: z.string().max(1000),
  avatar: AvatarSchema,
  remindDaysBefore: z.number().int().min(0).max(MAX_REMIND_DAYS),
  createdAt: z.number(),
});
export type Person = z.infer<typeof PersonSchema>;
export type PersonDraft = Omit<Person, "id" | "createdAt">;

export const SettingsSchema = z.object({
  theme: z.enum(["system", "light", "dark"]),
  accent: z.enum(ACCENTS),
  remindDaysBefore: z.number().int().min(0).max(MAX_REMIND_DAYS),
  leapDayRule: z.enum(["feb28", "mar1"]),
  firstDayOfWeek: z.union([z.literal(0), z.literal(1)]),
  dateFormat: z.enum(["dmy", "mdy", "iso"]),
  greetingLanguage: z.enum(LANGUAGES),
  upcomingWindow: z.union([z.literal(30), z.literal(60), z.literal(90)]),
  /** The person asked for reminders. The browser's own permission is checked separately each time. */
  remindersOn: z.boolean(),
});
export type Settings = z.infer<typeof SettingsSchema>;

export const DEFAULT_SETTINGS: Settings = {
  theme: "system",
  accent: "raspberry",
  remindDaysBefore: 3,
  leapDayRule: "feb28",
  firstDayOfWeek: 1,
  dateFormat: "dmy",
  greetingLanguage: "en",
  upcomingWindow: 30,
  remindersOn: false,
};

/** The backup file. `version` lets a later release read an older export. */
export const BackupSchema = z.object({
  app: z.literal("birthday-reminders"),
  version: z.literal(1),
  exportedAt: z.string(),
  settings: SettingsSchema.partial().optional(),
  people: z.array(PersonSchema).max(5000),
});
export type Backup = z.infer<typeof BackupSchema>;
