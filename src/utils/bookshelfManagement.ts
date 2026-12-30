import { normalizeTags, type ReadingStatus } from './bookMetadata'

export type BookshelfTagMatchMode = 'all' | 'any'

export interface BookshelfTagCount {
  tag: string
  count: number
}

export interface BookshelfSeriesCount {
  series: string
  count: number
}

export interface BookshelfFilterBook {
  title?: string | null
  author?: string | null
  tags?: string[] | null
  series?: string | null
  readingStatus?: ReadingStatus | string | null
}

export interface BookshelfFilters {
  query?: string
  tag?: string
  tags?: string[]
  tagMatchMode?: BookshelfTagMatchMode
  series?: string
  status?: string
}

export type DuplicateMatchType = 'exact_content' | 'same_title_author'

export interface DuplicateCandidate {
  key: string
  title?: string | null
  author?: string | null
  contentSha256?: string | null
}

const normalizeSearch = (value: unknown) => String(value || '').trim().toLocaleLowerCase()

export function matchesBookshelfFilters(book: BookshelfFilterBook, filters: BookshelfFilters): boolean {
  const query = normalizeSearch(filters.query)
  const bookTags = normalizeTags(book.tags)
  const queryMatches = !query
    || normalizeSearch(book.title).includes(query)
    || normalizeSearch(book.author).includes(query)
    || bookTags.some(tag => normalizeSearch(tag).includes(query))

  const selectedTags = filters.tags && filters.tags.length > 0
    ? normalizeTags(filters.tags)
    : (filters.tag ? normalizeTags([filters.tag]) : [])

  let tagMatches = true
  if (selectedTags.length > 0) {
    const tagSet = new Set(bookTags)
    tagMatches = filters.tagMatchMode === 'any'
      ? selectedTags.some(tag => tagSet.has(tag))
      : selectedTags.every(tag => tagSet.has(tag))
  }

  const seriesMatches = !filters.series || String(book.series || '') === filters.series
  const statusMatches = !filters.status || String(book.readingStatus || '') === filters.status
  return queryMatches && tagMatches && seriesMatches && statusMatches
}

export function collectTagCounts(books: BookshelfFilterBook[]): BookshelfTagCount[] {
  const counts = new Map<string, number>()
  for (const book of books) {
    for (const tag of new Set(normalizeTags(book.tags))) {
      counts.set(tag, (counts.get(tag) || 0) + 1)
    }
  }
  return Array.from(counts.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => (b.count - a.count) || a.tag.localeCompare(b.tag, 'zh-CN'))
}

export function collectSeriesCounts(books: BookshelfFilterBook[]): BookshelfSeriesCount[] {
  const counts = new Map<string, number>()
  for (const book of books) {
    const series = String(book.series || '').trim()
    if (!series) continue
    counts.set(series, (counts.get(series) || 0) + 1)
  }
  return Array.from(counts.entries())
    .map(([series, count]) => ({ series, count }))
    .sort((a, b) => (b.count - a.count) || a.series.localeCompare(b.series, 'zh-CN'))
}

export function extractFolderTags(relativePathSegments: string[], maxLength = 24): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  const safeMax = Math.max(1, Math.floor(maxLength))
  for (const rawEntry of relativePathSegments) {
    const splitSegments = String(rawEntry || '').split(/[\\/]+/)
    for (const rawSegment of splitSegments) {
      const trimmed = rawSegment.trim()
      if (!trimmed || trimmed.startsWith('.') || /^[a-zA-Z]:$/.test(trimmed)) continue
      const collapsed = trimmed.replace(/\s+/g, ' ').trim()
      if (!collapsed || collapsed.startsWith('.') || /^[a-zA-Z]:$/.test(collapsed)) continue
      const clipped = collapsed.slice(0, safeMax).trim()
      if (!clipped || seen.has(clipped)) continue
      seen.add(clipped)
      result.push(clipped)
    }
  }
  return result
}

export function toggleTagInCommaString(raw: string, tag: string): string {
  const cleanedTag = String(tag || '').trim()
  if (!cleanedTag) return raw
  const tags = normalizeTags(raw)
  const index = tags.indexOf(cleanedTag)
  if (index >= 0) tags.splice(index, 1)
  else tags.push(cleanedTag)
  return normalizeTags(tags).join(', ')
}

export function clearSpecificSeriesFromValue(currentSeries: unknown, targets: string[]): boolean {
  const normalizedCurrent = String(currentSeries || '').trim()
  if (!normalizedCurrent) return false
  const targetSet = new Set(targets.map(item => String(item || '').trim()).filter(Boolean))
  return targetSet.has(normalizedCurrent)
}

export function addBookTags(current: unknown, additions: unknown): string[] {
  return normalizeTags([...normalizeTags(current), ...normalizeTags(additions)])
}

export function removeBookTags(current: unknown, removals: unknown): string[] {
  const blocked = new Set(normalizeTags(removals))
  return normalizeTags(current).filter(tag => !blocked.has(tag))
}

export function duplicateIdentity(title: unknown, author: unknown): string {
  const normalize = (value: unknown) => String(value || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase()
  const safeTitle = normalize(title)
  const safeAuthor = normalize(author)
  return safeTitle || safeAuthor ? `${safeTitle}\u0000${safeAuthor}` : ''
}

export function detectDuplicates(
  existing: DuplicateCandidate[],
  incoming: DuplicateCandidate[],
): Map<string, DuplicateMatchType> {
  const result = new Map<string, DuplicateMatchType>()
  const seen = [...existing]
  for (const candidate of incoming) {
    const hash = String(candidate.contentSha256 || '').trim().toLocaleLowerCase()
    const exact = hash && seen.some(item => String(item.contentSha256 || '').trim().toLocaleLowerCase() === hash)
    if (exact) {
      result.set(candidate.key, 'exact_content')
    } else {
      const identity = duplicateIdentity(candidate.title, candidate.author)
      if (identity && seen.some(item => duplicateIdentity(item.title, item.author) === identity)) {
        result.set(candidate.key, 'same_title_author')
      }
    }
    seen.push(candidate)
  }
  return result
}

export function sanitizeExportFileName(value: unknown): string {
  return String(value || '').trim().replace(/[\\/:*?"<>|\x00-\x1f]/g, '_')
}

export function uniqueExportFileName(preferredName: string, extension: string, usedNames: Set<string>): string {
  const safeExtension = extension.startsWith('.') ? extension.toLocaleLowerCase() : `.${extension.toLocaleLowerCase()}`
  let preferred = sanitizeExportFileName(preferredName)
  if (!preferred) preferred = `未命名书籍${safeExtension}`
  if (!preferred.toLocaleLowerCase().endsWith(safeExtension)) preferred += safeExtension
  const dot = preferred.lastIndexOf('.')
  const base = dot > 0 ? preferred.slice(0, dot) : preferred
  const suffix = dot > 0 ? preferred.slice(dot) : ''
  const contains = (name: string) => Array.from(usedNames).some(item => item.toLocaleLowerCase() === name.toLocaleLowerCase())
  let candidate = preferred
  let index = 2
  while (contains(candidate)) candidate = `${base} (${index++})${suffix}`
  usedNames.add(candidate)
  return candidate
}
