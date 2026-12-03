export interface Person {
  id: number;
  name: string;
  age: number;
}

// Made-up people. The course's sample photos are gone; each person gets an initials avatar instead.
const people: Person[] = [
  { id: 1, name: "Mira Solanki", age: 33 },
  { id: 2, name: "Tomas Rivera", age: 12 },
  { id: 3, name: "Kofi Mensah", age: 10 },
  { id: 4, name: "Elodie Marchand", age: 34 },
  { id: 5, name: "Hana Sato", age: 3 },
];

export default people;
