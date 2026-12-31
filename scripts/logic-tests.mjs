import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import ts from 'typescript'

const require = createRequire(import.meta.url)
const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const tsModuleCache = new Map()

function loadTsModule(relativePath, baseDir = rootDir) {
  const filename = resolve(rootDir, relativePath)
  if (tsModuleCache.has(filename)) return tsModuleCache.get(filename).exports
  const source = readFileSync(filename, 'utf8')
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
    fileName: filename,
  })
  const module = { exports: {} }
  tsModuleCache.set(filename, module)
  const localRequire = (specifier) => {
    if (!specifier.startsWith('.')) return require(specifier)
    const target = resolve(dirname(filename), specifier)
    const tsTarget = target.endsWith('.ts') ? target : `${target}.ts`
    if (existsSync(tsTarget)) return loadTsModule(tsTarget, baseDir)
    return require(target)
  }
  const sandbox = {
    module,
    exports: module.exports,
    require: localRequire,
    __filename: filename,
    __dirname: dirname(filename),
    console,
    Buffer,
    URL,
    TextEncoder,
    TextDecoder,
    setTimeout,
    clearTimeout,
    process,
    btoa: globalThis.btoa,
    crypto: globalThis.crypto,
    window: globalThis.__logicTestWindow,
  }
  vm.runInNewContext(outputText, sandbox, { filename })
  return module.exports
}

const plain = (value) => JSON.parse(JSON.stringify(value))

const webdav = loadTsModule('src/utils/webdav.ts')
assert.equal(webdav.buildWebdavBaseUrl('https://dav.example.com/root', 'Books'), 'https://dav.example.com/root/Books/')
assert.equal(webdav.buildPacilReadBaseUrl('https://dav.example.com/root/', ''), 'https://dav.example.com/root/PacilRead/')
assert.equal(webdav.sanitizeWebdavDirectorySegment('../desktop/settings'), 'desktopsettings')
assert.equal(webdav.buildProgressFileName({ title: 'A:B/C', author: '' }), 'A_B_C_未知.json')
assert.deepEqual(plain(webdav.extractHrefValues('<d:href>/a.txt</d:href><href>/b.txt</href>')), ['/a.txt', '/b.txt'])

const chapterTextSync = loadTsModule('src/utils/chapterTextSync.ts')
assert.equal(chapterTextSync.shouldSkipExistingChapterTextZip('full', true), false)
assert.equal(chapterTextSync.shouldSkipExistingChapterTextZip('incremental', true), true)
assert.equal(chapterTextSync.shouldSkipExistingChapterTextZip('incremental', false), false)
assert.equal(chapterTextSync.isChapterTextZipRestoreComplete(3, true), true)
assert.equal(chapterTextSync.isChapterTextZipRestoreComplete(3, false), false)
assert.equal(chapterTextSync.isChapterTextZipRestoreComplete(0, true), false)
assert.equal(
  chapterTextSync.isChapterTextZipEntryCountValid(2, 2),
  true,
)
assert.equal(
  chapterTextSync.formatChapterTextPreflightError(12, 2, [], []).includes('预检失败'),
  true,
)
assert.match(
  chapterTextSync.formatChapterTextPreflightError(
    12,
    100,
    ['book_12/chapter_31.txt.gz'],
    [],
  ),
  /预期 100 章，缺失 1 章，损坏 0 章[\s\S]*缺失：book_12\/chapter_31\.txt\.gz/,
)
assert.match(
  chapterTextSync.formatChapterTextPreflightError(
    12,
    100,
    [],
    ['book_12/chapter_52.txt.gz'],
  ),
  /预期 100 章，缺失 0 章，损坏 1 章[\s\S]*损坏：book_12\/chapter_52\.txt\.gz/,
)
assert.equal(
  chapterTextSync.formatOptionalAssetWarning('封面 abc.jpg', '同步文件不存在: abc.jpg'),
  '封面 abc.jpg 本地不存在，已跳过',
)
assert.equal(
  chapterTextSync.shouldSkipSourceFileForSnapshot(true, false),
  true,
)
assert.equal(
  chapterTextSync.shouldSkipSourceFileForSnapshot(false, false),
  false,
)
assert.equal(chapterTextSync.isFileGzipChapter({
  bodyTextStorage: 'file_gzip',
  bodyTextPath: 'book_1/chapter_1.txt.gz',
}), true)
assert.equal(chapterTextSync.isFileGzipChapter({
  bodyTextPath: 'book_1/chapter_1.txt.gz',
}), true)
assert.equal(chapterTextSync.isFileGzipChapter({
  bodyTextStorage: 'inline',
  bodyTextPath: 'book_1/chapter_1.txt.gz',
}), false)
assert.equal(chapterTextSync.isFileGzipChapter({
  bodyTextStorage: 'file_gzip',
  bodyTextPath: '',
}), false)
assert.deepEqual(
  plain(chapterTextSync.collectFileGzipBookIds([
    {
      bookId: 4,
      bodyTextStorage: 'file_gzip',
      bodyTextPath: 'book_4/chapter_1.txt.gz',
    },
    {
      bookId: 7,
      bodyTextPath: 'book_7/chapter_2.txt.gz',
    },
    {
      bookId: 4,
      bodyTextStorage: 'file_gzip',
      bodyTextPath: 'book_4/chapter_3.txt.gz',
    },
  ])),
  [4, 7],
)
assert.deepEqual(
  plain(chapterTextSync.collectManifestChapterTextAssets({
    'chapter_text/book_12.zip': { size: 100, sha256: 'aaa' },
    'covers/12.jpg': { size: 50 },
    'chapter_text/book_7.zip': { size: 200, sha256: 'bbb' },
  })),
  [
    {
      key: 'chapter_text/book_7.zip',
      bookId: 7,
      integrity: { size: 200, sha256: 'bbb' },
    },
    {
      key: 'chapter_text/book_12.zip',
      bookId: 12,
      integrity: { size: 100, sha256: 'aaa' },
    },
  ],
)
assert.deepEqual(
  plain(chapterTextSync.collectManifestChapterTextAssets({
    'chapter_text/chapters_12.zip': { size: 100 },
    'chapter_text/book_x.zip': { size: 100 },
    'books/book_12.zip': { size: 100 },
  })),
  [],
)

const v8Requests = []
const identityMigrationEvents = []
const diskEntities = {
  books: [{ id: 1, title: 'Loaded book', author: 'Test', sourceFile: null, coverFile: null }],
  chapters: [{
    id: 11,
    bookId: 1,
    title: 'Chapter 1',
    orderIndex: 0,
    bodyTextStorage: 'inline',
    bodyTextPath: null,
    bodyTextSize: 12,
  }],
  rules: [],
  themes: [],
  bookmarks: [],
  readingStats: [],
  settings: {
    webdavUrl: 'https://116.62.37.193/',
    webdavDir: 'Books/',
    webdavUser: 'user',
    webdavPass: 'pass',
  },
}
globalThis.__logicTestWindow = {
  electronAPI: {
    data: {
      readEntity: async (entity) => diskEntities[entity],
      writeEntity: async (entity, data) => { identityMigrationEvents.push(`write:${entity}`); diskEntities[entity] = data },
      backupIdentityMigration: async () => { identityMigrationEvents.push('backup'); return resolve(tmpdir(), 'identity-migration-test') },
    },
    app: {
      getPath: async () => tmpdir(),
    },
    library: {
      getBookIdsWithFileGzipChapters: async () => [],
    },
    webdav: {
      request: async (request) => {
        v8Requests.push(request)
        return { status: request.method === 'GET' ? 404 : 201, data: '' }
      },
      uploadFile: async () => ({ success: true, status: 201 }),
    },
  },
}

