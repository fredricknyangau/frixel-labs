---
slug: json-your-code-validates
title: JSON your code validates
estimated_minutes: 35
outcomes:
  - Ask a model for JSON with an exact shape, including a defined reply for input it cannot handle
  - Validate model output in TypeScript, rejecting wrong types, missing or extra fields and bad values, and fail safely
prerequisites_text:
  - "Optional: Node.js 22 or later to run the examples. Their real output is shown"
requires: [acceptance-criteria-before-code]
review_status: draft
competencies:
  - { slug: structured-output, outcomes: [0, 1] }
summary: |
  - When a model's output feeds your code, it is **untrusted input**, exactly like a form field.
  - In the prompt, give the **exact shape**: field names, types and formats, plus a defined reply for input it cannot handle.
  - In code, **parse, then validate**: real JSON, an object, only the expected fields, the right types, sensible values.
  - On failure, **fail safely**: return a clear error, never crash, and never store a half-checked value.
  - "The model usually returns valid JSON" is not a guarantee. Every response is checked.
next_step: |
  Next: **A test set for your prompt**. Measure how often the prompt gets it right, and catch it when a change makes things worse.
quiz:
  pass_mark: 80
  shuffle: true
  questions:
    - type: single_choice
      prompt: 'Your prompt says "return JSON with ref, amountKes and date". The model replies `Here is the JSON you asked for: {...}`. What should your code do?'
      options:
        - { text: "Reject it with a clear error, because the reply is not valid JSON", correct: true }
        - { text: "Cut out everything before the first `{` and carry on", why: "Guessing at repairs hides problems. The next reply may break your repair in a different way." }
        - { text: "Store the text as it is and fix it later", why: "Unvalidated data in the database is much harder to clean up than a rejected reply." }
      hint: "Is the whole reply valid JSON?"
      explanation: The contract was JSON only. Anything else is rejected with a clear error. If it happens often, fix the prompt and measure it with a test set.
      section: parse-then-validate
      outcomes: [1]
    - type: true_false
      prompt: 'If the TypeScript type says `amountKes: number`, the parsed model output is guaranteed to contain a number.'
      answer: false
      feedback_true: "`JSON.parse` returns whatever the text contains, and the type annotation is removed before the code runs. Only a runtime check can confirm it is a number."
      hint: "Does a TypeScript type exist when the code runs?"
      explanation: Types describe what you expect. They check nothing at runtime. The validator is what confirms it.
      section: parse-then-validate
      outcomes: [1]
    - type: debug_scenario
      prompt: |-
        Your validator returns this for one model reply:

        ```text
        {"ok":false,"errors":["unexpected field \"phone\""]}
        ```

        The reply had the right ref, amount and date. Why is rejecting it correct?
      options:
        - { text: "The model added a field you did not ask for (a customer's phone number). Accepting extra fields lets data you never meant to store slip in", correct: true }
        - { text: "It is not correct. Extra fields are harmless", why: "Here the extra field is personal data the feature has no reason to keep. Silently accepting extras is how that ends up in logs and databases." }
        - { text: "Phone numbers are never valid JSON", why: "The JSON was valid. The rule broken is \"only the expected fields\"." }
        - { text: "The amount must have been wrong", why: "The error lists only the unexpected field. The amount passed its check." }
      hint: "What does the error say, and what would happen if you stored the whole object?"
      explanation: Allowing only the fields you defined keeps the contract tight and stops unwanted personal data getting stored. Module 05 returns to this as data minimisation.
      section: worked-example-a-payment-from-a-pasted-sms
      outcomes: [1]
    - type: single_choice
      prompt: A treasurer pastes a WhatsApp chat message that is not a payment at all. What should a good prompt make the model return?
      options:
        - { text: "A defined reply such as {\"error\": \"not_a_payment\"} that your code can recognise", correct: true }
        - { text: "Its best guess at a payment", why: "A guessed payment would be recorded as real money. The defined reply lets your code refuse it." }
        - { text: "An empty response", why: "An empty response is ambiguous: did the call fail, or was it not a payment? A defined reply removes the doubt." }
      hint: "How would your code tell \"not a payment\" apart from \"the call failed\"?"
      explanation: Give the model an allowed way to say "this is not a payment", in a format your code checks for exactly. Otherwise it is pushed to invent an answer.
      section: ask-for-an-exact-shape
      outcomes: [0]
    - type: explain_why
      prompt: In your own words, why is it safer to reject a reply your validator does not accept than to try to repair it?
      hint: "Think about what a repair assumes about the reply."
      explanation: A repair guesses what the model meant, and a wrong guess becomes stored data, such as a wrong amount. Rejecting keeps bad data out, gives a clear error, and shows you how often the prompt fails, which you can then measure and improve.
      section: fail-safely
      outcomes: [1]
---
## Ask for an exact shape

::: retrieval Think first
You ask a colleague to "send me the payment details". What might you get back?

---

Almost anything: a sentence, a screenshot, a forwarded SMS. If a program has to read the reply, you must say exactly what shape it takes.
:::

