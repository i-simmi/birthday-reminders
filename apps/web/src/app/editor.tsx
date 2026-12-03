import { type ReactNode, createContext, useContext, useMemo, useState } from "react";
import { PersonForm } from "../people/PersonForm.tsx";
import type { Person } from "../people/schema.ts";

interface Editor {
  /** Opens the form: empty to add someone, or filled in to edit the given person. */
  open: (person?: Person) => void;
}

const EditorContext = createContext<Editor | null>(null);

export function usePersonEditor(): Editor {
  const editor = useContext(EditorContext);
  if (!editor) throw new Error("usePersonEditor needs a PersonEditorProvider above it");
  return editor;
}

/** One add/edit dialog for the whole app, so any view can open it. */
export function PersonEditorProvider({ children }: { children: ReactNode }) {
  const [editing, setEditing] = useState<{ person: Person | undefined } | null>(null);
  const editor = useMemo<Editor>(
    () => ({
      open: (person) => {
        setEditing({ person });
      },
    }),
    [],
  );
  return (
    <EditorContext value={editor}>
      {children}
      {editing && (
        <PersonForm
          person={editing.person}
          onClose={() => {
            setEditing(null);
          }}
        />
      )}
    </EditorContext>
  );
}