const webdavClientModule = loadTsModule('src/composables/useWebdavClient.ts')
const collectionRequests = []
const existingCollections = new Set()
globalThis.__logicTestWindow.electronAPI.webdav.request = async (request) => {
  collectionRequests.push(request)
  const path = new URL(request.url).pathname
  if (request.method === 'PROPFIND') {
    return existingCollections.has(path) ? { status: 207 } : { status: 404 }
  }
  if (request.method === 'MKCOL') {
    existingCollections.add(path)
    return { status: 201 }
  }
  return { status: 404 }
}
const testWebdavClient = webdavClientModule.createWebdavClient({
  url: 'https://116.62.37.193/',
  dir: '',
  user: 'user',
  pass: 'pass',
  baseUrl: 'https://116.62.37.193/Books',
})
await testWebdavClient.ensureCollectionTree('snapshots/test/database')
assert.equal(collectionRequests.some((request) => request.method === 'HEAD'), false)
assert.deepEqual(
  collectionRequests.map((request) => [request.method, request.url]),
  [
    ['PROPFIND', 'https://116.62.37.193/Books/snapshots/'],
    ['MKCOL', 'https://116.62.37.193/Books/snapshots/'],
    ['PROPFIND', 'https://116.62.37.193/Books/snapshots/'],
    ['PROPFIND', 'https://116.62.37.193/Books/snapshots/test/'],
    ['MKCOL', 'https://116.62.37.193/Books/snapshots/test/'],
    ['PROPFIND', 'https://116.62.37.193/Books/snapshots/test/'],
    ['PROPFIND', 'https://116.62.37.193/Books/snapshots/test/database/'],
    ['MKCOL', 'https://116.62.37.193/Books/snapshots/test/database/'],
    ['PROPFIND', 'https://116.62.37.193/Books/snapshots/test/database/'],
  ],
)
collectionRequests.length = 0
let probeCount = 0
globalThis.__logicTestWindow.electronAPI.webdav.request = async (request) => (
  request.method === 'PROPFIND'
    ? (++probeCount === 1 ? { status: 404 } : { status: 207 })
    : { status: 405 }
)
await testWebdavClient.ensureCollection('snapshots/already-there')
assert.equal(probeCount, 2)
globalThis.__logicTestWindow.electronAPI.webdav.request = async (request) => (
  request.method === 'PROPFIND' ? { status: 404 } : { error: 'fetch failed [ECONNRESET]' }
)
await assert.rejects(
  () => testWebdavClient.ensureCollection('snapshots/test'),
  /创建WebDAV目录失败：snapshots\/test\/：fetch failed \[ECONNRESET\]/,
)
globalThis.__logicTestWindow.electronAPI.webdav.request = async (request) => {
  v8Requests.push(request)
  const status = request.method === 'PROPFIND'
    ? 207
    : (request.method === 'GET' ? 404 : 201)
  return { status, data: '' }
}

const v8Sync = loadTsModule('src/composables/useV8Sync.ts')
const v8DataStore = loadTsModule('src/composables/useDataStore.ts')
const v8Store = v8DataStore.useDataStore()
v8Store.dataLoaded.value = false
const v8Progress = []
const v8BackupResult = await v8Sync.fullBackupV8((message) => v8Progress.push(message))
assert.equal(v8BackupResult.success, true)
assert.equal(identityMigrationEvents[0], 'backup')
assert.equal(v8Progress[0], '正在加载本地数据...')
assert.equal(v8Store.dataLoaded.value, true)
const uploadedBooksJson = v8Requests.find((request) => (
  request.method === 'PUT' && request.url.includes('/database/books.json')
))
assert.ok(uploadedBooksJson)
assert.equal(JSON.parse(uploadedBooksJson.body).length, 1)
assert.ok(v8Requests.some((request) => (
  request.method === 'PUT' && request.url.startsWith('https://116.62.37.193/Books/snapshots/')
)))
assert.ok(v8Requests.some((request) => (
  request.method === 'PUT' && request.url.endsWith('/database/commit.json')
)))
v8Store.settingsMap.value = {}
const missingV8ConfigResult = await v8Sync.fullBackupV8()
assert.equal(missingV8ConfigResult.success, false)
assert.equal(missingV8ConfigResult.error, 'WebDAV配置尚未加载')

const snapshotManifest = (generationId, snapshotPrefix) => ({
  schemaVersion: 1,
  generatedAt: 1,
  generationId,
  snapshotPrefix,
  files: {},
  assets: {},
})
const legacyManifest = {
  schemaVersion: 1,
  generatedAt: 1,
  files: {},
  assets: {},
}

const committed = v8Sync.resolveManifestRecord(
  'database',
  { manifest: legacyManifest, raw: '{old-root-manifest}' },
  {
    schemaVersion: 1,
    generationId: 'X',
    snapshotPrefix: 'snapshots/X',
    manifestSha256: 'abc123',
    committedAt: 1,
  },
  {
    manifest: snapshotManifest('X', 'snapshots/X'),
    raw: '{snapshot-manifest}',
    sha256: 'abc123',
  },
)
assert.equal(committed.mode, 'snapshot')
assert.equal(committed.dataPrefix, 'snapshots/X')
assert.equal(committed.manifestSource, 'snapshots/X/database/manifest.json')

assert.throws(
  () => v8Sync.resolveManifestRecord(
    'database',
    { manifest: legacyManifest, raw: '{old-root-manifest}' },
    {
      schemaVersion: 1,
      generationId: 'X',
      snapshotPrefix: 'snapshots/X',
      manifestSha256: 'wrong-sha',
      committedAt: 1,
    },
    {
      manifest: snapshotManifest('X', 'snapshots/X'),
      raw: '{snapshot-manifest}',
      sha256: 'abc123',
    },
  ),
  /完整快照提交信息不一致/,
)

const legacyResolved = v8Sync.resolveManifestRecord(
  'database',
  { manifest: legacyManifest, raw: '{legacy-root-manifest}' },
  null,
  null,
)
assert.equal(legacyResolved.mode, 'legacy')
assert.equal(legacyResolved.manifestSource, 'database/manifest.json')

assert.throws(
  () => v8Sync.resolveManifestRecord(
    'database',
    { manifest: snapshotManifest('uncommitted', 'snapshots/uncommitted'), raw: '{uncommitted-root-manifest}' },
    null,
    null,
  ),
  /完整快照尚未提交完成/,
)

assert.match(
  v8Sync.getManifestFileIntegrityError(
    'books.json',
    { size: 100, sha256: 'abc123' },
    101,
    'abc123',
  ),
  /大小校验失败/,
)
assert.match(
  v8Sync.getManifestFileIntegrityError(
    'books.json',
    { size: 100, sha256: 'abc123' },
    100,
    'wrong-sha',
  ),
  /SHA-256 校验失败/,
)

const remoteProgress = loadTsModule('src/utils/remoteProgress.ts')
assert.equal(remoteProgress.isSimilarRemoteProgress(2, 1200, 2, 450), true)
assert.equal(remoteProgress.isSimilarRemoteProgress(2, 1300, 2, 450), false)
assert.equal(remoteProgress.isSimilarRemoteProgress(2, 1200, 3, 1200), false)
assert.equal(remoteProgress.buildRemoteProgressExcerpt('0123456789ABCDEFGHIJ', 10, 9), '…789ABCDEF…')
assert.equal(remoteProgress.buildRemoteProgressExcerpt('第一行\n  第二行', 0, 64), '第一行 第二行')

const sync = loadTsModule('src/composables/useSync.ts')
const remoteReadingProgress = {
  author: '作者',
  durChapterIndex: 0,
  durChapterPos: 1200,
  durChapterTime: 100000,
  durChapterTitle: '第一章',
  name: '书名',
}
assert.equal(sync.shouldApplyRemoteProgress(remoteReadingProgress, {
  progressIndex: 0,
  progressOffset: 0,
  lastReadAt: 200000,
  readingStatus: 'unread',
}), true)
assert.equal(sync.shouldApplyRemoteProgress(remoteReadingProgress, {
  progressIndex: 0,
  progressOffset: 0,
  lastReadAt: 100000,
  readingStatus: 'reading',
}), false)
assert.equal(sync.shouldUsePrefetchedProgress(remoteReadingProgress, {
  progressIndex: 0,
  progressOffset: 0,
  lastReadAt: 100000,
  readingStatus: 'reading',
}, true), true)
assert.equal(sync.shouldUsePrefetchedProgress(remoteReadingProgress, {
  progressIndex: 0,
  progressOffset: 0,
  lastReadAt: 120000,
  readingStatus: 'reading',
}, true), false)

const settingsSchema = loadTsModule('src/utils/settingsSchema.ts')
const boolDef = settingsSchema.boolSetting('enabled', false, 'ui')
assert.equal(settingsSchema.readSetting({ enabled: 'true' }, boolDef), true)
assert.equal(settingsSchema.serializeSetting(boolDef, false), 'false')
assert.equal(settingsSchema.clampBookshelfProgressPrefetchLimit('101'), 100)
assert.deepEqual(
  plain(settingsSchema.filterSettingsByScope({ a: '1', b: '2' }, [
    settingsSchema.stringSetting('a', '', 'ui'),
    settingsSchema.stringSetting('b', '', 'theme'),
  ], ['theme'])),
  { b: '2' },
)

const keyboardShortcuts = loadTsModule('src/utils/keyboardShortcuts.ts')
assert.equal(keyboardShortcuts.normalizeShortcutKey('A'), 'a')
assert.equal(keyboardShortcuts.normalizeShortcutKey('Spacebar'), ' ')
assert.equal(keyboardShortcuts.normalizeShortcutKey('Control'), null)
assert.deepEqual(plain(keyboardShortcuts.normalizeShortcutList(['A', 'a', ' ', 'Space', 'Shift'])), ['a', ' '])
assert.deepEqual(
  plain(keyboardShortcuts.normalizeShortcutBindings(['D', ' ', 'Spacebar'], ['d', 'A', 'a'])),
  { nextKeys: ['d', ' '], previousKeys: ['a'] },
)
assert.equal(keyboardShortcuts.addShortcutBinding([' '], [], 'Space').status, 'duplicate')
assert.equal(keyboardShortcuts.addShortcutBinding([], ['A'], 'a').status, 'conflict')
assert.equal(keyboardShortcuts.formatShortcutKey('PageDown'), 'PgDn')
assert.equal(keyboardShortcuts.formatShortcutKey('w'), 'W')

