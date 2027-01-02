export interface TextOffsetRange {
  start: number
  end: number
}

interface WordSegment {
  segment: string
  index: number
  end: number
  isWordLike: boolean
}

const SINGLE_CHAR_STOP_WORDS = new Set([
  '的', '了', '着', '过', '在', '和', '与', '及', '或', '从',
  '把', '被', '将', '向', '对', '于', '以', '为', '之', '而',
  '就', '也', '都', '却', '便', '正', '只', '很', '更', '最',
  '不', '没', '无', '是', '有', '这', '那', '他', '她', '它',
  '我', '你', '一', '中', '上', '下', '里', '外', '内', '前', '后',
])

const PAIRED_OPEN_TO_CLOSE: Record<string, string> = {
  '《': '》',
  '「': '」',
  '『': '』',
}

const PAIRED_CLOSE_TO_OPEN: Record<string, string> = {
  '》': '《',
  '」': '「',
  '』': '『',
}

const SENTENCE_OPEN_TO_CLOSE: Record<string, string> = {
  '“': '”',
  '‘': '’',
  '「': '」',
  '『': '』',
  '《': '》',
  '（': '）',
  '(': ')',
  '[': ']',
  '【': '】',
}

const SENTENCE_CLOSE_CHARS = new Set(['”', '’', '」', '』', '》', '）', ')', ']', '】', '"', "'"])
const SENTENCE_OPEN_CHARS = new Set(['“', '‘', '「', '『', '《', '（', '(', '[', '【', '"', "'"])
const SENTENCE_END_RE = /[。！？!?；;\n]/
const TRAILING_PUNCT_RE = /[。！？!?；;…—]/
const HAN_CHAR_RE = /^\p{Script=Han}$/u
const LATIN_WORD_RE = /[A-Za-z0-9_]/
const BOUNDARY_CHAR_RE = /[\s，。！？；：、,.!?;:()[\]{}<>《》「」『』“”‘’"'`~…—–\-+=*/\\|@#$%^&【】（）]/

interface SegmenterPart {
  segment: string
  index: number
  isWordLike?: boolean
}

interface WordSegmenterLike {
  segment(input: string): Iterable<SegmenterPart>
}

interface WordSegmenterCtor {
  new (locale?: string, options?: { granularity?: 'grapheme' | 'word' | 'sentence' }): WordSegmenterLike
}

let cachedWordSegmenter: WordSegmenterLike | null | undefined

function getWordSegmenter(): WordSegmenterLike | null {
  if (cachedWordSegmenter !== undefined) return cachedWordSegmenter
  const intlWithSegmenter = typeof Intl !== 'undefined'
    ? (Intl as unknown as { Segmenter?: WordSegmenterCtor })
    : null
  if (intlWithSegmenter && typeof intlWithSegmenter.Segmenter === 'function') {
    try {
      cachedWordSegmenter = new intlWithSegmenter.Segmenter('zh-CN', { granularity: 'word' })
    } catch {
      cachedWordSegmenter = null
    }
  } else {
    cachedWordSegmenter = null
  }
  return cachedWordSegmenter
}

function normalizeBounds(textLength: number, bounds?: TextOffsetRange): TextOffsetRange {
  const start = bounds ? Math.max(0, Math.min(textLength, bounds.start)) : 0
  const end = bounds ? Math.max(start, Math.min(textLength, bounds.end)) : textLength
  return { start, end }
}

function clampRange(range: TextOffsetRange, bounds: TextOffsetRange): TextOffsetRange | null {
  const start = Math.max(bounds.start, Math.min(range.start, bounds.end))
  const end = Math.max(bounds.start, Math.min(range.end, bounds.end))
  if (end <= start) return null
  return { start, end }
}

function isSingleMergeableHan(seg: WordSegment | undefined): boolean {
  if (!seg || !seg.isWordLike || seg.segment.length !== 1) return false
  return HAN_CHAR_RE.test(seg.segment) && !SINGLE_CHAR_STOP_WORDS.has(seg.segment)
}

function isSelectionBoundaryChar(char: string): boolean {
  return !char || BOUNDARY_CHAR_RE.test(char)
}

function tryPairedBracketSelection(
  text: string,
  index: number,
  bounds: TextOffsetRange,
): TextOffsetRange | null {
  const char = text[index]
  if (!char) return null

  const closeChar = PAIRED_OPEN_TO_CLOSE[char]
  if (closeChar) {
    const searchLimit = Math.min(bounds.end, index + 17)
    for (let i = index + 1; i < searchLimit; i += 1) {
      if (text[i] === '\n') break
      if (text[i] === closeChar) {
        return i > index + 1 ? { start: index + 1, end: i } : null
      }
    }
  }

  const openChar = PAIRED_CLOSE_TO_OPEN[char]
  if (openChar) {
    const searchLimit = Math.max(bounds.start, index - 16)
    for (let i = index - 1; i >= searchLimit; i -= 1) {
      if (text[i] === '\n') break
      if (text[i] === openChar) {
        return index > i + 1 ? { start: i + 1, end: index } : null
      }
    }
  }

  return null
}

function nearestSelectableOffset(text: string, index: number, bounds: TextOffsetRange): number {
  if (!isSelectionBoundaryChar(text[index] || '')) return index
  for (let distance = 1; distance <= 3; distance += 1) {
    const right = index + distance
    if (right < bounds.end && !isSelectionBoundaryChar(text[right] || '')) return right
    const left = index - distance
    if (left >= bounds.start && !isSelectionBoundaryChar(text[left] || '')) return left
  }
  return -1
}

function paragraphWindowAround(
  text: string,
  targetOffset: number,
  bounds: TextOffsetRange,
): TextOffsetRange {
  const maxRadius = 120
  let winStart = Math.max(bounds.start, targetOffset - maxRadius)
  let winEnd = Math.min(bounds.end, targetOffset + maxRadius)

  for (let i = targetOffset - 1; i >= winStart; i -= 1) {
    if (text[i] === '\n') {
      winStart = i + 1
      break
    }
  }
  for (let i = targetOffset; i < winEnd; i += 1) {
    if (text[i] === '\n') {
      winEnd = i
      break
    }
  }
  return { start: winStart, end: winEnd }
}

function fallbackInitialRange(
  text: string,
  targetOffset: number,
  win: TextOffsetRange,
): TextOffsetRange {
  const ch = text[targetOffset] || ''
  if (LATIN_WORD_RE.test(ch)) {
    let start = targetOffset
    let end = targetOffset + 1
    while (start > win.start && LATIN_WORD_RE.test(text[start - 1] || '')) start -= 1
    while (end < win.end && LATIN_WORD_RE.test(text[end] || '')) end += 1
    return { start, end }
  }

  let start = targetOffset
  let end = targetOffset + 1
  while (start > win.start && !isSelectionBoundaryChar(text[start - 1] || '') && targetOffset - start < 1) {
    start -= 1
  }
  while (end < win.end && !isSelectionBoundaryChar(text[end] || '') && end - start < 2) {
    end += 1
  }
  return { start, end }
}

/**
 * Compute an initial smart word/phrase selection range around clickOffset
 * on continuous text (supporting cross-line words) clamped to bounds.
 */
export function computeInitialSelectionRange(
  text: string,
  clickOffset: number,
  bounds?: TextOffsetRange,
): TextOffsetRange | null {
  if (!text) return null
  const safeBounds = normalizeBounds(text.length, bounds)
  if (safeBounds.end <= safeBounds.start) return null

  const clampedClick = Math.max(safeBounds.start, Math.min(clickOffset, safeBounds.end - 1))

  // Clicking on paired book-title / quote brackets selects the inner phrase
  const bracketRange = tryPairedBracketSelection(text, clampedClick, safeBounds)
  if (bracketRange) return clampRange(bracketRange, safeBounds)

  // Snap off ordinary punctuation / whitespace to the nearest word char
  const targetOffset = nearestSelectableOffset(text, clampedClick, safeBounds)
  if (targetOffset < 0) return null

  const win = paragraphWindowAround(text, targetOffset, safeBounds)
  const slice = text.slice(win.start, win.end)
  const localTarget = targetOffset - win.start

  const segmenter = getWordSegmenter()
  if (!segmenter) {
    return clampRange(fallbackInitialRange(text, targetOffset, win), safeBounds)
  }

  const segments: WordSegment[] = []
  let hitIndex = -1
  for (const part of segmenter.segment(slice)) {
    const seg: WordSegment = {
      segment: part.segment,
      index: part.index,
      end: part.index + part.segment.length,
      isWordLike: Boolean(part.isWordLike),
    }
    if (localTarget >= seg.index && localTarget < seg.end) {
      hitIndex = segments.length
    }
    segments.push(seg)
  }

  if (hitIndex < 0) {
    return clampRange(fallbackInitialRange(text, targetOffset, win), safeBounds)
  }

  const hit = segments[hitIndex]
  if (!hit.isWordLike) {
    return clampRange(fallbackInitialRange(text, targetOffset, win), safeBounds)
  }

  // Multi-character dictionary word / Latin word / version token: return exact boundary
  if (hit.segment.length >= 2) {
    return clampRange({ start: win.start + hit.index, end: win.start + hit.end }, safeBounds)
  }

  // Single Han stop-word: keep the single character
  if (!HAN_CHAR_RE.test(hit.segment) || SINGLE_CHAR_STOP_WORDS.has(hit.segment)) {
    return clampRange({ start: win.start + hit.index, end: win.start + hit.end }, safeBounds)
  }

  // Merge adjacent non-stop-word single Han tokens up to 4 characters to recover names / idioms
  let left = hitIndex
  let right = hitIndex
  while (left > 0 && isSingleMergeableHan(segments[left - 1])) left -= 1
  while (right < segments.length - 1 && isSingleMergeableHan(segments[right + 1])) right += 1

  const runLength = right - left + 1
  if (runLength > 4) {
    const maxStart = right - 3
    left = Math.max(left, Math.min(hitIndex - 1, maxStart))
    right = left + 3
  }

  return clampRange(
    {
      start: win.start + segments[left].index,
      end: win.start + segments[right].end,
    },
    safeBounds,
  )
}

function countOpenQuoteDelta(text: string, start: number, end: number): number {
  const stack: string[] = []
  let asciiDoubleCount = 0
  for (let i = start; i < end; i += 1) {
    const ch = text[i]
    if (ch === '"') {
      asciiDoubleCount += 1
      continue
    }
    const closeExpected = SENTENCE_OPEN_TO_CLOSE[ch]
    if (closeExpected) {
      stack.push(closeExpected)
    } else if (stack.length > 0 && stack[stack.length - 1] === ch) {
      stack.pop()
    }
  }
  return stack.length + (asciiDoubleCount % 2)
}

/**
 * Expand selection range to cover the enclosing sentence within bounds,
 * trimming leading dangling close-quotes and absorbing paired trailing close-quotes.
 */
export function computeSentenceSelectionRange(
  text: string,
  current: TextOffsetRange,
  bounds?: TextOffsetRange,
): TextOffsetRange {
  const safeBounds = normalizeBounds(text.length, bounds)
  if (safeBounds.end <= safeBounds.start) return safeBounds

  let start = Math.max(safeBounds.start, Math.min(current.start, safeBounds.end - 1))
  let end = Math.max(start + 1, Math.min(current.end, safeBounds.end))

  // Scan backward to sentence-ending punctuation or newline
  while (start > safeBounds.start && !SENTENCE_END_RE.test(text[start - 1] || '')) {
    start -= 1
  }

  // Skip leading whitespace and dangling closing quotes/brackets
  while (start < end) {
    const ch = text[start] || ''
    if (/\s/.test(ch) || SENTENCE_CLOSE_CHARS.has(ch)) {
      start += 1
    } else {
      break
    }
  }

  // Scan forward to sentence-ending punctuation or newline
  while (end < safeBounds.end && !SENTENCE_END_RE.test(text[end - 1] || '')) {
    end += 1
  }

  // Absorb consecutive trailing sentence punctuation (e.g. ？！, ……)
  while (end < safeBounds.end && TRAILING_PUNCT_RE.test(text[end] || '')) {
    end += 1
  }

  // Absorb matching closing quotes/brackets immediately following the sentence end
  while (end < safeBounds.end && SENTENCE_CLOSE_CHARS.has(text[end] || '')) {
    if (countOpenQuoteDelta(text, start, end) <= 0) break
    end += 1
  }

  // Trim trailing whitespace and unpaired opening quotes/brackets
  while (end > start + 1) {
    const last = text[end - 1] || ''
    if (/\s/.test(last) || (SENTENCE_OPEN_CHARS.has(last) && !SENTENCE_CLOSE_CHARS.has(last))) {
      end -= 1
    } else {
      break
    }
  }

  return {
    start,
    end: Math.max(start + 1, end),
  }
}

/**
 * Expand selection range to cover the enclosing paragraph within bounds,
 * trimming leading and trailing whitespace.
 */
export function computeParagraphSelectionRange(
  text: string,
  current: TextOffsetRange,
  bounds?: TextOffsetRange,
): TextOffsetRange {
  const safeBounds = normalizeBounds(text.length, bounds)
  if (safeBounds.end <= safeBounds.start) return safeBounds

  let start = Math.max(safeBounds.start, Math.min(current.start, safeBounds.end - 1))
  let end = Math.max(start + 1, Math.min(current.end, safeBounds.end))

  while (start > safeBounds.start && (text[start - 1] || '') !== '\n') {
    start -= 1
  }
  while (end < safeBounds.end && (text[end] || '') !== '\n') {
    end += 1
  }
  while (start < end && /\s/.test(text[start] || '')) {
    start += 1
  }
  while (end > start + 1 && /\s/.test(text[end - 1] || '')) {
    end -= 1
  }

  return {
    start,
    end: Math.max(start + 1, end),
  }
}
