// The words that tell an ingredient a step uses from the same word meaning
// something else: a tool, what the cook does, or something the recipe makes.

const list = (words: string) => new Set(words.split(" "))

/** Words that describe an ingredient, or how much of it, rather than name it. */
export const DESCRIPTIVE = list(
  "all purpose fresh large small medium extra virgin chopped minced diced " +
    "sliced ground whole dried finely roughly thinly freshly packed softened " +
    "melted cold warm room temperature boneless skinless optional divided " +
    "plus more less for serving taste and the into pieces piece about natural " +
    "can cans tin tins jar jars pack packet bunch handful pinch heaped level " +
    "good few some red green yellow white black brown light dark"
)

/** The describing words that tell two of a food apart: "brown sugar", "ground ginger". */
export const KINDS = list(
  "red green yellow white black brown light dark ground dried whole"
)

/** What a recipe makes, as a section of it: "Orange sauce", "For the glaze". */
export const PREPARATIONS = list(
  "sauce dressing marinade glaze batter dough filling topping coating " +
    "crust rub frosting icing gravy syrup mixture mix paste seasoning"
)

/** Sauces a step names in full: "the sauce" is the one being cooked, not these. */
export const BOTTLED_SAUCES = list(
  "soy fish oyster hot worcestershire hoisin chili chilli sriracha tabasco"
)

/**
 * Words that are never a food without the rest of its name: "baking" is a
 * baking sheet as often as baking soda, and "the cake" isn't cake flour.
 */
export const NEVER_ALONE = list(
  "baking cooking dry hot heavy double single sour sweet kosher sea table " +
    "crushed shredded grated rolled unsalted salted smoked toasted roasted " +
    "frozen canned peeled cooked uncooked raw ripe boiling instant active " +
    "quick low high fat free sodium reduced unsweetened sweetened condensed " +
    "evaporated plain granulated powdered caster confectioner superfine self " +
    "raising rising half vegetable cake bread pizza taco burger sandwich " +
    "salad steak pie cookie pastry soup stir fry"
)

/** What's made from another food, and isn't it: chicken stock, rice vinegar. */
export const PRODUCTS = list(
  "stock broth bouillon cube sauce seasoning rub powder gravy fat dripping " +
    "base soup oil vinegar flour starch paste noodle butter cheese juice milk"
)

/** Foods that, in a step, aren't the product named after them. */
export const NOT_THEIR_PRODUCTS = list(
  "chicken beef pork turkey lamb fish seafood oyster shrimp bone pasta rice " +
    "egg corn cream butter peanut"
)

/** Shapes and cuts that are also what the cook does: "the chops", but "chop the". */
export const SHAPES = list(
  "chop roast mince cube roll slice stick sheet wedge strip half shell stalk " +
    "head sprig ring round ball"
)

/** Parts of a fruit that are also what the cook does to one: "juice the lemon". */
export const FRUIT_PARTS = list("juice zest peel")

/** What makes the food before it a tool, or only its water: "rice cooker". */
export const TOOLS = list(
  "pan pans pot pots bowl bowls dish dishes sheet sheets tray trays tin tins " +
    "knife cooker press masher mill grinder grater cloth towel towels bath " +
    "rack machine maker cutter spoon paper skillet board water"
)

/** Foods that are also a verb for greasing: "butter pan". */
export const GREASING = list("butter oil flour")
