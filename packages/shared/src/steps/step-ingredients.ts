import {
  normalizeIngredientLine,
  parseIngredient,
} from "../ingredients/parse.ts"
import { mentionsIn, type Mention } from "./step-mentions.ts"
import {
  BOTTLED_SAUCES,
  DESCRIPTIVE,
  FRUIT_PARTS,
  GREASING,
  KINDS,
  NEVER_ALONE,
  NOT_THEIR_PRODUCTS,
  PREPARATIONS,
  PRODUCTS,
  SHAPES,
  TOOLS,
} from "./step-words.ts"

/** A word's singular, so "cloves" in a step is the clove of "garlic clove". */
function stem(word: string) {
  if (word.length <= 3 || word.endsWith("ss")) return word
  // Not "leave", which is what a cook does to a dish.
  if (word === "leaves") return "leaf"
  if (word === "halves") return "half"
  if (word.endsWith("ies")) return `${word.slice(0, -3)}y`
  if (/(?:oes|ches|shes|xes)$/.test(word)) return word.slice(0, -2)
  return word.endsWith("s") ? word.slice(0, -1) : word
}

/** Whether a word can name a food: not a describing word, nor a short one. */
const naming = (word: string) => word.length >= 3 && !DESCRIPTIVE.has(word)

/** "Half and half" as one word, so it isn't two halves of something. */
const joinHalves = (text: string) =>
  text.replace(/\bhalf(?:\s+|-)(?:and|&|n)(?:\s+|-)half\b/gi, "halfandhalf")

/**
 * The names a line's food goes by, each as its words: "cornflour /
 * cornstarch" is cornflour or cornstarch, "salt and pepper" is salt and
 * pepper, "large garlic cloves" is garlic clove.
 */
export function foodNames(food: string): string[][] {
  return joinHalves(food.toLowerCase())
    .split(/\s*(?:\/|&|,|\bor\b|\band\b)\s*/)
    .map((part) =>
      part
        .split(/[^a-z]+/)
        .filter(naming)
        .map(stem)
    )
    .filter((words) => words.length > 0)
}

/** A word of a step that can name a food, and where it is in the text. */
type StepWord = {
  raw: string
  stem: string
  start: number
  end: number
  /** Whether it can carry on the name before it: not past a comma or an "and". */
  joined: boolean
  mention: Mention
}

/** A step's words that can name a food, in order. */
function stepWords(text: string): StepWord[] {
  const mentionAt = mentionsIn(text)
  let previous = 0
  return [...text.toLowerCase().matchAll(/[a-z]+/g)]
    .filter((word) => naming(word[0]))
    .map((word) => {
      const between = text.slice(previous, word.index)
      const start = word.index
      const end = start + word[0].length
      previous = end
      return {
        raw: word[0],
        stem: stem(word[0]),
        start,
        end,
        joined: !/[.,;:()/&]|\b(?:and|or)\b/i.test(between),
        mention: mentionAt(start),
      }
    })
}

/** Words for the rest of a section's ingredients: "whisk in everything else". */
const EVERYTHING_ELSE =
  /\b(?:everything else|(?:all )?(?:the )?(?:remaining|other|rest of the) ingredients)\b/i

