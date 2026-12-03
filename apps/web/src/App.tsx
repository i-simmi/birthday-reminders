import { useState } from "react";
import data from "./data.ts";
import List from "./List.tsx";

function App() {
  const [people, setPeople] = useState(data);
  return (
    <main>
      <section className="container">
        <h3>{people.length} birthdays today</h3>
        <List people={people} />
        <button
          type="button"
          onClick={() => {
            setPeople([]);
          }}
          className="btn btn-block"
        >
          Clear all
        </button>
      </section>
    </main>
  );
}

export default App;
