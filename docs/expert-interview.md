# Expert interviews for module briefs

A module brief records what is known about one housing module: what it is, its pieces, dimensions, joints, build order and the rest of the facts a contributor needs before starting its drawings and instructions. Every statement in it carries its source: the exact words quoted from a wiki page or build deck, or the words of a named person on a date.

The interview fills the brief from the people who built the houses. It asks only what the wiki does not already say, in order of what blocks contributors most.

## Two ways to answer

**On the workshop.** Open `/extract.html` on the workshop and sign in. Pick a family or module. The page shows what is already written down and asks the open questions one at a time. Type or dictate each answer. Skip or park any question.

**In ChatGPT or Claude, by voice.** Copy the module's interview text from the page (or ask the operator for it) and paste it into a new chat. Turn on voice mode on a phone or laptop and talk. The assistant asks about twelve questions, one at a time, tells you where you are, and sums up every three or four answers. Say "skip", "park" or "pause" at any point. It does not design or solve anything; ideas go to a parking lot. When you say "done", it prints one block of text that starts with `OSE-BRIEF-ANSWERS/1` and ends with `END`. A sitting should take 10 to 15 minutes. If questions remain, the text says how many, and a fresh copy from the page picks up where you stopped.

## Bringing portable answers back

Copy the whole block, or the whole reply around it, and paste it into the import box on the module's page. The importer ignores the chat around the block and reports anything it could not use, such as a question that is no longer open.

An operator can import the same block from a file:

```sh
python3 scripts/brief_packet.py make ICHL-016 > interview.txt
python3 scripts/brief_packet.py apply ICHL-016 answers.txt --by "Marcin Jakubowski"
```

Add `--draft` when the answers come from a contributor rather than a reviewer.

## What happens to an answer

Each answer is kept word for word, with the name of the signed-in person and the date it was recorded. The name on the page or the `--by` flag is used, not the name typed inside the block.

A statement has one of three standings:

- **Sourced**: quoted from a wiki page or build deck, with a link to it. The quote was checked word for word against the text that was read, and a statement may not give a number its quote does not.
- **Expert**: said by a reviewer such as the designer of the module.
- **Draft**: said by a contributor. It waits for a reviewer, who confirms it, corrects it or withdraws it.

If you say a written statement is wrong, the correction is recorded as your own statement on that field, next to the one you disputed. A reviewer withdraws the wrong one on the workshop page.

## Families first, then modules

Many modules share most of their facts. A family brief, such as light-frame panels, holds what the members share: fasteners, tools, what a designer may change, why it is built that way. Answer the family first. Each member module then shows those facts as "from the family" and asks only what is particular to it.

## When a brief is ready

A brief is ready for contributors when the eight first-priority facts are settled: what it is, where it starts and stops, the best source, the versions we build, the pieces, the dimensions that matter, what fastens to what, and the build order. No first-priority conflict between sources may be open. Settled means sourced, said by a reviewer, or a draft a reviewer has confirmed. The remaining fields can be filled while contributors work.

## Where the sourced statements came from

In December 2026 the wiki pages and build decks linked from the module registry were read once, and the facts found were written to `library/ichl/briefs/extracted/`, one file per module or family. Each statement there names its source and the exact quote it rests on. A second reader then compared every statement with its quote and withdrew or corrected those that said more than the quote did. A withdrawn row stays in its file with a `drop` note saying why.

The briefs in `library/ichl/briefs/` are built from those files:

```
python3 scripts/brief_corpus.py fetch      # read the source text into reports/brief-corpus
python3 scripts/brief_prefill.py apply library/ichl/briefs/extracted/*.json
```

`apply` accepts a statement only if its quote is found word for word in the source text and the statement gives no number the quote lacks.

Two independent checks of random samples measured the result. Before the second reading, 78 of 120 statements were fully supported by their quote and 10 said more than it or misread it. After it, 110 of 120 were fully supported, 2 said more than their quote and none misread it; the 10 named in that check were then withdrawn. Of 40 sampled questions where sources differ, 30 were fit to ask after the second reading and 9 were not; those 9 were withdrawn, so expect about one in five of the rest to need "set aside". Treat a sourced statement as a quotation with a summary, and read the quote when it matters.

Only briefs nobody has answered yet should be rebuilt this way. Once an expert has answered, the workshop keeps its own copy of that brief.
