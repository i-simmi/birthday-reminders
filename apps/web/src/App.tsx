import { AppDataProvider, useAppData } from "./app/data.tsx";
import { PersonEditorProvider } from "./app/editor.tsx";
import { Link, useRoute } from "./app/router.tsx";
import { Shell } from "./app/Shell.tsx";
import { ToastProvider } from "./app/toasts.tsx";
import { useReminderChecks } from "./reminders/useReminderChecks.ts";
import { EmptyState } from "./components/EmptyState.tsx";
import { CalendarView } from "./views/CalendarView.tsx";
import { PeopleView } from "./views/PeopleView.tsx";
import { PersonView } from "./views/PersonView.tsx";
import { SettingsView } from "./views/SettingsView.tsx";
import { TodayView } from "./views/TodayView.tsx";
import { UpcomingView } from "./views/UpcomingView.tsx";

function NotFound() {
  return (
    <>
      <h1 tabIndex={-1} className="visually-hidden">
        Page not found
      </h1>
      <EmptyState
        art="search"
        title="There is no page here"
        actions={
          <Link href="/" className="btn btn--primary">
            Go to Today
          </Link>
        }
      >
        The address may be mistyped, or the person it pointed to was removed.
      </EmptyState>
    </>
  );
}

function CurrentView() {
  const route = useRoute();
  const { people } = useAppData();
  useReminderChecks();
  switch (route.view) {
    case "person": {
      const person = people.find((candidate) => candidate.id === route.id);
      if (!person) break;
      return (
        <Shell title={person.name}>
          <PersonView key={person.id} person={person} tab={route.tab} />
        </Shell>
      );
    }
    case "today":
      return (
        <Shell title="Today">
          <TodayView />
        </Shell>
      );
    case "upcoming":
      return (
        <Shell title="Upcoming">
          <UpcomingView />
        </Shell>
      );
    case "calendar":
      return (
        <Shell title="Calendar">
          <CalendarView />
        </Shell>
      );
    case "people":
      return (
        <Shell title="All people">
          <PeopleView />
        </Shell>
      );
    case "settings":
      return (
        <Shell title="Settings">
          <SettingsView />
        </Shell>
      );
    default:
      break;
  }
  return (
    <Shell title="Page not found">
      <NotFound />
    </Shell>
  );
}

export default function App({ databaseName }: { databaseName?: string }) {
  return (
    <ToastProvider>
      <AppDataProvider {...(databaseName === undefined ? {} : { databaseName })}>
        <PersonEditorProvider>
          <CurrentView />
        </PersonEditorProvider>
      </AppDataProvider>
    </ToastProvider>
  );
}