/** "Orange sauce – Whisk the…": the few words a step starts with, before a dash or colon. */
const LEAD_IN = /^\s*([a-z][a-z ,&'-]{1,40}?)\s*(?:[–—:]|\s-)\s+/i

/** A section's name as compared: "For the Orange sauce:" is "orange sauce". */
const sectionKey = (name: string) =>
  name
    .toLowerCase()
    .replace(/^\s*(?:for|to make)\s+(?:the\s+)?/, "")
    .replace(/[:\s]+$/, "")
    .replace(/\s+/g, " ")
    .trim()

export type StepLine = {
  id: string
  food: string | null
  section?: string | null
  quantity?: number | null
  /** Its unit's id: "tablespoon". */
  unit?: string | null
}

export type RecipeStep = { text: string; section?: string | null }

/** The ingredient section a name is for: "Make the orange sauce" is "orange sauce". */
function sectionFor(
  name: string | null | undefined,
  sections: ReadonlySet<string>
) {
  if (!name) return null
  const key = sectionKey(name)
  for (const section of sections) {
    if (key === section || key.endsWith(` ${section}`)) return section
  }
  return null
}

/**
 * The ingredient section a step is about: the one its own section is
 * named for, or the one its first words name ("Orange sauce – Whisk…"),
 * with those first words when they're what names it.
 */
function stepSection(step: RecipeStep, sections: ReadonlySet<string>) {
  const own = sectionFor(step.section, sections)
  if (own) return { section: own, heading: null }
  const lead = step.text.match(LEAD_IN)
  const named = sectionFor(lead?.[1], sections)
  return { section: named, heading: named ? lead![0] : null }
}

/** The amounts a step gives: "the 2 tablespoons of cornflour" is 2 tablespoons. */
function statedAmounts(text: string) {
  const line = normalizeIngredientLine(text)
  const amounts: { quantity: number; unit: string }[] = []
  for (const number of line.matchAll(/(?<![\d/.,])\d/g)) {
    const { quantity, unitId } = parseIngredient(line.slice(number.index))
    if (quantity !== null && unitId) amounts.push({ quantity, unit: unitId })
  }
  return amounts
}

/**
 * A line's food named in the step's words, from `start`, and how well:
 * a whole name ranks by its length, a food's last word ("the ginger" for
 * grated ginger) like a whole one-word name, and another word of it ("the
 * chicken" for chicken thighs) below that, lowest when the line is only
 * made from it ("the lemon" for lemon juice).
 */
type Match = {
  line: StepLine
  start: number
  length: number
  rank: number
  /** It's called only that: "butter", not "peanut butter" or "brown sugar". */
  plain: boolean
  /** The step says its kind too: "the brown sugar". */
  ofKind: boolean
}

const DETERMINED = /\b(?:the|your|these|those|all|remaining)\s+$/i

/** Whether a word is what the cook does, or the shape of a cut: "chop the herbs", "cut into wedges". */
function isCooksWord(text: string, word: StepWord) {
  const before = text.slice(0, word.start)
  const after = text.slice(word.end)
  if (FRUIT_PARTS.has(word.stem)) {
    if (DETERMINED.test(before)) return false
    return (
      /(?:^|[.;:!?,]\s*)$/.test(before) ||
      /^\s+(?:the|a|an|both|half|each|your|one|\d)/i.test(after)
    )
  }
  if (!SHAPES.has(word.stem)) return false
  if (DETERMINED.test(before)) return false
  const plural = word.raw !== word.stem
  return !plural || /\b(?:in|into|to|as)\b[^.,;]{0,25}$/i.test(before)
}

/** Whether the food is part of a tool's name: "rice cooker". "Butter pan" greases it. */
function isTool(text: string, first: StepWord, last: StepWord) {
  const next = text.slice(last.end).match(/^[\s-]+([a-z]+)/i)?.[1]
  if (!next || !TOOLS.has(next.toLowerCase())) return false
  const greases =
    GREASING.has(first.stem) &&
    /(?:^|[.;:!?]\s*|\band\s+)$/i.test(text.slice(0, first.start))
  return !greases
}

/** Pepper from the mill, which a step seasons with: not a bell pepper. */
function isSeasoningPepper(text: string, word: StepWord) {
  return (
    word.raw === "pepper" &&
    /\b(?:salt\b[\s,]*(?:and|&)?\s*(?:[a-z]+\s+)?|season\b[^.;!?]*)$/i.test(
      text.slice(0, word.start)
    )
  )
}

const VEGETABLE_PEPPER =
  /\b(?:bell|sweet|red|green|yellow|orange)\b.*\bpeppers?\b/i

/** "A paste", "make the sauce": something the recipe makes, by its last word. */
function isMadeHere(text: string, word: StepWord) {
  return (
    PREPARATIONS.has(word.stem) &&
    /\b(?:an?|make|prepare)\s+(?:[a-z]+\s+){0,2}$/i.test(
      text.slice(0, word.start)
    )
  )
}

/** How well one word of a longer name stands for it, or null when it doesn't. */
function partialRank(
  name: readonly string[],
  word: string,
  made: ReadonlySet<string>
) {
  const last = name.at(-1)!
  if (word === last) {
    if (made.has(word)) return null
    const bottled = name.some((part) => BOTTLED_SAUCES.has(part))
    if (word === "sauce" && bottled) return null
    // Cheese is cheddar before it's cream cheese, butter before peanut butter.
    const another = PRODUCTS.has(word) && NOT_THEIR_PRODUCTS.has(name[0]!)
    return another ? 2 : 3
  }
  if (!name.includes(word) || NEVER_ALONE.has(word)) return null
  if (!PRODUCTS.has(last)) return 2
  return NOT_THEIR_PRODUCTS.has(word) ? null : 1
}

/** The words that tell a food's kinds apart, in some text: "brown", "ground". */
const kindsIn = (text: string) =>
  (text.toLowerCase().match(/[a-z]+/g) ?? []).filter((word) => KINDS.has(word))

/**
 * Where each line's food is named in the step's words. What a section
 * makes doesn't stand for a food ending in the same word: in a recipe
 * with an orange sauce, "the sauce" is that sauce, not soy sauce.
 */
function findMatches(
  text: string,
  words: readonly StepWord[],
  lines: readonly StepLine[],
  made: ReadonlySet<string>
) {
  const matches: Match[] = []
  for (const line of lines) {
    if (!line.food) continue
    const kinds = kindsIn(line.food)
    for (const name of foodNames(line.food)) {
      for (let start = 0; start < words.length; start++) {
        const word = words[start]!
        const whole = name.every((part, offset) => {
          const at = words[start + offset]
          return at?.stem === part && (offset === 0 || at.joined)
        })
        const length = whole ? name.length : 1
        const rank = whole ? length * 2 + 1 : partialRank(name, word.stem, made)
        if (rank === null) continue
        if (isTool(text, word, words[start + length - 1]!)) continue
        if (length === 1 && isCooksWord(text, word)) continue
        if (!whole && isMadeHere(text, word)) continue
        if (
          length === 1 &&
          VEGETABLE_PEPPER.test(line.food) &&
          isSeasoningPepper(text, word)
        ) {
          continue
        }

        const before = text
          .slice(0, word.start)
          .match(/(?:[a-z]+[\s-]+){1,2}$/i)?.[0]
        const said = kindsIn(before ?? "")
        matches.push({
          line,
          start,
          length,
          rank,
          plain: whole && kinds.length === 0,
          ofKind: said.some((kind) => kinds.includes(kind)),
        })
      }
    }
  }
  return matches
}

type StepContext = {
  section: string | null
  claimed: ReadonlySet<string>
  amounts: readonly { quantity: number; unit: string }[]
  /** The lines other steps name in full: "sesame oil". */
  namedElsewhere: ReadonlySet<StepLine>
}

/**
 * The lines the step means where its words fit several: the best fit,
 * of the kind it says, then the step's own section's, or else the ones no
 * other step's section claims, then the ones with an amount the step gives,
 * then the one called only that ("butter" before "peanut butter"), then the
 * ones no other step names in full. "Both sugars" is all of them.
 */
function bestFits(
  word: StepWord,
  fits: readonly Match[],
  context: StepContext
) {
  const top = Math.max(...fits.map((fit) => fit.rank))
  let best = fits.filter((fit) => fit.rank === top)

  const keyOf = (line: StepLine) =>
    line.section ? sectionKey(line.section) : null
  const prefer = (keep: (fit: Match) => boolean) => {
    const kept = best.filter(keep)
    if (kept.length > 0) best = kept
  }
  prefer((fit) => fit.ofKind)
  if (context.section) prefer(({ line }) => keyOf(line) === context.section)
  else prefer(({ line }) => !context.claimed.has(keyOf(line) ?? ""))
  prefer(({ line }) =>
    context.amounts.some(
      (amount) =>
        amount.unit === line.unit &&
        Math.abs(amount.quantity - (line.quantity ?? NaN)) < 0.01
    )
  )
  if (word.raw !== "sugars") {
    prefer((fit) => fit.plain)
    prefer(({ line }) => !context.namedElsewhere.has(line))
  }
  return new Set(best.map((fit) => fit.line))
}

/** The preparations the recipe makes, by their last word: its sections', and "make the sauce". */
function preparationsMade(
  sections: ReadonlySet<string>,
  steps: readonly RecipeStep[]
) {
  const names = [...sections, ...steps.map((step) => step.section ?? "")]
  const made = new Set<string>()
  for (const name of names) {
    const word = foodNames(name).at(-1)?.at(-1)
    if (word && PREPARATIONS.has(word)) made.add(word)
  }
  for (const { text } of steps) {
    for (const word of stepWords(text)) {
      const before = text.slice(0, word.start)
      if (
        PREPARATIONS.has(word.stem) &&
        /\b(?:make|prepare)\s+(?:(?:the|a|an|your)\s+)?$/i.test(before)
      ) {
        made.add(word.stem)
      }
    }
  }
  return made
}

/** What a step names, by how it means it. */
type Named = Record<Mention, Set<string>>

/**
 * The ingredients a step uses, by id: "Add the garlic" is the garlic.
 * With the recipe's other steps, a step about one of its sections finds
 * that section's lines among lines for the same food ("the soy sauce" of
 * the sauce, not of the marinade), and "everything else" is the rest of
 * that section. They also tell a food it only mentions from one it uses:
 * "until the onion is soft" doesn't call for the onion an earlier step
 * added. One that no other step uses is shown anyway, rather than never.
 */
export function ingredientsInStep(
  step: string | RecipeStep,
  ingredients: readonly StepLine[],
  steps: readonly RecipeStep[] = []
) {
  const current = typeof step === "string" ? { text: step } : step
  const sections = new Set(
    ingredients.flatMap((line) =>
      line.section ? [sectionKey(line.section)] : []
    )
  )
  const made = preparationsMade(sections, [current, ...steps])
  const claimed = new Set(
    steps.flatMap((other) => stepSection(other, sections).section ?? [])
  )

  const read = (from: RecipeStep) => {
    const { section, heading } = stepSection(from, sections)
    // First words naming the section are its heading, not food it uses.
    const text = joinHalves(
      heading ? from.text.slice(heading.length) : from.text
    )
    const words = stepWords(text)
    const matches = findMatches(text, words, ingredients, made)
    return { section, text, words, matches }
  }
  const index = steps.indexOf(current)
  const at =
    index >= 0 ? index : steps.findIndex(({ text }) => text === current.text)
  const reading = read(current)
  const readings = steps.map((other, i) => (i === at ? reading : read(other)))

  const namesIn = ({ section, text, words, matches }: typeof reading) => {
    const named: Named = {
      used: new Set(),
      excluded: new Set(),
      "already in": new Set(),
      "another step's": new Set(),
    }
    const others = readings.filter((other) => other.matches !== matches)
    const context = {
      section,
      claimed,
      amounts: statedAmounts(text),
      namedElsewhere: new Set(
        others.flatMap((other) =>
          other.matches
            .filter((match) => match.length > 1 || match.ofKind)
            .map((match) => match.line)
        )
      ),
    }
    words.forEach((word, position) => {
      const fits = matches.filter(
        ({ start, length }) => position >= start && position < start + length
      )
      if (fits.length === 0) return
      for (const line of bestFits(word, fits, context)) {
        named[word.mention].add(line.id)
      }
    })
    return named
  }

  const named = namesIn(reading)
  const used = new Set(named.used)
  const usedBy = (others: typeof readings) =>
    new Set(others.flatMap((other) => [...namesIn(other).used]))

  if (named["already in"].size > 0) {
    const earlier = usedBy(readings.slice(0, Math.max(at, 0)))
    for (const id of named["already in"]) if (!earlier.has(id)) used.add(id)
  }
  if (named["another step's"].size > 0) {
    const elsewhere = usedBy(readings.filter((other) => other !== reading))
    for (const id of named["another step's"]) {
      if (!elsewhere.has(id)) used.add(id)
    }
  }

  const { section, text } = reading
  if (section && EVERYTHING_ELSE.test(text)) {
    for (const line of ingredients) {
      const inSection = line.section && sectionKey(line.section) === section
      const leftOut =
        named.excluded.has(line.id) || named["another step's"].has(line.id)
      if (inSection && !leftOut) used.add(line.id)
    }
  }
  return used
}