const readerPageMode = loadTsModule('src/utils/readerPageMode.ts')
assert.equal(readerPageMode.resolveReaderPageMode('double', 1280, 720), 'double')
assert.equal(readerPageMode.resolveReaderPageMode('double', 720, 1280), 'single')
assert.equal(readerPageMode.resolveReaderPageMode('double', 800, 800), 'single')
assert.equal(readerPageMode.resolveReaderPageMode('single', 1280, 720), 'single')

const readingStats = loadTsModule('src/utils/readingStats.ts')
const splitRows = readingStats.splitRangeByDate(
  new Date(2026, 0, 1, 23, 59, 30).getTime(),
  new Date(2026, 0, 2, 0, 0, 45).getTime(),
)
assert.deepEqual(plain(splitRows), [
  { date: '2026-01-01', seconds: 30 },
  { date: '2026-01-02', seconds: 45 },
])

const bookMetadata = loadTsModule('src/utils/bookMetadata.ts')
assert.deepEqual(
  plain(bookMetadata.normalizeBookMetadata({ title: 'A', tags: '科幻, 科幻，长篇' })),
  { title: 'A', tags: ['科幻', '长篇'], series: '', readingStatus: 'unread' },
)
assert.equal(bookMetadata.normalizeBookMetadata({ progressIndex: 1 }).readingStatus, 'reading')
assert.equal(bookMetadata.normalizeBookMetadata({ progressOffsetKind: 'char' }).progressOffsetKind, 'char')
assert.equal('progressOffsetKind' in bookMetadata.normalizeBookMetadata({ progressOffsetKind: 'invalid' }), false)
assert.equal(bookMetadata.shouldAutoMarkFinished({
  status: 'reading',
  chapterCount: 2,
  progressIndex: 1,
  progressOffset: 4,
  totalPages: 5,
}), true)

const readingProgress = loadTsModule('src/utils/readingProgress.ts')
assert.deepEqual(plain(readingProgress.restoreReadingPosition(628, 'char')), { pageIndex: 0, charOffset: 628 })
assert.deepEqual(plain(readingProgress.restoreReadingPosition(5, undefined)), { pageIndex: 5, charOffset: null })

const bookIdentity = loadTsModule('src/utils/bookIdentity.ts')
const canonicalThreeBody = 'e7e6091acb0cc44ca4cd526302d4150c0950accc864b1bc7962249c731d93b29'
const oldThreeBody = 'f430d8053b26af0addcc37200dabb798f426276b5aed0566e319c262e0a05354'
assert.equal(await bookIdentity.canonicalBookIdentity(oldThreeBody, '三体', '刘慈欣'), canonicalThreeBody)
assert.equal(await bookIdentity.canonicalBookIdentity('', '\u00a0三\u3000体\u202f', '\ufeff刘\u00a0慈欣\u3000'), 'e5b4c9e9299edbfcb3132be5df5087d2bb72c19b97f8a4143b19063030efe738')
assert.equal(await bookIdentity.canonicalBookIdentity('06d5ecf6a3c412249ced042ba440e5f8c6109eb5a452dd95d515a875c0ccba40', '\u00a0三\u3000体\u202f', '\ufeff刘\u00a0慈欣\u3000'), 'e5b4c9e9299edbfcb3132be5df5087d2bb72c19b97f8a4143b19063030efe738')
assert.equal(await bookIdentity.canonicalBookIdentity('', 'İSTANBUL', 'MÜLLER'), 'd87f5109670247323053d28d7affcaf33b4d364efe287d4d7fc9f86e73ada5e1')
const aliasedStats = await bookIdentity.canonicalizeStats([
  { date: '2026-09-26', sourceDeviceId: 'phone', bookIdentity: oldThreeBody, bookTitle: '三体', bookAuthor: '刘慈欣', durationSeconds: 120, charCount: 50, updatedAt: 1 },
  { date: '2026-09-26', sourceDeviceId: 'phone', bookIdentity: canonicalThreeBody, bookTitle: '三体', bookAuthor: '刘慈欣', durationSeconds: 120, charCount: 50, updatedAt: 2 },
])
assert.equal(aliasedStats.length, 1)
assert.equal(aliasedStats[0].durationSeconds, 120)
const canonicalRemoteBook = (await bookIdentity.canonicalizeBooks([
  { id: 17, title: '三体', author: '刘慈欣', readingStatsKey: oldThreeBody },
]))[0]
assert.equal(canonicalRemoteBook.readingStatsKey, canonicalThreeBody)
const upperBoundOlderHigher = bookIdentity.mergeReadingStatUpperBound(
  { date: '2026-09-26', sourceDeviceId: 'phone', bookIdentity: canonicalThreeBody, bookTitle: '三体', bookAuthor: '刘慈欣', durationSeconds: 120, charCount: 50, updatedAt: 20 },
  { date: '2026-09-26', sourceDeviceId: 'phone', bookIdentity: canonicalThreeBody, bookTitle: '旧标题', bookAuthor: '刘慈欣', durationSeconds: 180, charCount: 90, updatedAt: 10 },
)
assert.equal(upperBoundOlderHigher.changed, true)
assert.equal(upperBoundOlderHigher.merged.bookTitle, '三体')
assert.equal(upperBoundOlderHigher.merged.durationSeconds, 180)
assert.equal(upperBoundOlderHigher.merged.charCount, 90)
assert.equal(upperBoundOlderHigher.merged.updatedAt, 20)
const upperBoundUnchanged = bookIdentity.mergeReadingStatUpperBound(
  { date: '2026-09-26', sourceDeviceId: 'phone', bookIdentity: canonicalThreeBody, bookTitle: '三体', bookAuthor: '刘慈欣', durationSeconds: 180, charCount: 90, updatedAt: 20 },
  { date: '2026-09-26', sourceDeviceId: 'phone', bookIdentity: canonicalThreeBody, bookTitle: '三体', bookAuthor: '刘慈欣', durationSeconds: 120, charCount: 50, updatedAt: 10 },
)
assert.equal(upperBoundUnchanged.changed, false)

const syncDiff = loadTsModule('src/utils/syncDiff.ts')
const diffPreview = syncDiff.buildSyncDiffPreview({
  books: [
    { id: 1, title: 'Local', author: 'A', readingStatsKey: 'book-a', updatedAt: 2 },
    { id: 2, title: 'Only Local', readingStatsKey: 'book-local', updatedAt: 1 },
  ],
  chapters: [], rules: [], themes: [], bookmarks: [], readingStats: [],
}, {
  books: [
    { id: 9, title: 'Remote', author: 'A', readingStatsKey: 'book-a', updatedAt: 3 },
    { id: 3, title: 'Only Remote', readingStatsKey: 'book-remote', updatedAt: 1 },
  ],
  chapters: [], rules: [], themes: [], bookmarks: [], readingStats: [],
})
assert.equal(diffPreview.summary.conflict, 1)
assert.equal(diffPreview.summary.local, 1)
assert.equal(diffPreview.summary.remote, 1)
const resolvedDiff = syncDiff.applySyncDiffResolution({
  books: [{ id: 1, title: 'Local', readingStatsKey: 'book-a', updatedAt: 2 }],
  chapters: [], rules: [], themes: [], bookmarks: [], readingStats: [],
}, {
  books: [{ id: 9, title: 'Remote', readingStatsKey: 'book-a', updatedAt: 3 }],
  chapters: [], rules: [], themes: [], bookmarks: [], readingStats: [],
}, { 'books:book-a': 'remote' })
assert.equal(resolvedDiff.books[0].title, 'Remote')

const remappedRemote = syncDiff.remapRemoteSyncEntityIds({
  books: [{ id: 1, title: '本地书', readingStatsKey: 'local-book' }],
  chapters: [{ id: 1, bookId: 1, orderIndex: 0, title: '本地章' }],
  rules: [{ id: 1, pattern: 'local', scope: 'book', bookId: 1 }],
  themes: [],
  bookmarks: [{ id: 1, uuid: 'local-mark', bookId: 1 }],
  readingStats: [],
}, {
  books: [{ id: 1, title: '远端书', readingStatsKey: 'remote-book' }],
  chapters: [{ id: 1, bookId: 1, orderIndex: 0, title: '远端章', bodyTextPath: 'book_1/chapter_1.txt.gz' }],
  rules: [{ id: 1, pattern: 'remote', scope: 'book', bookId: 1 }],
  themes: [],
  bookmarks: [{ id: 1, uuid: 'remote-mark', bookId: 1 }],
  readingStats: [],
})
assert.notEqual(remappedRemote.books[0].id, 1)
assert.equal(remappedRemote.chapters[0].bookId, remappedRemote.books[0].id)
assert.equal(remappedRemote.rules[0].bookId, remappedRemote.books[0].id)
assert.equal(remappedRemote.bookmarks[0].bookId, remappedRemote.books[0].id)
assert.notEqual(remappedRemote.chapters[0].id, 1)
assert.equal(remappedRemote.chapters[0].bodyTextPath, 'book_1/chapter_1.txt.gz')

