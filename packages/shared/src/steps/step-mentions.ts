// Where a step names an ingredient without calling for it: "until the onion
// is soft", "before adding the cheese", "everything except the garlic".

/**
 * How a step names a food: to use it, never to, as one that's in already if
 * an earlier step used it, or as one for another step if another uses it.
 */
export type Mention = "used" | "excluded" | "already in" | "another step's"

const COOKING_VERBS =
  "add(?:ing)?|stir|pour|toss|mix|combine|fold|whisk|beat|sprinkle|drizzle|" +
  "top|season|serve|return|put|place|cook|heat|melt|fry|sauté|saute|simmer|" +
  "reduce|deglaze|spread|garnish|drop|tip|throw|scatter|use|bring|coat|dip|" +
  "finish|blend|brush|rub|squeeze|crack|then"

/** The rest of a clause, up to where the cook does the next thing. */
const REST = String.raw`(?:(?!\b(?:${COOKING_VERBS})\b)[^.,;:!?])*`
/** The same, over the commas of a list: "until the onion, garlic and…". */
const REST_OF_LIST = String.raw`(?:(?!\b(?:${COOKING_VERBS})\b)[^.;:!?])*`
/** What a verb is done to, up to where to or with what. */
const OBJECT = String.raw`(?:(?!\b(?:${COOKING_VERBS}|to|from|with|into|in|over|on|until)\b)[^.,;:!?])*`

const pattern = (source: string) => new RegExp(source, "gi")

// The first that a word falls in says how it's meant.
const CLAUSES: [Mention, RegExp][] = [
  [
    "excluded",
    pattern(
      String.raw`\b(?:except(?:\s+for)?|other than|apart from|aside from|save for|but not)\b[^.;!?]*`
    ),
  ],
  [
    "excluded",
    pattern(
      String.raw`\b(?:instead of|rather than|in place of|(?:don['’]t|do not|never)\s+(?:add|use|include|stir in|put in)(?!\s+(?:all|any more|more|too)\b))\b[^.,;!?]*`
    ),
  ],
  [
    "another step's",
    pattern(
      String.raw`\b(?:before (?:adding|stirring in|you add|you stir in)|without)\b[^.,;!?]*`
    ),
  ],
  [
    "another step's",
    pattern(
      String.raw`\b(?:reserv(?:e|ing)|sav(?:e|ing)|keep(?:ing)?|set(?:ting)? aside)\b[^.;!?]*?\bfor (?:later|garnish|serving|step|topping|the)\b`
    ),
  ],
  ["already in", pattern(String.raw`\buntil\b${REST_OF_LIST}`)],
  [
    "already in",
    pattern(String.raw`\b(?:once|when|while|after|as soon as)\b${REST}`),
  ],
  [
    "already in",
    pattern(
      String.raw`\b(?:remove|transfer|take|lift|move|flip|turn|drain|discard|(?<!\bthe )rest(?! of)|set|return|check|push|scrape|cover)\b${OBJECT}`
    ),
  ],
  ["already in", pattern(String.raw`\b(?:add|put)\b${OBJECT}\bback\b`)],
  // "The flour mixture" is what an earlier step mixed.
  ["already in", pattern(String.raw`\b[a-z]+(?= mixture\b)`)],
]

/** Before a food there's more of to use: "take the remaining butter". */
const MORE =
  /\b(?:remaining|reserved|another|rest of(?: the)?|half(?: of)?(?: the)?)\s+(?:[a-z]+\s+)?$/i

/** How each place in a step's text means the food named there. */
export function mentionsIn(text: string) {
  const clauses = CLAUSES.flatMap(([mention, clause]) =>
    [...text.matchAll(clause)].map((match) => ({
      mention,
      start: match.index,
      end: match.index + match[0].length,
    }))
  )
  return (at: number): Mention => {
    const mention =
      clauses.find(({ start, end }) => at >= start && at < end)?.mention ??
      "used"
    const isMore = mention === "already in" && MORE.test(text.slice(0, at))
    return isMore ? "used" : mention
  }
}
