import type { Person as PersonData } from "./data.ts";

function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

const Person = ({ name, age }: PersonData) => {
  return (
    <article className="person">
      <span className="img initials" aria-hidden="true">
        {initials(name)}
      </span>
      <div>
        <h4>{name}</h4>
        <p>{age} years</p>
      </div>
    </article>
  );
};

export default Person;
