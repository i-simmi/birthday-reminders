import { Icon } from "../components/Icon.tsx";
import type { Provenance } from "./api.ts";

/** Says whether the text came from Claude or from the templates, and why when it was the templates. */
export function ProvenanceNote({ source, notice }: Provenance) {
  return (
    <p className="provenance">
      <span className={source === "claude" ? "chip" : "chip chip--plain"}>
        <Icon name={source === "claude" ? "sparkles" : "info"} size={14} />
        {source === "claude" ? "Written by Claude" : "Templates, not AI"}
      </span>
      {notice && <span className="muted">{notice}</span>}
    </p>
  );
}
