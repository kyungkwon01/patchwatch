// Finds which words changed between an old and a new line of text, so the
// screen can highlight "10" → "15" instead of making you reread two
// paragraphs. Pure functions only.

/** A run of words, marked if it isn't in the other version. */
export interface Segment {
  text: string
  changed: boolean
}

export interface WordDiff {
  /** The old line, with words that were taken out marked. */
  before: Segment[]
  /** The new line, with words that were put in marked. */
  after: Segment[]
  /** Share of words the two lines have in common, from 0 to 1. */
  similarity: number
}

function words(line: string): string[] {
  return line.split(/\s+/).filter(Boolean)
}

/**
 * Compares two lines word by word using the longest common subsequence
 * (LCS): the longest list of words that appears in both lines in the same
 * order, though not always side by side. Words in that list are unchanged;
 * everything else was taken out (old line) or put in (new line).
 *
 * The table is (old words + 1) × (new words + 1). Item text lines are
 * rarely over 60 words, so that's tiny.
 */
export function diffWords(oldLine: string, newLine: string): WordDiff {
  const a = words(oldLine)
  const b = words(newLine)

  // lengths[i][j] = LCS length of a[i..] and b[j..], filled from the end.
  const lengths = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0))
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      lengths[i][j] = a[i] === b[j] ? lengths[i + 1][j + 1] + 1 : Math.max(lengths[i + 1][j], lengths[i][j + 1])
    }
  }

  // Walk the table from the start to mark each word kept or changed.
  const aChanged: boolean[] = []
  const bChanged: boolean[] = []
  let i = 0
  let j = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      aChanged.push(false)
      bChanged.push(false)
      i++
      j++
    } else if (lengths[i + 1][j] >= lengths[i][j + 1]) {
      aChanged.push(true)
      i++
    } else {
      bChanged.push(true)
      j++
    }
  }
  while (i++ < a.length) aChanged.push(true)
  while (j++ < b.length) bChanged.push(true)

  const longest = Math.max(a.length, b.length)
  return {
    before: toSegments(a, aChanged),
    after: toSegments(b, bChanged),
    similarity: longest === 0 ? 1 : lengths[0][0] / longest,
  }
}

/**
 * Joins neighboring words with the same mark into one segment, so
 * "90 seconds" is one highlight rather than two. Segments don't include
 * the space between them: whoever shows them puts one back, outside the
 * highlight, so a highlight never starts or ends with a gap.
 */
function toSegments(list: string[], changed: boolean[]): Segment[] {
  const segments: Segment[] = []
  list.forEach((word, index) => {
    const last = segments.at(-1)
    if (last && last.changed === changed[index]) {
      last.text += ` ${word}`
    } else {
      segments.push({ text: word, changed: changed[index] })
    }
  })
  return segments
}

/**
 * Lines below this share of common words are treated as unrelated: showing
 * which words changed would highlight nearly everything, which is no help.
 */
export const PAIR_THRESHOLD = 0.5

export type EffectChange =
  | { kind: 'reworded'; diff: WordDiff }
  | { kind: 'removed'; line: string }
  | { kind: 'added'; line: string }

/**
 * Matches each old line with the new line most like it, so a reworded line
 * shows as one change with its changed words marked. Old lines without a
 * close enough match were removed; new ones were added. Keeps the old
 * lines' order, with unmatched new lines last.
 */
export function compareEffects(removed: readonly string[], added: readonly string[]): EffectChange[] {
  const unmatched = new Set(added)
  const changes: EffectChange[] = []

  for (const oldLine of removed) {
    let best: { line: string; diff: WordDiff } | null = null
    for (const newLine of unmatched) {
      const diff = diffWords(oldLine, newLine)
      if (diff.similarity >= PAIR_THRESHOLD && (!best || diff.similarity > best.diff.similarity)) {
        best = { line: newLine, diff }
      }
    }
    if (best) {
      unmatched.delete(best.line)
      changes.push({ kind: 'reworded', diff: best.diff })
    } else {
      changes.push({ kind: 'removed', line: oldLine })
    }
  }

  for (const line of unmatched) changes.push({ kind: 'added', line })
  return changes
}