const sameBookRemap = syncDiff.remapRemoteSyncEntityIds({
  books: [{ id: 3, title: '同一本', readingStatsKey: 'same-book' }],
  chapters: [{ id: 30, bookId: 3, orderIndex: 0, title: '本地章' }],
  rules: [], themes: [], bookmarks: [], readingStats: [],
}, {
  books: [{ id: 99, title: '同一本', readingStatsKey: 'same-book' }],
  chapters: [{ id: 990, bookId: 99, orderIndex: 0, title: '远端章' }],
  rules: [], themes: [], bookmarks: [], readingStats: [],
})
assert.equal(sameBookRemap.books[0].id, 3)
assert.equal(sameBookRemap.chapters[0].bookId, 3)
assert.equal(sameBookRemap.chapters[0].id, 30)

{
  const copies = [1, 2].map(id => ({
    ...canonicalRemoteBook, id, sourceFile: id + '.txt', contentSha256: String(id).repeat(64),
  }))
  const library = books => ({
    books,
    chapters: books.map(({ id }) => ({ id, bookId: id, orderIndex: 0 })),
    bookmarks: books.map(({ id, sourceFile }) => ({ id, bookId: id, uuid: sourceFile })),
    rules: books.map(({ id }) => ({ id, bookId: id, scope: 'book', pattern: 'test' })),
  })
  const local = library(copies)
  const remote = library([{ ...copies[1], id: 10 }, { ...copies[0], id: 20 }])
  const mapped = syncDiff.remapRemoteSyncEntityIds(local, remote)
  for (const entity of ['chapters', 'bookmarks', 'rules']) {
    assert.deepEqual(plain(mapped[entity].map(row => row.bookId)), [2, 1])
  }
  for (const [base, incoming] of [[local, {}], [local, mapped], [{}, syncDiff.remapRemoteSyncEntityIds({}, remote)]]) {
    const preview = syncDiff.buildSyncDiffPreview(base, incoming)
    assert.equal(new Set(preview.items.filter(i => i.entity === 'books').map(i => i.id)).size, 2)
    const result = syncDiff.applySyncDiffResolution(base, incoming, {})
    assert.equal(result.books.length, 2)
    for (const entity of ['chapters', 'bookmarks', 'rules']) {
      assert.deepEqual(plain(result[entity].map(row => row.bookId)), plain(result.books.map(b => b.id)))
    }
  }
  const first = library([copies[0]])
  const second = library([{ ...copies[1], id: 1 }])
  const combined = syncDiff.applySyncDiffResolution(first, syncDiff.remapRemoteSyncEntityIds(first, second), {})
  assert.equal(combined.books.length, 2)
  assert.equal(combined.chapters.length, 2)
  const identical = library(copies.map(book => ({ ...book, contentSha256: copies[0].contentSha256 })))
  assert.equal(syncDiff.applySyncDiffResolution(identical, {}, {}).books.length, 2)
  const reversed = library(identical.books.slice().reverse().map((book, i) => ({ ...book, id: i + 1 })))
  const repeated = syncDiff.remapRemoteSyncEntityIds(identical, reversed)
  assert.deepEqual(plain(repeated.books.map(book => book.id)), [2, 1])
  assert.equal(syncDiff.applySyncDiffResolution(identical, repeated, {}).books.length, 2)
  const legacy = library(copies.map(({ contentSha256, ...book }) => book))
  assert.equal(syncDiff.applySyncDiffResolution(legacy, {}, {}).books.length, 2)
  const dropped = syncDiff.buildSyncDiffPreview(local, {}).items.find(i => i.entity === 'books')
  assert.throws(() => syncDiff.applySyncDiffResolution(local, {}, { [dropped.id]: 'remote' }), /未保留/)
  assert.throws(() => syncDiff.remapRemoteSyncEntityIds({}, { books: [copies[0], copies[0]] }), /重复/)

  const localRow = { ...aliasedStats[0], durationSeconds: 60, charCount: 1200, updatedAt: 10 }
  const cloudRow = { ...localRow, durationSeconds: 180, charCount: 1100, updatedAt: 20 }
  const expected = { ...cloudRow, charCount: 1200 }
  const left = { readingStats: [localRow] }
  const right = { readingStats: [cloudRow] }
  const statId = syncDiff.buildSyncDiffPreview(left, right).items[0].id
  for (const [choice, row] of [['merge', expected], ['local', localRow], ['remote', cloudRow]]) {
    assert.deepEqual(plain(syncDiff.applySyncDiffResolution(left, right, { [statId]: choice }).readingStats), [row])
  }
  assert.deepEqual(plain(syncDiff.applySyncDiffResolution(right, left, {}).readingStats), [expected])
  assert.deepEqual(plain(syncDiff.applySyncDiffResolution(left, {
    readingStats: [{ ...cloudRow, charCount: undefined }],
  }, {}).readingStats), [expected])
  assert.equal(syncDiff.applySyncDiffResolution(left, {
    readingStats: [{ ...cloudRow, sourceDeviceId: 'desktop' }, { ...cloudRow, date: '2026-09-27' }],
  }, {}).readingStats.length, 3)

  // Exercise the actual WebDAV backup and restore entry points without touching a server.
  const dav = globalThis.__logicTestWindow.electronAPI.webdav
  const previous = dav.request
  const files = new Map()
  const puts = []
  v8Store.settingsMap.value = diskEntities.settings
  v8Store.books.value = diskEntities.books = []
  v8Store.chapters.value = diskEntities.chapters = []
  v8Store.readingStats.value = [{ ...cloudRow, bookIdentity: oldThreeBody }]
  dav.request = async ({ method, url, body }) => {
    const path = new URL(url).pathname.split('/Books/').pop()
    if (method === 'GET') return files.has(path) ? { status: 200, data: files.get(path) } : { status: 404 }
    if (method === 'PUT') { puts.push(path); files.set(path, body) }
    return { status: 201 }
  }
  const initial = await v8Sync.incrementalBackupV8()
  assert.equal(initial.success, true, initial.error)
  v8Store.readingStats.value = [localRow]
  const backup = await v8Sync.incrementalBackupV8()
  assert.equal(backup.success, true, backup.error)
  assert.deepEqual(JSON.parse(files.get('sync/readingStats.json')), [expected])
  const restore = await v8Sync.incrementalRestoreV8()
  assert.equal(restore.success, true, restore.error)
  assert.deepEqual(plain(v8Store.readingStats.value), [expected])
  puts.length = 0
  assert.equal((await v8Sync.incrementalBackupV8()).success, true)
  assert.deepEqual(puts, [])
  const normalRequest = dav.request
  for (const response of [{ status: 503 }, { status: 200, data: '{' }, { error: 'timeout' }]) {
    dav.request = async req => req.url.endsWith('/sync/manifest.json') && req.method === 'GET'
      ? response : normalRequest(req)
    assert.equal((await v8Sync.incrementalBackupV8()).success, false)
    assert.deepEqual(puts, [])
  }
  dav.request = async req => req.url.endsWith('/database/commit.json')
    ? { status: 503 } : normalRequest(req)
  assert.match((await v8Sync.fullRestoreV8()).error, /503/)
  dav.request = normalRequest
  files.delete('sync/manifest.json')
  files.set('sync/books.json', JSON.stringify(copies))
  assert.match((await v8Sync.incrementalBackupV8()).error, /停止覆盖/)
  assert.deepEqual(puts, [])
  files.clear()
  // A full backup may have committed successfully before publishing its root mirrors.
  for (const { method, url, body } of v8Requests) {
    if (method !== 'PUT') continue
    const path = new URL(url).pathname.split('/Books/').pop()
    if (path.startsWith('snapshots/') || path === 'sync/commit.json') files.set(path, body)
  }
  const fromSnapshot = await v8Sync.incrementalBackupV8()
  assert.equal(fromSnapshot.success, true, fromSnapshot.error)
  assert.equal(JSON.parse(files.get('sync/books.json'))[0].title, 'Loaded book')
  assert.deepEqual(JSON.parse(files.get('sync/readingStats.json')), [expected])
  assert.equal((await v8Sync.previewSyncDiff()).success, true)
  v8Store.readingStats.value = [{ ...localRow, charCount: 1500 }]
  const applied = await v8Sync.applySyncResolution({ [statId]: 'merge' })
  assert.equal(applied.success, true, applied.error)
  assert.deepEqual(plain(v8Store.readingStats.value), [{ ...expected, charCount: 1500 }])
  assert.deepEqual(JSON.parse(files.get('sync/readingStats.json')), plain(v8Store.readingStats.value))
  dav.request = previous
}