When code reads a model's reply, the prompt has to specify the reply exactly:

1. **Only JSON.** No sentence before or after.
2. **Every field**, with its type and format: `ref` (10 capital letters or digits), `amountKes` (a whole number of shillings), `date` (`YYYY-MM-DD`).
3. **No other fields.**
4. **A defined reply for input it cannot handle**, for example `{"error": "not_a_payment"}`.

The fourth point matters most. Without an allowed way to say "this is not a payment", a model tends to produce a payment anyway.

::: margin Personal data stays out
Ask only for the fields the feature needs. A confirmation SMS also contains a name, a phone number and often a balance. If you do not ask for them, and your validator rejects them, they never reach your database.
:::

## Parse, then validate

::: retrieval Think first
A model reply is valid JSON. Name two ways it could still be wrong for your code.

---

For example: a field with the wrong type (`"1,500.00"` instead of `1500`), a date in another format, a missing field, or an extra field you did not ask for.
:::

Model output is **untrusted input**, like a form field. Check it in two steps:

1. **Parse.** Is it valid JSON at all, and is it an object?
2. **Validate.** Only the expected fields, each with the right type and a sensible value.

TypeScript types do not do this. They disappear when the code runs (you saw that in module 01). You need a check that runs. Schema-validation libraries exist for this. Here you write it by hand once, so you know exactly what such a library does. Module 04 covers checking a package before you install it.

## Worked example: a payment from a pasted SMS

*Run with Node.js 22. The four replies are examples of what a model might return. They are invented, and so is every reference in them.*

A treasurer pastes an M-Pesa confirmation, and a model turns it into JSON. This validator decides whether to accept the reply:

```ts
type Payment = { ref: string; amountKes: number; date: string };

type Result = { ok: true; value: Payment } | { ok: false; errors: string[] };

export function parsePayment(text: string): Result {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, errors: ["not valid JSON"] };
  }
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    return { ok: false, errors: ["expected a JSON object"] };
  }
  const d = data as Record<string, unknown>;
  const errors: string[] = [];
  const allowed = ["ref", "amountKes", "date"];
  for (const key of Object.keys(d)) if (!allowed.includes(key)) errors.push(`unexpected field "${key}"`);
  if (typeof d.ref !== "string" || !/^[A-Z0-9]{10}$/.test(d.ref)) errors.push("ref must be 10 capital letters or digits");
  if (!Number.isInteger(d.amountKes) || (d.amountKes as number) <= 0) errors.push("amountKes must be a positive whole number");
  if (typeof d.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(d.date) || Number.isNaN(Date.parse(d.date))) errors.push("date must be YYYY-MM-DD");
  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: { ref: d.ref as string, amountKes: d.amountKes as number, date: d.date as string } };
}
```

Four replies a model might give:

```ts
const outputs = [
  '{"ref": "SKA1B2C3D4", "amountKes": 1500, "date": "2026-11-14"}',
  '{"ref": "SKA1B2C3D4", "amountKes": "1,500.00", "date": "14/11/26"}',
  'Here is the JSON you asked for: {"ref": "SKA1B2C3D4", "amountKes": 1500, "date": "2026-11-14"}',
  '{"ref": "SKA1B2C3D4", "amountKes": 1500, "date": "2026-11-14", "phone": "0712345678"}',
];
for (const o of outputs) console.log(JSON.stringify(parsePayment(o)));
```

```text
{"ok":true,"value":{"ref":"SKA1B2C3D4","amountKes":1500,"date":"2026-11-14"}}
{"ok":false,"errors":["amountKes must be a positive whole number","date must be YYYY-MM-DD"]}
{"ok":false,"errors":["not valid JSON"]}
{"ok":false,"errors":["unexpected field \"phone\""]}
```

Only the first reply is accepted. The second copied the SMS's formats instead of converting them. The third wrapped the JSON in a sentence. The fourth added a phone number nobody asked for.

## Fail safely

::: retrieval Think first
Your validator rejects a reply. What should the treasurer see, and what should be stored?

---

A clear message, such as "We could not read that confirmation. Please check it or enter it by hand." Nothing is stored. A rejected reply never becomes a half-checked record.
:::

When validation fails:

- **Return a clear error**, not a crash or a stack trace.
- **Store nothing** from the rejected reply.
- **Do not repair it by guessing** (cutting off the text before `{`, or converting `"1,500.00"` yourself). A wrong guess becomes wrong money in the database.
- **Count failures.** If a kind of failure keeps happening, fix the prompt and measure it. That is the next lesson.

## Try it

::: checkpoint Try it
Write the exact-shape prompt for one AI feature of your capstone, or use the SMS example. Run the validator above (or your own) on five replies from any AI assistant, including one where you paste something that is not a payment. Record which replies were accepted and why the others were rejected, and add an AI-use log entry.
:::

::: project milestone=design
If your capstone has an AI feature, its design must name the exact output shape, the "cannot handle" reply and where the validator runs. Reviewers will paste in something unexpected during your defence.
:::
