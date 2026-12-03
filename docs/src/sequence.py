"""Sequence: writing one set of greetings, from the browser through the API to Claude and back."""
from scene import Sequence

s = Sequence("sequence", 1240, 610, "Writing a greeting, end to end", [
    ("Browser", "the app", "input"),
    ("API", "Hono server", "action"),
    ("Claude", "writes the text", "action"),
], margin=60, head_w=240)

s.message(0, 1, 170, "POST /api/greetings: name, age, interests, tone", 1, mono=True)
s.self_call(1, 200, "check the body, the rate limit and the budget", 2)
s.message(1, 2, 256, "settings, and the person as data in a tagged block", 3)
s.message(2, 1, 296, "three variants as JSON, with token counts", 4, reply=True)
s.self_call(1, 326, "check stop reason, count and length", 5)
s.message(1, 0, 382, "variants, their source, and the cost", 6, reply=True)
s.self_call(0, 412, "pick one, edit it, copy, share or make a card", 7)

s.note(20, 478, 1200, 110, [
    "Step 2 fails with 429 (rate limit or daily budget): the browser builds the same templates itself and says why.",
    "Step 4 is a refusal, is cut off, or is not the JSON asked for: the API answers from templates and names the reason.",
    "No network at step 1: the browser builds the templates. No key on the server: steps 3 to 5 are replaced by templates.",
], title="When the text is not the model's")

s.finish("UML sequence for writing a greeting. The browser posts the name to use, the age, the interests and the "
         "chosen tone to the API. The API checks the body, the rate limit and the daily budget, then sends Claude "
         "the settings and the person's details as data in a tagged block, with a JSON schema for the answer. "
         "Claude returns three variants. The API checks the stop reason, the count and the length, and returns the "
         "variants with their source and cost. On any failure the greeting comes from templates instead.")