const readingInsights = loadTsModule('src/utils/readingInsights.ts')
const insightRows = [
  { date: '2026-01-01', bookIdentity: 'a', bookTitle: 'A', bookAuthor: 'AA', durationSeconds: 600, charCount: 3000, updatedAt: 1 },
  { date: '2026-01-02', bookIdentity: 'a', bookTitle: 'A', bookAuthor: 'AA', durationSeconds: 600, charCount: 3600, updatedAt: 2 },
  { date: '2026-01-04', bookIdentity: 'b', bookTitle: 'B', bookAuthor: 'BB', durationSeconds: 300, charCount: 900, updatedAt: 3 },
]
assert.equal(readingInsights.calculateLongestStreak(readingInsights.buildReadingCalendar(insightRows, { year: 2026 })), 2)
assert.equal(Math.round(readingInsights.calculateReadingSpeed(insightRows, { bookIdentity: 'a', days: 365 }).charsPerMinute), 330)
const eta = readingInsights.estimateFinishTime({
  book: { id: 1, title: 'A', author: 'AA', readingStatsKey: 'a', progressIndex: 1, progressOffset: 0, chapterCount: 3, lastReadAt: 1 },
  chapters: [
    { bookId: 1, orderIndex: 0, bodyTextSize: 1000 },
    { bookId: 1, orderIndex: 1, bodyTextSize: 1000 },
    { bookId: 1, orderIndex: 2, bodyTextSize: 1000 },
  ],
  rows: insightRows,
  days: 365,
})
assert.equal(eta.remainingChars, 2000)
assert.equal(eta.remainingSeconds, 364)

const annualRows = [
  { date: '2026-01-10', bookIdentity: 'a', bookTitle: 'A', bookAuthor: 'AA', durationSeconds: 3600, charCount: 10000, updatedAt: 1 },
  { date: '2026-02-12', bookIdentity: 'b', bookTitle: 'B', bookAuthor: 'BB', durationSeconds: 1800, charCount: 5000, updatedAt: 2 },
  { date: '2025-12-31', bookIdentity: 'a', bookTitle: 'A', bookAuthor: 'AA', durationSeconds: 7200, charCount: 20000, updatedAt: 3 },
]
const annualBooks = [
  { id: 1, title: 'A', author: 'AA', readingStatsKey: 'a', progressIndex: 0, progressOffset: 0, chapterCount: 1, lastReadAt: 1, tags: ['科幻', '长篇'], series: '银河', readingStatus: 'finished' },
  { id: 2, title: 'B', author: 'BB', readingStatsKey: 'b', progressIndex: 0, progressOffset: 0, chapterCount: 1, lastReadAt: 2, tags: ['科幻'], series: '城市', readingStatus: 'reading' },
]
const annualReport = readingInsights.buildAnnualReadingReport(annualRows, annualBooks, 2026)
assert.equal(annualReport.totalSeconds, 5400)
assert.equal(annualReport.totalChars, 15000)
assert.equal(annualReport.readingDays, 2)
assert.equal(annualReport.finishedBooks, 1)
assert.equal(annualReport.monthly[0].totalSeconds, 3600)
assert.equal(annualReport.monthly[1].totalSeconds, 1800)
assert.equal(annualReport.monthly[11].totalSeconds, 0)
assert.deepEqual(plain(annualReport.topTags[0]), { name: '科幻', totalSeconds: 5400 })
assert.deepEqual(plain(annualReport.topSeries[0]), { name: '银河', totalSeconds: 3600 })
assert.equal(
  readingInsights.buildAnnualReportInsight(annualReport),
  '这一年你在 2 个月留下阅读记录，1月最集中；《A》投入最多（1.0 小时），常读标签是“科幻”，读完 1 本。',
)
const bookAnnualReport = readingInsights.buildAnnualReadingReport(annualRows, annualBooks, 2026, { bookIdentity: 'a' })
assert.equal(bookAnnualReport.scope, 'book')
assert.equal(bookAnnualReport.rangeTitle, 'A')
assert.equal(bookAnnualReport.totalSeconds, 3600)
assert.equal(bookAnnualReport.totalChars, 10000)
assert.equal(bookAnnualReport.readingDays, 1)
assert.equal(bookAnnualReport.finishedBooks, 1)
assert.equal(bookAnnualReport.statusText, '已读完')
assert.equal(bookAnnualReport.readingSpeedCharsPerMinute, 167)
assert.deepEqual(
  plain(readingInsights.sanitizeAnnualReportMetrics(bookAnnualReport, [])),
  ['reading_days', 'longest_streak', 'book_status'],
)
assert.equal(
  readingInsights.getAnnualReportMetricDisplay(bookAnnualReport, 'total_duration').label,
  '本书时长',
)
assert.equal(
  readingInsights.buildAnnualReportInsight(bookAnnualReport),
  '你读完了《A》，阅读集中在 1月；累计 1.0 小时、1 个阅读日，平均约 167 字/分。',
)
const emptyAnnualReport = readingInsights.buildAnnualReadingReport([], [], 2026)
assert.equal(emptyAnnualReport.totalSeconds, 0)
assert.equal(emptyAnnualReport.totalChars, 0)
assert.equal(emptyAnnualReport.topBooks.length, 0)
assert.equal(emptyAnnualReport.monthly.length, 12)
assert.equal(emptyAnnualReport.monthly.every(month => month.totalSeconds === 0), true)

const periodRows = [
  { date: '2026-01-01', bookIdentity: 'a', bookTitle: 'A', bookAuthor: 'AA', durationSeconds: 600, charCount: 1200, updatedAt: 1 },
  { date: '2026-01-05', bookIdentity: 'b', bookTitle: 'B', bookAuthor: 'BB', durationSeconds: 1200, charCount: 2400, updatedAt: 2 },
  { date: '2026-01-06', bookIdentity: 'a', bookTitle: 'A', bookAuthor: 'AA', durationSeconds: 1800, charCount: 3600, updatedAt: 3 },
  { date: '2026-01-07', bookIdentity: 'a', bookTitle: 'A', bookAuthor: 'AA', durationSeconds: 600, charCount: 1200, updatedAt: 4 },
  { date: '2025-12-31', bookIdentity: 'a', bookTitle: 'A', bookAuthor: 'AA', durationSeconds: 999, charCount: 999, updatedAt: 5 },
]
const fixedNow = new Date(2026, 0, 7)
const calendarWeekRange = readingInsights.buildReadingReportRange('week', {
  weekMode: 'calendarWeek',
  now: fixedNow,
})
assert.deepEqual(plain(calendarWeekRange), {
  period: 'week',
  weekMode: 'calendarWeek',
  monthMode: null,
  yearMode: null,
  startDate: '2026-01-05',
  endDate: '2026-01-07',
  title: '本周阅读周报',
  rangeTitle: '2026-01-05 至 2026-01-07',
  fileLabel: '2026-01-05_2026-01-07-自然周周报',
})
const calendarWeekReport = readingInsights.buildReadingPeriodReport(periodRows, annualBooks, calendarWeekRange)
assert.equal(calendarWeekReport.totalSeconds, 3600)
assert.equal(calendarWeekReport.totalChars, 7200)
assert.equal(calendarWeekReport.readingDays, 3)
assert.equal(calendarWeekReport.activeBooks, 2)
assert.equal(calendarWeekReport.daily.length, 3)
assert.equal(calendarWeekReport.rhythmDaily.length, 3)
assert.equal(calendarWeekReport.topBooks[0].title, 'A')
const last7Range = readingInsights.buildReadingReportRange('week', {
  weekMode: 'last7Days',
  now: fixedNow,
})
const last7Report = readingInsights.buildReadingPeriodReport(periodRows, annualBooks, last7Range)
assert.equal(last7Range.startDate, '2026-01-01')
assert.equal(last7Report.totalSeconds, 4200)
assert.equal(last7Report.daily.length, 7)
const calendarMonthRange = readingInsights.buildReadingReportRange('month', {
  monthMode: 'calendarMonth',
  now: fixedNow,
})
assert.deepEqual(plain(calendarMonthRange), {
  period: 'month',
  weekMode: null,
  monthMode: 'calendarMonth',
  yearMode: null,
  startDate: '2026-01-01',
  endDate: '2026-01-07',
  title: '自然月阅读月报',
  rangeTitle: '2026-01-01 至 2026-01-07',
  fileLabel: '2026-01-01_2026-01-07-自然月月报',
})
const calendarMonthReport = readingInsights.buildReadingPeriodReport(periodRows, annualBooks, calendarMonthRange)
assert.equal(calendarMonthReport.totalSeconds, 4200)
assert.equal(calendarMonthReport.totalChars, 8400)
assert.equal(calendarMonthReport.readingDays, 4)
assert.equal(calendarMonthReport.daily.length, 7)
assert.equal(calendarMonthReport.rhythmDaily.length, 7)
assert.equal(calendarMonthReport.topBooks[0].title, 'A')
const last30Range = readingInsights.buildReadingReportRange('month', {
  monthMode: 'last30Days',
  now: fixedNow,
})
const last30Report = readingInsights.buildReadingPeriodReport(periodRows, annualBooks, last30Range)
assert.equal(last30Range.startDate, '2025-12-09')
assert.equal(last30Range.endDate, '2026-01-07')
assert.equal(last30Report.totalSeconds, 5199)
assert.equal(last30Report.readingDays, 5)
assert.equal(last30Report.daily.length, 30)
assert.equal(last30Report.topBooks[0].title, 'A')
assert.equal(
  readingInsights.buildReadingPeriodReportHtml(calendarMonthReport).includes('自然月阅读月报'),
  true,
)
const last365Range = readingInsights.buildReadingReportRange('year', {
  yearMode: 'last365Days',
  now: fixedNow,
})
assert.deepEqual(plain(last365Range), {
  period: 'year',
  weekMode: null,
  monthMode: null,
  yearMode: 'last365Days',
  startDate: '2025-01-08',
  endDate: '2026-01-07',
  title: '过去365天阅读年报',
  rangeTitle: '2025-01-08 至 2026-01-07',
  fileLabel: '2025-01-08_2026-01-07-过去365天年报',
})
const last365Report = readingInsights.buildReadingPeriodReport(periodRows, annualBooks, last365Range)
assert.equal(last365Report.totalSeconds, 5199)
assert.equal(last365Report.readingDays, 5)
assert.equal(last365Report.daily.length, 365)
assert.equal(last365Report.monthly.length, 13)
assert.equal(last365Report.monthly.find(month => month.month === '2025-12')?.totalSeconds, 999)
assert.equal(last365Report.monthly.find(month => month.month === '2026-01')?.totalSeconds, 4200)
assert.equal(
  readingInsights.buildReadingPeriodReportInsight(last365Report).startsWith('过去365天你读了 5 天'),
  true,
)
const dailyRange = readingInsights.buildReadingReportRange('day', { now: fixedNow })
const dailyReport = readingInsights.buildReadingPeriodReport(periodRows, annualBooks, dailyRange, { bookIdentity: 'a' })
assert.equal(dailyReport.scope, 'book')
assert.equal(dailyReport.totalSeconds, 600)
assert.equal(dailyReport.rangeTitle, 'A · 2026-01-07')
assert.equal(dailyReport.daily.length, 1)
assert.equal(dailyReport.rhythmDaily.length, 7)
assert.equal(dailyReport.rhythmDaily[0].date, '2026-01-01')
assert.equal(dailyReport.rhythmDaily[6].date, '2026-01-07')
assert.equal(dailyReport.rhythmDaily.reduce((sum, day) => sum + day.durationSeconds, 0), 3000)
assert.equal(
  readingInsights.buildReadingPeriodReportHtml(calendarWeekReport).includes('本周阅读周报'),
  true,
)

