import test from "node:test";
import assert from "node:assert/strict";
import { demo, docs, match } from "./app/model";
import { render } from "./app/api/documents";
test("high score preserves eligibility checks", () => {
  const { jobs, profile } = demo();
  const m = match(jobs[0], profile);
  assert(m.score >= 90);
  assert(m.flags.includes("Check work eligibility"));
  assert(
    match({ ...jobs[0], required: "C++" }, profile).flags.some((x) =>
      x.includes("C++"),
    ),
  );
});
for (const pdf of [true, false])
  test(pdf ? "PDF round trip" : "DOCX round trip", async () => {
    const { jobs, profile } = demo();
    for (const text of Object.values(docs(jobs[6], profile)))
      assert((await render(text, pdf)).length > 500);
  });
import { grounded } from "./app/api/ai";
test("discard unsupported AI evidence", () => {
  assert.deepEqual(
    grounded(
      { skills: "Python, Docker", projects: "Made up project" },
      "I use Python.",
    ),
    { skills: "Python", projects: "" },
  );
});
