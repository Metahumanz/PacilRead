type IdentityItem = { bookIdentity?: string; bookTitle?: string; bookAuthor?: string }
type BookItem = { readingStatsKey?: string; title?: string; author?: string | null }

const normalize = (value: string | null | undefined): string =>
  (value || '').trim().replace(/\s+/g, ' ').toLowerCase()

const legacyNormalize = (value: string | null | undefined): string =>
  (value || '').replace(/^[\u0009-\u000d\u001c-\u0020\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]+|[\u0009-\u000d\u001c-\u0020\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]+$/g, '')
    .toLowerCase().replace(/[ \t\n\v\f\r]+/g, ' ')

async function hash(value: string): Promise<string> {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('')
}

export async function canonicalBookIdentity(identity: string | null | undefined, title: string | null | undefined, author: string | null | undefined): Promise<string> {
  if (identity === '__legacy_total__') return identity
  const canonical = await hash(`${normalize(title)}\n${normalize(author)}`)
  if (!identity) return canonical
  const legacy = await hash(`${legacyNormalize(title)}::${legacyNormalize(author)}`)
  return identity === legacy ? canonical : identity
}

export async function canonicalizeBooks<T extends BookItem>(books: T[]): Promise<T[]> {
  return Promise.all(books.map(async book => ({ ...book, readingStatsKey: await canonicalBookIdentity(book.readingStatsKey, book.title, book.author) })))
}

export async function canonicalizeBookmarks<T extends IdentityItem>(bookmarks: T[]): Promise<T[]> {
  return Promise.all(bookmarks.map(async bookmark => ({
    ...bookmark,
    bookIdentity: await canonicalBookIdentity(bookmark.bookIdentity, bookmark.bookTitle, bookmark.bookAuthor),
  })))
}

export async function canonicalizeStats<T extends IdentityItem & { sourceDeviceId: string; date: string; durationSeconds: number; charCount: number; updatedAt: number }>(rows: T[]): Promise<T[]> {
  const merged = new Map<string, T>()
  for (const row of rows) {
    const canonical = await canonicalBookIdentity(row.bookIdentity, row.bookTitle, row.bookAuthor)
    const next = { ...row, bookIdentity: canonical }
    const bucket = `${row.sourceDeviceId}\n${row.date}\n${canonical}`
    const current = merged.get(bucket)
    if (!current) { merged.set(bucket, next); continue }
    // 旧新 key 可能是同一份累计快照。缺少事件 ID 时只取累计上界。
    const newer = row.updatedAt > current.updatedAt ? next : current
    merged.set(bucket, {
      ...newer,
      durationSeconds: Math.max(current.durationSeconds, next.durationSeconds),
      charCount: Math.max(current.charCount, next.charCount),
      updatedAt: Math.max(current.updatedAt, next.updatedAt),
    })
  }
  return [...merged.values()]
}