const pagination = loadTsModule('src/utils/pagination.ts')
const slices = [
  { startChar: 0, endChar: 10, bodyEndInSlice: 10 },
  { startChar: 10, endChar: 20, bodyEndInSlice: 20 },
  { startChar: 20, endChar: 30, bodyEndInSlice: 30 },
]
assert.equal(pagination.findPageForOffsetInSlices(slices, 15), 1)
assert.equal(pagination.findPageForOffsetInSlices(slices, 99), 2)
assert.equal(pagination.findPageForOffsetInSlices([], 5), 0)

const bookshelfManagement = loadTsModule('src/utils/bookshelfManagement.ts')
const managedBook = { title: '银河漫游指南', author: 'Douglas Adams', tags: ['科幻', '喜剧'], series: '银河', readingStatus: 'reading' }
assert.equal(bookshelfManagement.matchesBookshelfFilters(managedBook, {
  query: 'douglas', tag: '科幻', series: '银河', status: 'reading',
}), true)
assert.equal(bookshelfManagement.matchesBookshelfFilters(managedBook, {
  query: 'douglas', tag: '科幻', series: '银河', status: 'finished',
}), false)
assert.deepEqual(plain(bookshelfManagement.addBookTags(['科幻'], [' 科幻 ', '', '长篇', '长篇'])), ['科幻', '长篇'])
assert.deepEqual(plain(bookshelfManagement.removeBookTags(['科幻', '长篇'], [' 科幻 '])), ['长篇'])
const duplicateMatches = bookshelfManagement.detectDuplicates([
  { key: 'existing-a', title: '同名书', author: '作者', contentSha256: 'hash-a' },
  { key: 'existing-b', title: '另一册', author: '另一人', contentSha256: 'hash-b' },
], [
  { key: 'exact-first', title: '同名书', author: '作者', contentSha256: 'hash-b' },
  { key: 'metadata', title: '  同名书 ', author: '作者', contentSha256: 'hash-c' },
  { key: 'same-batch', title: '新书', author: '新作者', contentSha256: 'hash-new' },
  { key: 'same-batch-copy', title: '新书', author: '新作者', contentSha256: 'hash-other' },
])
assert.equal(duplicateMatches.get('exact-first'), 'exact_content')
assert.equal(duplicateMatches.get('metadata'), 'same_title_author')
assert.equal(duplicateMatches.get('same-batch-copy'), 'same_title_author')
const exportNames = new Set(['原书名.txt'])
assert.equal(bookshelfManagement.uniqueExportFileName('原书名.txt', '.txt', exportNames), '原书名 (2).txt')
assert.equal(bookshelfManagement.uniqueExportFileName('原书名.txt', '.txt', exportNames), '原书名 (3).txt')

const searchText = loadTsModule('src/utils/searchText.ts')
assert.deepEqual(plain(searchText.findAllSearchMatches('AaAa', 'aa')), [0, 1, 2])
assert.deepEqual(plain(searchText.findAllSearchMatches('中文中文', '中文')), [0, 2])

const quoteShare = loadTsModule('src/utils/quoteShare.ts')
assert.equal(quoteShare.quoteTextFromPageLines([
  { kind: 'title', text: '第一章 标题' },
  { kind: 'body', text: '正文第一句。' },
  { kind: 'body', text: '正文第二句。' },
]), '正文第一句。正文第二句。')
const quoteSource = `${'前'.repeat(50)}选中文字${'后'.repeat(50)}`
assert.deepEqual(plain(quoteShare.quoteContextExcerpt(quoteSource, 50, 54)), {
  before: '前'.repeat(40), after: '后'.repeat(40),
})
assert.deepEqual(plain(quoteShare.quoteContextExcerpt('开头选中结尾', 0, 4)), { before: '', after: '结尾' })

const sleepTimer = loadTsModule('src/utils/ttsSleepTimer.ts')
assert.equal(sleepTimer.ttsSliderProgressToMs(36), 180 * 60_000)
assert.equal(sleepTimer.ttsPreciseToMs(23, 59, 59), 86_399_000)
assert.deepEqual(plain(sleepTimer.ttsMsToPrecise(3_661_000)), [1, 1, 1])
assert.equal(sleepTimer.ttsRemaining(12_000, sleepTimer.ttsDeadlineFrom(10_000, 5_000)), 3_000)
assert.equal(sleepTimer.ttsRemaining(20_000, 15_000), 0)

const searchIndex = loadTsModule('electron/searchIndex.ts')
const searchIndexDir = mkdtempSync(resolve(tmpdir(), 'pacilread-search-test-'))
try {
  const index = new searchIndex.PersistentBookSearchIndex(searchIndexDir)
  const indexedChapters = [
    { id: 1, title: '第一章', orderIndex: 0, fingerprint: 'v1', text: 'AaAa 与 中文中文' },
  ]
  assert.equal(index.isReady(7, indexedChapters, []), false)
  const searchResults = index.search(7, indexedChapters, [], 'aa')
  assert.deepEqual(plain(searchResults.map(item => item.charOffset)), [0, 1, 2])
  assert.equal(index.isReady(7, indexedChapters, []), true)
  assert.equal(index.isReady(7, [{ ...indexedChapters[0], fingerprint: 'v2' }], []), false)
  assert.equal(index.isReady(7, indexedChapters, [{ id: 1, updatedAt: 2, active: true, regex: false, pattern: 'Aa', replacement: 'B' }]), false)
  assert.deepEqual(plain(index.search(8, indexedChapters, [], '中文').map(item => item.charOffset)), [7, 9])
} finally {
  rmSync(searchIndexDir, { recursive: true, force: true })
}

const parsers = loadTsModule('electron/parsers.ts')
assert.equal(parsers.escapeHtmlText('<b>A&B</b>'), '&lt;b&gt;A&amp;B&lt;/b&gt;')
assert.equal(parsers.stripHtmlTags('<p>正文</p><script>alert(1)</script><style>.x{}</style>'), '正文')
const chapters = parsers.splitTextIntoChapters('开头说明\n\n第一章：开始\n这里是正文\n\n第二章 继续\n更多正文')
assert.equal(chapters.length, 3)
assert.equal(chapters[0].title, '前言')
assert.equal(chapters[1].title, '第一章：开始')
assert.equal(chapters[2].title, '第二章 继续')
const htmlEscapedChapters = parsers.splitTextIntoChapters('第一章：开始\n<script>alert(1)</script>\nA & B < C')
assert.equal(htmlEscapedChapters[0].body.includes('&lt;script&gt;alert(1)&lt;/script&gt;'), true)
assert.equal(htmlEscapedChapters[0].body.includes('A &amp; B &lt; C'), true)

