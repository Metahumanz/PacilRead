/// <reference types="vite/client" />

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<{}, {}, any>
  export default component
}

export interface ElectronAPI {
  data: {
    backupIdentityMigration: () => Promise<string>
    readEntity: (entityType: string) => Promise<any>
    writeEntity: (entityType: string, data: unknown) => Promise<void>
  }
  library: {
    importBook: (filePath: string, allowDuplicate?: boolean, initialTags?: string[]) => Promise<ImportBookResult>
    scanBookFolder: (folderPath: string, maxFiles?: number) => Promise<ScannedFolderBook[]>
    deleteBook: (bookId: number) => Promise<{ success: boolean }>
    deleteBooks: (bookIds: number[]) => Promise<{ deleted: number }>
    batchClassifyBooks: (bookIds: number[], operation: BatchClassificationOperation) => Promise<{ updated: number }>
    exportBooks: (bookIds: number[]) => Promise<{ canceled: boolean; success: number; failed: number }>
    getSize: () => Promise<{ sizeBytes: number; chapterTextBytes: number; jsonDataBytes: number; totalBytes: number }>
    getBookshelfBooks: () => Promise<BookSummary[]>
    getBookSummary: (bookId: number) => Promise<BookSummary | null>
    getMostRecentBook: () => Promise<BookSummary | null>
    updateBook: (bookId: number, fields: Partial<BookSummary>) => Promise<BookSummary | null>
    flushProgressSync: (bookId: number, fields: Partial<BookSummary>) => BookSummary | null
    getBookChapterList: (bookId: number) => Promise<ChapterMeta[]>
    getChapterContentBatch: (bookId: number, chapterIds: number[]) => Promise<ChapterContent[]>
    getChapterTextExcerpt: (bookId: number, chapterId: number, charOffset: number, maxChars?: number) => Promise<string>
    getBookIdsWithFileGzipChapters: () => Promise<number[]>
    hasBookChapterTextFiles: (bookId: number) => Promise<boolean>
    createBookChapterTextZip: (bookId: number) => Promise<string | null>
    extractBookChapterTextZip: (zipPath: string, bookId?: number) => Promise<number>
    getManagedFileIntegrity: (filePath: string) => Promise<{ size: number; sha256: string }>
    isSearchIndexReady: (bookId: number) => Promise<boolean>
    searchBook: (bookId: number, query: string) => Promise<BookSearchResult[]>
  }
  dialog: {
    openFile: () => Promise<string | null>
    openFolder: () => Promise<string | null>
    openImage: () => Promise<string | null>
    saveTextFile: (options: {
      defaultPath: string
      content: string
      filters?: Array<{ name: string; extensions: string[] }>
    }) => Promise<{ success: boolean; canceled?: boolean; filePath?: string }>
    saveBinaryFile: (options: {
      defaultPath: string
      dataUrl: string
      filters?: Array<{ name: string; extensions: string[] }>
    }) => Promise<{ success: boolean; canceled?: boolean; filePath?: string }>
  }
  clipboard: {
    writeImage: (dataUrl: string) => Promise<{ success: boolean }>
  }
  win: {
    setAspectRatio: (ratio: number) => Promise<void>
    setFullScreen: (isFull: boolean) => Promise<void>
    setControlsVisible: (visible: boolean) => Promise<void>
    setAlwaysOnTop: (isTop: boolean) => Promise<void>
    minimize: () => Promise<void>
    toggleMaximize: () => Promise<void>
    close: () => Promise<void>
    getIsMaximized: () => Promise<boolean>
    getDisplayRefreshRate: () => Promise<number>
    usesClassicIcon: () => Promise<boolean>
    setClassicIcon: (classic: boolean) => Promise<void>
    setNativeTheme: (mode: 'system' | 'light' | 'dark') => Promise<void>
    setBackgroundMaterial: (material: 'mica' | 'tabbed' | 'acrylic' | 'none') => Promise<'mica' | 'tabbed' | 'acrylic' | 'none'>
    getPlatformGlassInfo: () => Promise<{
      platform: string
      nativeLiquidGlassSupported: boolean
      nativeLiquidGlassActive: boolean
    }>
    setNativeGlassVisible: (visible: boolean) => Promise<boolean>
    setNativeGlassFrame: (rect: { x: number; y: number; width: number; height: number; cornerRadius?: number } | null) => Promise<boolean>
    onMaximized: (cb: (val: boolean) => void) => () => void
    onFullScreen: (cb: (val: boolean) => void) => () => void
    onDisplayRefreshRateChanged: (cb: (hz: number) => void) => () => void
  }
  font: {
    getSystemFonts: () => Promise<string[]>
  }
  updater: {
    check: () => Promise<boolean>
    download: () => Promise<boolean>
    install: () => Promise<boolean>
    installSilent: () => Promise<boolean>
    onStatus: (cb: (data: { status: string; version?: string; percent?: number; message?: string }) => void) => () => void
  }
  app: {
    getVersion: () => Promise<string>
    getPlatform: () => Promise<string>
    getPath: (name: string) => Promise<string>
    quit: () => Promise<void>
    copyCover: (sourcePath: string) => Promise<{ success: boolean; filename?: string; error?: string }>
    onMenuAction: (cb: (action: string) => void) => () => void
  }
  webdav: {
    request: (opts: { url: string; method: string; headers?: Record<string, string>; body?: string }) => Promise<{ status?: number; data?: string; error?: string }>
    uploadFile: (localPath: string, remoteUrl: string, auth: string) => Promise<{ success: boolean; status?: number; error?: string }>
    downloadFile: (remoteUrl: string, localPath: string, auth: string) => Promise<{ success: boolean; status?: number; error?: string }>
  }
  tts: {
    getEdgeVoices: () => Promise<any[]>
    synthesize: (text: string, voice?: string, rate?: number) => Promise<{ success: boolean; audioBuffer?: Uint8Array; error?: string }>
    synthesizeMimo: (text: string, apiKey: string, voice?: string) => Promise<{ success: boolean; audioBuffer?: Uint8Array; error?: string }>
    startMimo: (text: string, apiKey: string, voice?: string) => Promise<void>
    stopMimo: () => Promise<void>
    onMimoChunk: (cb: (chunk: Uint8Array) => void) => () => void
    onMimoDone: (cb: () => void) => () => void
    onMimoError: (cb: (err: string) => void) => () => void
  }
}

