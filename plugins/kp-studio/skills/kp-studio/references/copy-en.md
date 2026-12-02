# Copy in English

Default style: plain American business English. Direct, specific, warm without being chummy. The reader is a decision-maker who skims, then rereads the price.

## Voice

- **You-first.** Lead with the client's problem and what they get. "You'll know by March whether the private-home market pays off."
- **Active voice, first person.** "I'll interview 12–15 buyers." Use "we" only for a real team, and then use it everywhere.
- **Short sentences.** Average under 18 words. One idea per sentence.
- **Contractions are fine** (you'll, we're, it's). They read as confident, not casual.
- **Specific over impressive.** Numbers, dates, names, deliverables. "A 20-page report with prices from 9 competitors" beats "in-depth market analysis."
- **Honest gaps.** Mark unknowns as `[NEED: …]` and ask. Name risks before the reader does.

## Words we don't use

| Avoid | Write |
|---|---|
| leverage, utilize | use |
| synergy, holistic, end-to-end | say what's connected to what |
| cutting-edge, best-in-class, world-class, state-of-the-art | the fact that makes it good |
| seamless, robust, scalable (as filler) | what actually happens |
| unlock, elevate, empower, supercharge, transform | the concrete change |
| delve, navigate (the landscape), journey | look at, work through, process |
| game-changer, next-level | delete |
| solutions | the thing itself: website, ad campaign, report |
| reach out | write, call, email |
| very, really, truly, incredibly, extremely | delete or replace with a number |

## Patterns that read as AI or hype

1. **"Not X, but Y" / "It's not just X, it's Y."** Say what it is.
2. **Triplets for rhythm.** "Fast, reliable, affordable." Keep the one you can prove.
3. **Rhetorical questions as headlines.** "Want more customers?" Only the final call to action may ask, and it should be concrete: "Start in January?"
4. **Em-dash chains.** One em dash per paragraph at most. American style: no spaces around it (word—word).
5. **Throat-clearing.** "Let's dive in," "It's important to note," "In today's fast-paced world." Cut.
6. **Exclamation points.** None.
7. **Guaranteed outcomes you don't control.** "Double your sales." Say what you'll do and how you'll measure it.

## Mechanics

- American spelling: color, organize, analyze, center.
- Sentence-case headings. Pick one ending style (period or none) and keep it.
- Oxford comma.
- Numerals for all numbers in data; spell out one through nine only in running prose if you prefer, but be consistent.
- Money: $28,000 or $28K in tight spaces. Ranges with an en dash: $24K–$32K, Jan–Jun. The calculator writes sums this way when the page has `<html lang="en">` and `#kp-data` sets `"currency": "$"` with no `unit` (values stay in thousands: 28 becomes $28,000). Interface labels are English on such a page; override any of them with `"labels"` in `#kp-data` (see `structure.md`).
- Dates: January 2027, Jan 15. No ordinals (not "15th").

## Block recipes

- **Hero:** two short lines. Line 1 names the client's goal; line 2 names your first step. Under 8 words each.
- **Section lead:** one or two sentences, under 25 words.
- **Stage card:** what you'll do (verbs), what they'll receive (nouns), duration, price. Under 40 words.
- **Payment:** always an amount and a date: "$7,500 by Dec 28, after launch." In `#kp-data` the date goes in the payment's `date` key.
- **One fact, one home.** The price lives in three places (hero, summary, pricing); every other fact appears once, where the reader looks for it, and is referenced elsewhere. `qa.py` warns when a number with a unit or a 3–5-word phrase shows up four times or more.
- **Next step:** one question, one button, one date. "Start in January? Reply and I'll send the contract for stage one."

For a portfolio, drop the pitch: projects, links, what you personally did, results, an honest note on what you haven't done yet, and one contact.

## Five-pass optimizer

1. **Facts** checked against the brief and sources, and against each other: one date for handing over the code, one duration per stage in the text and on the chart.
2. **Words** from the list above replaced.
3. **Cut** every sentence that teaches the reader nothing new. Aim for a third shorter than the draft; `qa.py` prints the word count and warns above the target for the preset.
4. **Rhythm:** mix short and medium sentences; one clause per sentence where possible.
5. **Read it aloud** as the client would. Rewrite where you stumble.

Then run `python3 scripts/qa.py <kp-folder> --lang en`.

## Custom style

If the person asks for a specific voice ("more formal, for a bank," "like our CEO writes," a sample text), record two or three do/don't examples in the brief. Style changes vocabulary and sentence length. It never overrides honesty or the banned-pattern list.

## Russian client, English page

If the client is Russian-speaking but asked for English, keep the American style above; don't translate Russian sentence structure word for word. Long noun chains and passive voice ("the analysis of the effectiveness of…") should become verbs ("we'll check how well…").