const uiMode = loadTsModule('src/utils/uiMode.ts')
assert.equal(uiMode.normalizeAppUiMode('modern'), 'modern')
assert.equal(uiMode.normalizeAppUiMode('classic'), 'classic')
assert.equal(uiMode.normalizeAppUiMode('other'), null)

assert.deepEqual(plain(uiMode.resolveInitialUiMode({})), {
  uiMode: 'modern',
  migratedFromLegacy: false,
  showModernPrompt: false,
  needsPersist: true,
})
assert.deepEqual(plain(uiMode.resolveInitialUiMode({
  readingStatsDeviceId: 'dev-1',
  viewMode: 'grid',
})), {
  uiMode: 'classic',
  migratedFromLegacy: true,
  showModernPrompt: true,
  needsPersist: true,
})
assert.deepEqual(plain(uiMode.resolveInitialUiMode({
  app_ui_mode: 'classic',
  app_ui_mode_migrated_from_legacy: 'true',
  app_modern_ui_prompt_dismissed: 'true',
})), {
  uiMode: 'classic',
  migratedFromLegacy: true,
  showModernPrompt: false,
  needsPersist: false,
})
assert.deepEqual(plain(uiMode.resolveInitialUiMode({
  app_ui_mode: 'modern',
  app_ui_mode_migrated_from_legacy: 'true',
  app_modern_ui_prompt_dismissed: 'true',
})), {
  uiMode: 'modern',
  migratedFromLegacy: true,
  showModernPrompt: false,
  needsPersist: false,
})
assert.deepEqual(plain(uiMode.resolveInitialUiMode({
  app_ui_mode: 'classic',
  app_ui_mode_migrated_from_legacy: 'false',
})), {
  uiMode: 'classic',
  migratedFromLegacy: false,
  showModernPrompt: false,
  needsPersist: false,
})

const appThemeConfig = loadTsModule('src/utils/appThemeConfig.ts')
assert.equal(appThemeConfig.parseColorHex('#1b61c9'), 0x1b61c9)
assert.equal(appThemeConfig.parseColorHex('FF00897B'), 0x00897b)
assert.equal(appThemeConfig.parseColorHex('not-a-color'), null)
assert.equal(appThemeConfig.formatColorHex(0x00897b), '#00897B')
const signedArgb = appThemeConfig.rgbToArgbInt32(0x1b61c9)
assert.equal(signedArgb < 0, true)
assert.equal(appThemeConfig.parseColorAny(signedArgb), 0x1b61c9)
assert.equal(appThemeConfig.parseColorAny('#D97706'), 0xd97706)

const exportedPreset = appThemeConfig.exportStandalonePresetJson({
  id: 'preset-1',
  name: '青碧方案',
  updatedAt: 1700000000000,
  config: {
    basePresetId: 'yunbai',
    classicPaletteLocked: false,
    pureBlack: false,
    primarySeedColor: 0x00897b,
    schemeVariant: 'vibrant',
    customSwatches: [0x00897b, 0xd97706],
  },
})
const importedPreset = appThemeConfig.importPresetFromJson(exportedPreset)
assert.equal(importedPreset.name, '青碧方案')
assert.equal(importedPreset.config.primarySeedColor, 0x00897b)
assert.equal(importedPreset.config.schemeVariant, 'vibrant')
assert.equal(importedPreset.config.classicPaletteLocked, false)
assert.deepEqual(plain(importedPreset.config.customSwatches), [0x00897b, 0xd97706])

const bareImported = appThemeConfig.importPresetFromJson(JSON.stringify({
  primarySeedColor: -2525434, // 0xFFD97706 signed 32-bit ARGB from Android
  schemeVariant: 'tonal',
  classicPaletteLocked: false,
  pureBlack: true,
}), '安卓导入')
assert.equal(bareImported.name, '安卓导入')
assert.equal(bareImported.config.primarySeedColor, 0xd97706)
assert.equal(bareImported.config.pureBlack, true)
assert.throws(() => appThemeConfig.importPresetFromJson('{bad json'), /无法解析 JSON/)
assert.throws(() => appThemeConfig.importPresetFromJson(JSON.stringify({ format: 'other', version: 1 })), /不支持/)

const dynamicPalette = loadTsModule('src/utils/dynamicPalette.ts')
assert.equal(dynamicPalette.resolveDynamicPalette({
  config: appThemeConfig.defaultAppThemeConfig(),
  isDark: false,
  darkStyle: 'yemu',
}), null)

for (const variant of appThemeConfig.APP_COLOR_SCHEME_VARIANTS.map(v => v.value)) {
  for (const mode of [
    { isDark: false, pureBlack: false },
    { isDark: true, pureBlack: false },
    { isDark: true, pureBlack: true },
  ]) {
    const palette = dynamicPalette.generateDynamicPalette({
      seed: 0x00897b,
      variant,
      isDark: mode.isDark,
      pureBlack: mode.pureBlack,
    })
    assert.equal(dynamicPalette.contrastRatio(palette.text, palette.surface) >= 7.0, true, `${variant} ${mode.isDark} text contrast`)
    assert.equal(dynamicPalette.contrastRatio(palette.secondaryText, palette.surface) >= 4.5, true, `${variant} ${mode.isDark} secondary contrast`)
    assert.equal(dynamicPalette.contrastRatio(palette.accent, palette.surface) >= 3.4, true, `${variant} ${mode.isDark} accent contrast`)
    if (mode.isDark && mode.pureBlack) {
      assert.equal(palette.background, 0x000000)
    }
  }
}

assert.equal(dynamicPalette.extractSeedFromReaderPalette(0xcce8cf, 0x2a4b2a) !== appThemeConfig.DEFAULT_SEED_COLOR, true)
assert.equal(dynamicPalette.extractSeedFromReaderPalette(0xffffff, 0x111111), appThemeConfig.DEFAULT_SEED_COLOR)

// Stage 1B bookshelf alignment tests
assert.equal(
  bookshelfManagement.matchesBookshelfFilters(
    { title: '沙丘', author: '弗兰克·赫伯特', tags: ['科幻', '太空歌剧'], series: '沙丘系列', readingStatus: 'reading' },
    { query: '太空歌剧' },
  ),
  true,
)
assert.equal(
  bookshelfManagement.matchesBookshelfFilters(
    { title: '沙丘', author: '弗兰克·赫伯特', tags: ['科幻', '太空歌剧'], series: '沙丘系列', readingStatus: 'reading' },
    { tags: ['科幻', '太空歌剧'], tagMatchMode: 'all' },
  ),
  true,
)
assert.equal(
  bookshelfManagement.matchesBookshelfFilters(
    { title: '沙丘', author: '弗兰克·赫伯特', tags: ['科幻'], series: '沙丘系列', readingStatus: 'reading' },
    { tags: ['科幻', '太空歌剧'], tagMatchMode: 'all' },
  ),
  false,
)
assert.equal(
  bookshelfManagement.matchesBookshelfFilters(
    { title: '沙丘', author: '弗兰克·赫伯特', tags: ['科幻'], series: '沙丘系列', readingStatus: 'reading' },
    { tags: ['科幻', '太空歌剧'], tagMatchMode: 'any' },
  ),
  true,
)
assert.deepEqual(
  plain(bookshelfManagement.collectTagCounts([
    { tags: ['科幻', '长篇', '科幻'] },
    { tags: ['科幻', '历史'] },
    { tags: ['历史'] },
  ])),
  [
    { tag: '科幻', count: 2 },
    { tag: '历史', count: 2 },
    { tag: '长篇', count: 1 },
  ],
)
assert.deepEqual(
  plain(bookshelfManagement.collectSeriesCounts([
    { series: '地球往事' },
    { series: '地球往事' },
    { series: '' },
    { series: '凡人流' },
  ])),
  [
    { series: '地球往事', count: 2 },
    { series: '凡人流', count: 1 },
  ],
)
assert.deepEqual(
  plain(bookshelfManagement.extractFolderTags(['  科幻  ', '.hidden', '赛博   朋克', '科幻', '这是一个超过二十四个字符的超级长目录名称测试一下截断'])),
  ['科幻', '赛博 朋克', '这是一个超过二十四个字符的超级长目录名称测试一下'],
)
assert.deepEqual(
  plain(bookshelfManagement.extractFolderTags(['D:\\Books\\科幻\\经典\\.hidden\\赛博 朋克'])),
  ['Books', '科幻', '经典', '赛博 朋克'],
)
assert.deepEqual(
  plain(bookshelfManagement.extractFolderTags(['科幻\\经典', '.git\\sub'])),
  ['科幻', '经典', 'sub'],
)
assert.equal(bookshelfManagement.toggleTagInCommaString('科幻, 历史', '长篇'), '科幻, 历史, 长篇')
assert.equal(bookshelfManagement.toggleTagInCommaString('科幻, 历史', '科幻'), '历史')
assert.equal(bookshelfManagement.clearSpecificSeriesFromValue('地球往事', ['凡人流', '地球往事']), true)
assert.equal(bookshelfManagement.clearSpecificSeriesFromValue('沙丘', ['凡人流', '地球往事']), false)

