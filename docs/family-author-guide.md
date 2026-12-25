# Drawing a family of modules

Read `docs/assembly-format.md` first. `web/js/families/light-frame-panel.js` and `sill-plates-and-connectors.js` are finished examples. Students will build a real house from these sheets, so an open question is worth more than a plausible answer.

## What you may change

- Your own `web/js/families/<family>.js`. Other people are working in the same checkout, so leave every other file and git alone.
- `library/ichl/house/quotes.json`, only through `python3 scripts/house_quotes.py add "exact words"`.
- If a shared file is wrong or cannot express your module, finish what you can and report the case that shows it.

## How to work

1. Print the solids for your `house.objects` pattern from `library/ichl/house/sh4-members.json`: size, position, outline.
2. Find the rule behind the positions and write the rule. A list of positions copied from the model is not a generator.
3. Search OSE's words with `python3 scripts/house_quotes.py search word word`, several ways, before writing any question. The module's brief is `library/ichl/briefs/<ID>.json`.
4. Run `node scripts/check_family.mjs <family>`, then `node scripts/shoot_family.mjs <family>`, and look at every page. A student should be able to cut and place every piece from the sheet alone.

## Claims

- A fastener, count, spacing, size or build step needs OSE's words about that same thing. A quote about trim does not cover a frame. A quote with a question mark is not an answer.
- Read the lines around a quote before you use it. If the slide shows two ways to do the job, that is a question, not a choice for you to make. If the slide is about another wall or room, ask whether it applies.
- `check_family.mjs` prints `read again` for a claim that shares few words with its quote. It may only be a rewording. Read both and be sure.
- A parameter read from the house model has `source: {model: …}`. Use `{quote: …}` only when the words give that number.
- Whether a bought item arrives assembled is a claim too.

## Questions

Questions go into one queue that OSE's founder answers. Each should be worth that person's minute.

- Ask what a builder needs in order to build safely or buy the right thing. Combine small ones: one question about how the trim is fastened, covering every trim joint, in place of six.
- Make each stand on its own away from the sheet. Name the part and where it is in the house, and give the size when it matters. Ask one thing, answerable in a sentence.
- When OSE's own material disagrees, give both values.
- The framing nail, OSB nailing, joist hangers, Ramset nails, anchors, plywood clips, hurricane ties and garage door size are already asked once for the whole house. Use `ASK` from `web/js/house-questions.js` for them.
- Give `options: ['Yes', 'No (say what)']` when OSE's material points to a likely answer. The materials lists (`house_quotes.py search` prints them as `Seed Eco-Home 4 BOM` and `Master BOM`) name many of the things that were bought.
- If another family already asks the same thing, copy its `ask` and `why` word for word, so it is asked once. `grep -n "ask:" web/js/families/*.js` lists them.

## Modules that overlap

- Two modules made of the same pieces: draw the one that builds them. Draw the other only if its sheet says something the first does not. Otherwise put it in `HELD`, asking whether they are one module.
- Nothing sized anywhere: `HELD`, with the few questions that would let it be drawn.

## Answers OSE has already given

Answers from the question queue are in `library/ichl/house/answers.json`. Cite one like a quote: `quote: 'ask-…'`.

- The garage door opening is 14 ft wide (Marcin Jakubowski, in the question queue, December 2026). The house model shows a framed opening of 193-1/2 in.
