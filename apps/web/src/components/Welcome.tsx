import { useToday } from "../app/clock.tsx";
import { useAppData } from "../app/data.tsx";
import { usePersonEditor } from "../app/editor.tsx";
import { useToast } from "../app/toasts.tsx";
import { demoPeople } from "../people/demo.ts";
import { EmptyState } from "./EmptyState.tsx";
import { Icon } from "./Icon.tsx";

/** What every view shows before anyone has been added: add the first person, or load the demo list. */
export function Welcome() {
  const { importPeople } = useAppData();
  const editor = usePersonEditor();
  const today = useToday();
  const toast = useToast();

  return (
    <EmptyState
      art="balloons"
      title="Your list is empty"
      actions={
        <>
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => {
              editor.open();
            }}
          >
            <Icon name="plus" /> Add your first person
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              void importPeople(demoPeople(today), "merge").then(() => {
                toast("Demo people loaded");
              });
            }}
          >
            Load demo people
          </button>
        </>
      }
    >
      Add the people whose birthdays you want to remember, or load a made-up list to look around first.
    </EmptyState>
  );
}
