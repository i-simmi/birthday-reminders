import { isMilestone } from "@birthday/dates";
import type { GreetingRequest } from "@birthday/shared";
import { PHRASES, RELATION_LINES } from "./phrases.ts";

function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? "");
}

function compose(request: GreetingRequest, turn: number): string {
  const phrases = PHRASES[request.language][request.tone];
  const pick = (list: readonly string[], offset = 0) => list[(turn + offset) % list.length] ?? "";

  const interest =
    request.interests.length > 0 ? request.interests[turn % request.interests.length] : undefined;
  const { turning, relationship } = request;
  // A newborn "turning 0" gets no age line.
  const ageLine = turning ? pick(isMilestone(turning) ? phrases.milestone : phrases.age) : undefined;
  const interestLine = interest ? pick(phrases.interest) : undefined;
  const relationLine =
    relationship !== "other" && (request.tone === "warm" || request.tone === "formal")
      ? RELATION_LINES[request.language][request.tone === "formal" ? "formal" : "informal"][relationship]
      : undefined;

  const sentences = [pick(phrases.openers)];
  if (request.length === "short") {
    // A text message opener already carries the wish; other tones need one sentence more.
    if (request.tone !== "text") sentences.push(pick(phrases.wishes));
  } else if (request.length === "medium") {
    sentences.push(pick(phrases.wishes));
    // One personal line: alternate between age and interest across variants when both are known.
    const personal = turn % 2 === 0 ? (ageLine ?? interestLine) : (interestLine ?? ageLine);
    if (personal) sentences.push(personal);
  } else {
    sentences.push(pick(phrases.wishes));
    for (const line of [ageLine, interestLine, relationLine]) if (line) sentences.push(line);
    sentences.push(pick(phrases.closers));
  }

  return fill(sentences.join(" "), {
    name: request.name,
    age: String(turning ?? ""),
    interest: interest ?? "",
  });
}

/**
 * Greetings built from fixed sentences, for when there is no key, no network, or the model's answer
 * could not be used. Same request in, same text out: `variation` is the only thing that changes the
 * pick, and anything listed in `avoid` is skipped so "regenerate" gives a different one.
 */
export function templateGreetings(request: GreetingRequest): string[] {
  const variants: string[] = [];
  // The opener cycle is three long and the other lists are two or three, so six turns cover every combination.
  for (
    let turn = request.variation;
    variants.length < request.count && turn < request.variation + 12;
    turn++
  ) {
    const text = compose(request, turn);
    if (!request.avoid.includes(text) && !variants.includes(text)) variants.push(text);
  }
  // Every option is on screen already; a repeat is better than an empty answer.
  if (variants.length === 0) variants.push(compose(request, request.variation));
  return variants;
}