export interface BookSummary {
  id: number
  title: string
  author: string | null
  bookType: string
  readingStatsKey: string
  tags: string[]
  series: string
  seriesIndex?: number
  readingStatus: 'unread' | 'reading' | 'finished'
  progressIndex: number
  progressOffset: number
  progressOffsetKind?: 'page' | 'char'
  lastReadAt: number
  pinned: boolean
  currentChapterTitle: string
  chapterCount: number
  coverFile: string | null
  sourceFile: string | null
  createdAt: number
  updatedAt: number
  sourceDisplayName?: string
  contentSha256?: string
}

export type ImportBookResult =
  | { status: 'imported'; bookId: number; chapterCount: number }
  | { status: 'duplicate'; matchType: 'exact_content' | 'same_title_author'; title: string; author: string | null }

export type BatchClassificationOperation =
  | { type: 'addTags' | 'removeTags'; tags: string[] }
  | { type: 'setSeries'; series: string }
  | { type: 'clearSpecificSeries'; seriesList: string[] }
  | { type: 'setReadingStatus'; status: 'unread' | 'reading' | 'finished' }

export interface ScannedFolderBook {
  filePath: string
  fileName: string
  relativePath: string
  relativeDirectory: string
  format: 'txt' | 'epub' | 'pdf'
  fileSize: number
  folderTags: string[]
  duplicateMatch?: 'exact_content' | 'same_title_author' | null
}

export interface BookSearchResult {
  chapterIndex: number
  chapterTitle: string
  snippet: string
  charOffset: number
}

export interface ChapterMeta {
  id: number
  title: string
  order_index: number
  body_text_storage: string
  body_text_missing: number
  body_text_size?: number
}

export interface ChapterContent extends ChapterMeta {
  body: string
  body_text: string
  body_text_fallback: string | null
}

declare global {
  interface Window {
    electronAPI: ElectronAPI
  }
}
