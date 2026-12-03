import type { Person as PersonData } from "./data.ts";
import Person from "./Person.tsx";

const List = ({ people }: { people: PersonData[] }) => {
  return (
    <section>
      {people.map((person) => (
        <Person key={person.id} {...person} />
      ))}
    </section>
  );
};

export default List;