// Phase 4 M6 tests: sorting, format badge, failed import retry, filter defaults & glass material helpers
const sortSample = [
  { title: '乙书', pinned: false, lastReadAt: 200, progressIndex: 1, chapterCount: 10, readingStatus: 'reading' },
  { title: '丙书', pinned: true, lastReadAt: 50, progressIndex: 0, chapterCount: 10, readingStatus: 'unread' },
  { title: '甲书', pinned: false, lastReadAt: 100, progressIndex: 8, chapterCount: 10, readingStatus: 'reading' },
  { title: '丁书', pinned: false, lastReadAt: 150, progressIndex: 2, chapterCount: 10, readingStatus: 'finished' },
]
assert.deepEqual(
  plain(bookshelfManagement.sortBookshelfBooks(sortSample, 'recent').map(b => b.title)),
  ['丙书', '乙书', '丁书', '甲书'],
)
assert.deepEqual(
  plain(bookshelfManagement.sortBookshelfBooks(sortSample, 'title').map(b => b.title)),
  ['丙书', '丁书', '甲书', '乙书'],
)
assert.deepEqual(
  plain(bookshelfManagement.sortBookshelfBooks(sortSample, 'progress').map(b => b.title)),
  ['丙书', '丁书', '甲书', '乙书'],
)
assert.equal(bookshelfManagement.normalizeBookshelfSortOrder('unknown'), 'recent')
assert.equal(bookshelfManagement.normalizeBookshelfSortOrder('progress'), 'progress')

assert.equal(bookshelfManagement.getBookFormatBadge('/Users/demo/books/novel.epub'), 'EPUB')
assert.equal(bookshelfManagement.getBookFormatBadge('C:\\Books\\Story.TXT'), 'TXT')
assert.equal(bookshelfManagement.getBookFormatBadge('/tmp/paper.Pdf'), 'PDF')
assert.equal(bookshelfManagement.getBookFormatBadge('/tmp/noext'), '')
assert.equal(bookshelfManagement.getBookFormatBadge(null), '')

assert.deepEqual(
  plain(bookshelfManagement.collectFailedImportPaths([
    { filePath: '/a.txt', fileName: 'a.txt', status: 'imported' },
    { filePath: '/b.epub', fileName: 'b.epub', status: 'failed', reason: 'bad zip' },
    { filePath: '/c.txt', fileName: 'c.txt', status: 'skipped' },
    { filePath: '/b.epub', fileName: 'b.epub', status: 'failed', reason: 'bad zip' },
    { filePath: '/d.pdf', fileName: 'd.pdf', status: 'failed', reason: 'corrupt' },
  ])),
  ['/b.epub', '/d.pdf'],
)

const pinTagDef = settingsSchema.SETTINGS_SCHEMA.find(def => def.key === 'bookshelf_pin_tag_filter')
const pinSeriesDef = settingsSchema.SETTINGS_SCHEMA.find(def => def.key === 'bookshelf_pin_series_filter')
const pinStatusDef = settingsSchema.SETTINGS_SCHEMA.find(def => def.key === 'bookshelf_pin_status_filter')
assert.equal(settingsSchema.readSetting({}, pinTagDef), false)
assert.equal(settingsSchema.readSetting({}, pinSeriesDef), false)
assert.equal(settingsSchema.readSetting({}, pinStatusDef), false)
assert.equal(settingsSchema.readSetting({ bookshelf_pin_tag_filter: 'true' }, pinTagDef), true)
assert.equal(settingsSchema.readSetting({ bookshelf_pin_status_filter: 'true' }, pinStatusDef), true)

const platformGlass = loadTsModule('src/utils/platformGlass.ts')
assert.equal(platformGlass.normalizeWinBackgroundMaterial('mica'), 'mica')
assert.equal(platformGlass.normalizeWinBackgroundMaterial('tabbed'), 'tabbed')
assert.equal(platformGlass.normalizeWinBackgroundMaterial('acrylic'), 'acrylic')
assert.equal(platformGlass.normalizeWinBackgroundMaterial('none'), 'none')
assert.equal(platformGlass.normalizeWinBackgroundMaterial('invalid'), 'mica')
assert.equal(platformGlass.normalizeFloatingGlassMode('liquid'), 'liquid')
assert.equal(platformGlass.normalizeFloatingGlassMode('acrylic'), 'acrylic')
assert.equal(platformGlass.normalizeFloatingGlassMode('off'), 'off')
assert.equal(platformGlass.normalizeFloatingGlassMode('other'), null)
assert.equal(platformGlass.resolveDefaultFloatingGlassMode('mac'), 'liquid')
assert.equal(platformGlass.resolveDefaultFloatingGlassMode('darwin'), 'liquid')
assert.equal(platformGlass.resolveDefaultFloatingGlassMode('win'), 'acrylic')
assert.equal(platformGlass.resolveDefaultFloatingGlassMode('linux'), 'acrylic')

const touchNav = loadTsModule('src/utils/touchNavigation.ts')
// Vertical scroll with right drift -> must NOT go back
assert.equal(
  touchNav.shouldTriggerSwipeBack({
    startClientX: 200,
    startX: 200,
    startY: 500,
    endX: 310,
    endY: 280,
    durationMs: 260,
  }),
  false,
)
// Left-edge vertical scroll -> must NOT go back
assert.equal(
  touchNav.shouldTriggerSwipeBack({
    startClientX: 20,
    startX: 20,
    startY: 500,
    endX: 110,
    endY: 380,
    durationMs: 260,
  }),
  false,
)
// Blocked slider/input target -> must NOT go back
assert.equal(
  touchNav.shouldTriggerSwipeBack({
    startClientX: 16,
    startX: 16,
    startY: 300,
    endX: 146,
    endY: 304,
    durationMs: 220,
    blockedTarget: true,
  }),
  false,
)
// Multi-touch, cancelled, and slow drag -> must NOT go back
assert.equal(
  touchNav.shouldTriggerSwipeBack({
    startClientX: 18,
    startX: 18,
    startY: 300,
    endX: 140,
    endY: 306,
    durationMs: 220,
    multiTouch: true,
  }),
  false,
)
assert.equal(
  touchNav.shouldTriggerSwipeBack({
    startClientX: 18,
    startX: 18,
    startY: 300,
    endX: 140,
    endY: 306,
    durationMs: 220,
    cancelled: true,
  }),
  false,
)
assert.equal(
  touchNav.shouldTriggerSwipeBack({
    startClientX: 18,
    startX: 18,
    startY: 300,
    endX: 140,
    endY: 306,
    durationMs: 1100,
  }),
  false,
)
// Clean left-edge horizontal swipe -> SHOULD go back
assert.equal(
  touchNav.shouldTriggerSwipeBack({
    startClientX: 18,
    startX: 18,
    startY: 300,
    endX: 128,
    endY: 312,
    durationMs: 240,
  }),
  true,
)

if (process.env.PACILREAD_IDENTITY_SNAPSHOT) {
  const snapshotDir = process.env.PACILREAD_IDENTITY_SNAPSHOT
  const snapshot = (name) => JSON.parse(readFileSync(resolve(snapshotDir, name), 'utf8'))
  const rawBooks = snapshot('books.json')
  const rawBookmarks = snapshot('bookmarks.json')
  const rawStats = snapshot('readingStats.json')
  const restoredBooks = await bookIdentity.canonicalizeBooks(rawBooks)
  const restoredBookmarks = await bookIdentity.canonicalizeBookmarks(rawBookmarks)
  const restoredStats = await bookIdentity.canonicalizeStats(rawStats)
  assert.deepEqual(plain(restoredBooks.map(book => book.id)), rawBooks.map(book => book.id))
  assert.deepEqual(plain(restoredBookmarks.map(bookmark => bookmark.id)), rawBookmarks.map(bookmark => bookmark.id))
  assert.equal(restoredBooks.every(book => book.readingStatsKey !== ''), true)
  const localBooks = restoredBooks.map(book => ({ ...book, id: book.id + 1000 }))
  const remapped = syncDiff.remapRemoteSyncEntityIds(
    { books: localBooks, chapters: [], rules: [], themes: [], bookmarks: [], readingStats: [] },
    { books: restoredBooks, chapters: [], rules: [], themes: [], bookmarks: [], readingStats: restoredStats },
  )
  assert.deepEqual(plain(remapped.books.map(book => book.id)), plain(localBooks.map(book => book.id)))
  if (restoredStats.length) {
    const withDuplicate = await bookIdentity.canonicalizeStats([...rawStats, { ...restoredStats[0] }])
    const total = rows => rows.reduce((sum, row) => sum + row.durationSeconds, 0)
    assert.equal(total(withDuplicate), total(restoredStats))
  }
  console.log(`real snapshot metadata passed: ${rawBooks.length} books, ${rawBookmarks.length} bookmarks, ${rawStats.length} stats rows`)
}

console.log('logic tests passed')
