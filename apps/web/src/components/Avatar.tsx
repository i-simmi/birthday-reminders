import type { CSSProperties } from "react";
import type { Avatar as AvatarData } from "../people/schema.ts";

export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.length > 1 ? [words[0], words.at(-1)] : [words[0]];
  // codePointAt keeps a first letter outside the basic plane (some scripts, emoji) in one piece.
  const first = (word: string | undefined) => {
    const code = word?.codePointAt(0);
    return code === undefined ? "" : String.fromCodePoint(code).toUpperCase();
  };
  return letters.map(first).join("") || "?";
}

/** A round avatar: the cropped photo, or initials on the person's colour. Decorative; the name is always next to it. */
export function Avatar({ name, avatar, size = 48 }: { name: string; avatar: AvatarData; size?: number }) {
  const style = { "--avatar-size": `${size}px` } as CSSProperties;
  if (avatar.kind === "photo") {
    return <img className="avatar" style={style} src={avatar.dataUrl} alt="" width={size} height={size} />;
  }
  return (
    <span className={`avatar avatar--${avatar.color}`} style={style} aria-hidden="true">
      {initialsOf(name)}
    </span>
  );
}
