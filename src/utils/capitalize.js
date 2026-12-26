// Capital letter at the start of the text and after every space ("home vegetable" -> "Home Vegetable").
// The rest of each word is left as typed, so "iPhone" or "ABC" are not changed.
export const capWords = (v) => String(v).replace(/(^|\s)(\p{Ll})/gu, (_, sp, ch) => sp + ch.toUpperCase());
