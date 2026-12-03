import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import App from "../src/App.tsx";

it("lists the people and empties the list on clear all", async () => {
  render(<App />);
  expect(screen.getByRole("heading", { name: "5 birthdays today" })).toBeTruthy();
  expect(screen.getByText("Mira Solanki")).toBeTruthy();

  await userEvent.click(screen.getByRole("button", { name: "Clear all" }));

  expect(screen.getByRole("heading", { name: "0 birthdays today" })).toBeTruthy();
  expect(screen.queryByText("Mira Solanki")).toBeNull();
});
