import { computed, onMounted, onUnmounted, ref, toRaw, watch } from 'vue'
import { useSettings } from './useSettings'
import { useDataStore } from './useDataStore'
import { useSync } from './useSync'
import { confirmDialog } from './useConfirmDialog'
import { notifyError, notifySuccess } from './useNotifications'
import { perfLog, perfNow } from '../utils/perf'
import {
  collectFailedImportPaths,
  collectSeriesCounts,
  collectTagCounts,
  matchesBookshelfFilters,
  normalizeBookshelfSortOrder,
  sortBookshelfBooks,
  type BookshelfSortOrder,
  type BookshelfTagMatchMode,
  type FolderImportResultRecord,
} from '../utils/bookshelfManagement'
import { normalizeSeriesIndex, normalizeTags, type ReadingStatus } from '../utils/bookMetadata'
import { getErrorMessage } from '../utils/errorMessage'
import type { BatchClassificationOperation, ScannedFolderBook } from '../types/entities'

export interface BookDisplay {
  id: number
  title: string
  author: string | null
  coverFile: string | null
  sourceFile: string | null
  progressIndex: number
  progressOffset: number
  progressOffsetKind?: 'page' | 'char'
  lastReadAt: number
  pinned: boolean
  currentChapterTitle: string
  chapterCount: number
  tags: string[]
  series: string
  seriesIndex?: number
  readingStatus: ReadingStatus
}

export interface FolderImportProgress {
  current: number
  total: number
  imported: number
  skipped: number
  failed: number
  currentTitle: string
}

export interface FolderImportFailedItem {
  filePath: string
  fileName: string
  reason: string
}

export function useBookshelf(options: { onOpenBook: (bookId: number) => void }) {
  const settings = useSettings()
  const {
    viewMode,
    bookshelfShowAddEntry,
    bookshelfProgressPrefetchLimit,
    bookshelfPinTagFilter,
    bookshelfPinSeriesFilter,
    bookshelfPinStatusFilter,
    bookshelfShowsQuickTagStrip,
    bookshelfSortOrder,
    settingsLoaded,
    saveSetting,
  } = settings
  const {
    canDownloadProgressFromWebdav,
    getApplicableProgressFromWebdav,
    rememberPrefetchedProgressFromWebdav,
  } = useSync()

  const books = ref<BookDisplay[]>([])
  const loading = ref(true)
  const importing = ref(false)
  const progressSyncStatus = ref('')
  const managementMode = ref(false)
  const selectedBookIds = ref<Set<number>>(new Set())

  // Multi-dimensional filters
  const selectedTags = ref<string[]>([])
  const tagMatchMode = ref<BookshelfTagMatchMode>('all')
  const showAllTagsDialog = ref(false)
  const selectedSeries = ref('')
  const selectedStatus = ref('')
  const searchQuery = ref('')
  const showFilterPanel = ref(false)

  // Single-book metadata editor
  const editingBook = ref<BookDisplay | null>(null)
  const savingMetadata = ref(false)

  // Batch classification
  const batchWorking = ref(false)
  const showBatchClassification = ref(false)
  const classificationStep = ref<'actions' | 'input' | 'status' | 'clearSeries'>('actions')
  const classificationAction = ref<'addTags' | 'removeTags' | 'setSeries' | 'clearSpecificSeries' | null>(null)
  const classificationValue = ref('')
  const classificationError = ref('')
  const selectedClearSeries = ref<string[]>([])

  // Folder batch import
  const showFolderImport = ref(false)
  const folderImportRoot = ref('')
  const folderImportItems = ref<ScannedFolderBook[]>([])
  const folderImportScanning = ref(false)
  const folderImportRunning = ref(false)
  const folderImportFinished = ref(false)
  const folderImportFailedItems = ref<FolderImportFailedItem[]>([])
  const folderImportLastOptions = ref<{ attachFolderTags: boolean; skipDuplicates: boolean }>({
    attachFolderTags: true,
    skipDuplicates: true,
  })
  const folderImportProgress = ref<FolderImportProgress>({
    current: 0,
    total: 0,
    imported: 0,
    skipped: 0,
    failed: 0,
    currentTitle: '',
  })

  let progressPrefetchRun = 0
  let progressSyncStatusTimer: number | null = null

  const invalidateDataStore = () => {
    const dataStore = useDataStore()
    dataStore.dataLoaded.value = false
  }

  const sortBooks = (items: BookDisplay[]) => sortBookshelfBooks(items, bookshelfSortOrder.value)

  const filteredBooks = computed(() => {
    const matched = books.value.filter(book => matchesBookshelfFilters(book, {
      query: searchQuery.value,
      tags: selectedTags.value,
      tagMatchMode: tagMatchMode.value,
      series: selectedSeries.value,
      status: selectedStatus.value,
    }))
    return sortBookshelfBooks(matched, bookshelfSortOrder.value)
  })

  const tagCounts = computed(() => collectTagCounts(books.value))
  const seriesCounts = computed(() => collectSeriesCounts(books.value))
  const availableTags = computed(() => tagCounts.value.map(item => item.tag))
  const availableSeries = computed(() => seriesCounts.value.map(item => item.series))
  const hasActiveFilters = computed(() => (
    selectedTags.value.length > 0 || Boolean(selectedSeries.value || selectedStatus.value)
  ))
  const selectedCount = computed(() => selectedBookIds.value.size)
  const allFilteredSelected = computed(() => (
    filteredBooks.value.length > 0
    && filteredBooks.value.every(book => selectedBookIds.value.has(book.id))
  ))

  const selectedBooksSeriesList = computed(() => {
    const set = new Set<string>()
    for (const book of books.value) {
      if (!selectedBookIds.value.has(book.id)) continue
      const s = String(book.series || '').trim()
      if (s) set.add(s)
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'zh-CN'))
  })

  const bookshelfStatusText = computed(() => (
    progressSyncStatus.value || (hasActiveFilters.value || searchQuery.value.trim()
      ? `匹配 ${filteredBooks.value.length} 本，共 ${books.value.length} 本`
      : `共 ${filteredBooks.value.length} 本书籍`)
  ))

  const clearProgressSyncStatusTimer = () => {
    if (progressSyncStatusTimer !== null) {
      window.clearTimeout(progressSyncStatusTimer)
      progressSyncStatusTimer = null
    }
  }

  const showProgressSyncFailure = () => {
    progressSyncStatus.value = '云端进度同步失败，已展示本地进度'
    clearProgressSyncStatusTimer()
    progressSyncStatusTimer = window.setTimeout(() => {
      progressSyncStatus.value = ''
      progressSyncStatusTimer = null
    }, 3000)
  }

  const prefetchBookshelfProgress = async () => {
    const run = ++progressPrefetchRun
    clearProgressSyncStatusTimer()
    if (!canDownloadProgressFromWebdav() || books.value.length === 0 || bookshelfProgressPrefetchLimit.value <= 0) {
      progressSyncStatus.value = ''
      return
    }

    const candidates = books.value
      .slice(0, bookshelfProgressPrefetchLimit.value)
      .map(book => ({ ...book }))
    let failures = 0

    for (let index = 0; index < candidates.length; index++) {
      if (run !== progressPrefetchRun) return
      progressSyncStatus.value = `正在同步云端阅读进度 ${index + 1}/${candidates.length}...`
      const book = candidates[index]

      try {
        const remote = await getApplicableProgressFromWebdav(book)
        if (!remote || run !== progressPrefetchRun) continue
        if (book.chapterCount <= 0 || remote.durChapterIndex >= book.chapterCount) continue

        const progressPatch = {
          progressIndex: remote.durChapterIndex,
          progressOffset: Math.max(0, remote.durChapterPos),
          progressOffsetKind: 'char' as const,
          lastReadAt: remote.durChapterTime,
          currentChapterTitle: remote.durChapterTitle || book.currentChapterTitle,
          readingStatus: (book.readingStatus === 'finished' ? 'finished' : 'reading') as ReadingStatus,
        }
        const updatedBook = await window.electronAPI.library.updateBook(book.id, progressPatch)
        if (!updatedBook || run !== progressPrefetchRun) continue
        const syncedProgress = {
          progressIndex: updatedBook.progressIndex,
          progressOffset: updatedBook.progressOffset,
          progressOffsetKind: updatedBook.progressOffsetKind,
          lastReadAt: updatedBook.lastReadAt,
          currentChapterTitle: updatedBook.currentChapterTitle,
          readingStatus: updatedBook.readingStatus,
        }
        rememberPrefetchedProgressFromWebdav({ ...book, ...syncedProgress }, remote, { appliedToLocal: true })

        books.value = sortBooks(books.value.map(item => {
          if (item.id !== book.id) return item
          return {
            ...item,
            ...syncedProgress,
          }
        }))
      } catch (error) {
        failures++
        console.error('Failed to prefetch WebDAV progress:', error)
      }
    }

    if (run !== progressPrefetchRun) return
    if (failures > 0) {
      showProgressSyncFailure()
    } else {
      progressSyncStatus.value = ''
    }
  }

  const fetchBooks = async () => {
    const startedAt = perfNow()
    let fetched = false
    try {
      loading.value = true
      books.value = sortBooks(await window.electronAPI.library.getBookshelfBooks())
      fetched = true
    } catch (error) {
      console.error('Failed to fetch books:', error)
    } finally {
      loading.value = false
      perfLog('bookshelf:fetchBooks', startedAt, `books=${books.value.length}`)
    }
    if (fetched) void prefetchBookshelfProgress()
  }

  const importSelectedFile = async (
    filePath: string,
    allowDuplicate = false,
    initialTags: string[] = [],
  ): Promise<boolean> => {
    const result = await window.electronAPI.library.importBook(filePath, allowDuplicate, initialTags)
    if (result.status === 'duplicate') {
      const reason = result.matchType === 'exact_content' ? '内容完全相同' : '书名和作者相同'
      const confirmed = await confirmDialog({
        title: '发现重复书籍',
        message: `检测到${reason}的书籍：《${result.title}》\n确定仍然导入吗？`,
        confirmText: '仍然导入',
        cancelText: '取消',
      })
      if (confirmed) {
        return importSelectedFile(filePath, true, initialTags)
      }
      return false
    }
    console.log(`Imported ${result.chapterCount} chapters`)
    return true
  }

  const addBook = async () => {
    if (importing.value) return
    const filePath = await window.electronAPI.dialog.openFile()
    if (!filePath) return
    try {
      importing.value = true
      const imported = await importSelectedFile(filePath)
      if (imported) {
        invalidateDataStore()
        await fetchBooks()
        notifySuccess('书籍导入成功')
      }
    } catch (error) {
      console.error('Failed to add book:', error)
      notifyError(getErrorMessage(error, '导入失败，请检查文件格式'))
    } finally {
      importing.value = false
    }
  }

  // ---- Folder batch import ----
  const openFolderImportFromPath = async (folderPath: string) => {
    if (!folderPath || folderImportScanning.value || folderImportRunning.value) return
    folderImportRoot.value = folderPath
    folderImportItems.value = []
    folderImportFinished.value = false
    folderImportFailedItems.value = []
    folderImportProgress.value = { current: 0, total: 0, imported: 0, skipped: 0, failed: 0, currentTitle: '' }
    showFolderImport.value = true
    folderImportScanning.value = true
    try {
      folderImportItems.value = await window.electronAPI.library.scanBookFolder(folderPath, 500)
    } catch (error) {
      console.error('Failed to scan book folder:', error)
      notifyError(getErrorMessage(error, '扫描文件夹失败'))
      showFolderImport.value = false
    } finally {
      folderImportScanning.value = false
    }
  }

  const openFolderImport = async () => {
    if (folderImportScanning.value || folderImportRunning.value) return
    const folderPath = await window.electronAPI.dialog.openFolder()
    if (!folderPath) return
    await openFolderImportFromPath(folderPath)
  }

  const closeFolderImport = () => {
    if (folderImportRunning.value) return
    showFolderImport.value = false
    folderImportFinished.value = false
    folderImportFailedItems.value = []
  }

  const executeFolderImportQueue = async (
    queue: ScannedFolderBook[],
    opts: { attachFolderTags: boolean; skipDuplicates: boolean },
    options: { isRetry?: boolean; previousImported?: number; previousSkipped?: number } = {},
  ) => {
    folderImportRunning.value = true
    folderImportFinished.value = false
    folderImportLastOptions.value = { ...opts }
    const baseImported = options.isRetry ? (options.previousImported || 0) : 0
    const baseSkipped = options.isRetry ? (options.previousSkipped || 0) : 0
    folderImportProgress.value = {
      current: 0,
      total: queue.length,
      imported: baseImported,
      skipped: baseSkipped,
      failed: 0,
      currentTitle: '',
    }

    const records: FolderImportResultRecord[] = []
    const failedItems: FolderImportFailedItem[] = []
    let runImported = 0

    try {
      for (let i = 0; i < queue.length; i++) {
        const item = queue[i]
        folderImportProgress.value.current = i + 1
        folderImportProgress.value.currentTitle = item.fileName
        if (opts.skipDuplicates && item.duplicateMatch) {
          folderImportProgress.value.skipped++
          records.push({ filePath: item.filePath, fileName: item.fileName, status: 'skipped' })
          continue
        }
        try {
          const tags = opts.attachFolderTags ? normalizeTags(toRaw(item.folderTags)) : []
          const res = await window.electronAPI.library.importBook(item.filePath, !opts.skipDuplicates, tags)
          if (res.status === 'imported') {
            folderImportProgress.value.imported++
            runImported++
            records.push({ filePath: item.filePath, fileName: item.fileName, status: 'imported' })
          } else {
            folderImportProgress.value.skipped++
            records.push({ filePath: item.filePath, fileName: item.fileName, status: 'skipped' })
          }
        } catch (error) {
          console.error('Folder item import failed:', item.filePath, error)
          const reason = getErrorMessage(error, '导入失败')
          folderImportProgress.value.failed++
          records.push({ filePath: item.filePath, fileName: item.fileName, status: 'failed', reason })
          failedItems.push({ filePath: item.filePath, fileName: item.fileName, reason })
        }
      }

      if (runImported > 0) {
        invalidateDataStore()
        await fetchBooks()
      }

      folderImportFailedItems.value = failedItems
      folderImportFinished.value = true

      const { imported, skipped, failed } = folderImportProgress.value
      const summary = `文件夹导入完成：成功 ${imported} 本` +
        (skipped > 0 ? `，跳过重复 ${skipped} 本` : '') +
        (failed > 0 ? `，失败 ${failed} 本` : '')
      if (failed > 0 && imported === 0) notifyError(summary)
      else if (failed > 0) notifyError(summary)
      else notifySuccess(summary)

      if (failed === 0) {
        showFolderImport.value = false
      }
    } finally {
      folderImportRunning.value = false
    }
  }

  const runFolderImport = async (
    selectedPaths: string[],
    opts: { attachFolderTags: boolean; skipDuplicates: boolean },
  ) => {
    if (folderImportRunning.value || selectedPaths.length === 0) return
    const targetSet = new Set(selectedPaths)
    const queue = folderImportItems.value.filter(item => targetSet.has(item.filePath))
    if (queue.length === 0) return
    await executeFolderImportQueue(queue, opts)
  }

  const retryFailedFolderImports = async () => {
    if (folderImportRunning.value || folderImportFailedItems.value.length === 0) return
    const failedPathSet = new Set(collectFailedImportPaths(
      folderImportFailedItems.value.map(item => ({
        filePath: item.filePath,
        fileName: item.fileName,
        status: 'failed' as const,
        reason: item.reason,
      })),
    ))
    const queue = folderImportItems.value.filter(item => failedPathSet.has(item.filePath))
    if (queue.length === 0) return
    await executeFolderImportQueue(queue, folderImportLastOptions.value, {
      isRetry: true,
      previousImported: folderImportProgress.value.imported,
      previousSkipped: folderImportProgress.value.skipped,
    })
  }

  // ---- Multi-tag & filter actions ----
  const toggleSelectedTag = (tag: string) => {
    const clean = String(tag || '').trim()
    if (!clean) return
    if (selectedTags.value.includes(clean)) {
      selectedTags.value = selectedTags.value.filter(t => t !== clean)
    } else {
      selectedTags.value = [...selectedTags.value, clean]
    }
  }

  const toggleTagMatchMode = () => {
    tagMatchMode.value = tagMatchMode.value === 'all' ? 'any' : 'all'
  }

  const setTagMatchMode = (mode: BookshelfTagMatchMode) => {
    tagMatchMode.value = mode
  }

  const clearSelectedTags = () => {
    selectedTags.value = []
  }

  const openAllTagsDialog = () => {
    showAllTagsDialog.value = true
  }

  const closeAllTagsDialog = () => {
    showAllTagsDialog.value = false
  }

  const clearFilters = () => {
    selectedTags.value = []
    selectedSeries.value = ''
    selectedStatus.value = ''
  }

  const setViewMode = async (mode: 'grid' | 'list') => {
    viewMode.value = mode
    await saveSetting('viewMode', mode)
  }

  const toggleFilterPanel = () => {
    showFilterPanel.value = !showFilterPanel.value
  }

  const setSortOrder = async (order: BookshelfSortOrder) => {
    const normalized = normalizeBookshelfSortOrder(order)
    bookshelfSortOrder.value = normalized
    await saveSetting('bookshelf_sort_order', normalized)
  }

  const setManagementMode = (enabled: boolean) => {
    managementMode.value = enabled
    if (!enabled) {
      selectedBookIds.value = new Set()
      showBatchClassification.value = false
    }
  }

  const toggleSelectAllFiltered = () => {
    const next = new Set(selectedBookIds.value)
    if (allFilteredSelected.value) {
      for (const book of filteredBooks.value) next.delete(book.id)
    } else {
      for (const book of filteredBooks.value) next.add(book.id)
    }
    selectedBookIds.value = next
  }

  const toggleBookSelection = (bookId: number) => {
    const next = new Set(selectedBookIds.value)
    if (next.has(bookId)) next.delete(bookId)
    else next.add(bookId)
    selectedBookIds.value = next
  }

  const handleBookClick = (bookId: number) => {
    if (managementMode.value) toggleBookSelection(bookId)
    else options.onOpenBook(bookId)
  }

  // ---- Single-book metadata editor ----
  const openBookMetadataEditor = (book: BookDisplay) => {
    editingBook.value = { ...book, tags: [...(book.tags || [])] }
  }

  const closeBookMetadataEditor = () => {
    if (savingMetadata.value) return
    editingBook.value = null
  }

  const saveBookMetadata = async (
    bookId: number,
    patch: {
      title: string
      author: string | null
      tags: string[]
      series: string
      seriesIndex?: number
      readingStatus: ReadingStatus
    },
  ) => {
    if (savingMetadata.value) return
    try {
      savingMetadata.value = true
      const safeTitle = patch.title.trim()
      if (!safeTitle) {
        notifyError('书名不能为空')
        return
      }
      await window.electronAPI.library.updateBook(bookId, {
        title: safeTitle,
        author: patch.author?.trim() || null,
        tags: normalizeTags(patch.tags),
        series: patch.series.trim(),
        seriesIndex: normalizeSeriesIndex(patch.seriesIndex),
        readingStatus: patch.readingStatus,
      })
      invalidateDataStore()
      await fetchBooks()
      editingBook.value = null
      notifySuccess('书籍信息已更新')
    } catch (error) {
      console.error('Failed to update book metadata:', error)
      notifyError(getErrorMessage(error, '更新书籍信息失败'))
    } finally {
      savingMetadata.value = false
    }
  }

  // ---- Batch classification ----
  const refreshAfterBatch = async () => {
    invalidateDataStore()
    await fetchBooks()
  }

  const openBatchClassification = () => {
    if (!selectedCount.value) return
    classificationStep.value = 'actions'
    classificationAction.value = null
    classificationValue.value = ''
    classificationError.value = ''
    selectedClearSeries.value = [...selectedBooksSeriesList.value]
    showBatchClassification.value = true
  }

  const closeBatchClassification = () => {
    if (batchWorking.value) return
    showBatchClassification.value = false
  }

  const applyBatchClassification = async (operation: BatchClassificationOperation) => {
    if (!selectedCount.value) return
    try {
      batchWorking.value = true
      await window.electronAPI.library.batchClassifyBooks(Array.from(selectedBookIds.value), operation)
      await refreshAfterBatch()
      showBatchClassification.value = false
      notifySuccess('批量分类已应用')
    } catch (error) {
      console.error('Batch classification failed:', error)
      classificationError.value = '分类更新失败，请重试'
      notifyError(getErrorMessage(error, '分类更新失败，请重试'))
    } finally {
      batchWorking.value = false
    }
  }

  const chooseClassificationAction = (
    action: 'addTags' | 'removeTags' | 'setSeries' | 'clearSeries' | 'clearSpecificSeries' | 'setStatus',
  ) => {
    classificationError.value = ''
    if (action === 'clearSeries') {
      void applyBatchClassification({ type: 'setSeries', series: '' })
      return
    }
    if (action === 'clearSpecificSeries') {
      selectedClearSeries.value = [...selectedBooksSeriesList.value]
      classificationAction.value = 'clearSpecificSeries'
      classificationStep.value = 'clearSeries'
      return
    }
    if (action === 'setStatus') {
      classificationStep.value = 'status'
      return
    }
    classificationAction.value = action
    classificationValue.value = ''
    classificationStep.value = 'input'
  }

  const submitClassificationInput = () => {
    const action = classificationAction.value
    if (!action || action === 'clearSpecificSeries') return
    classificationError.value = ''
    if (action === 'setSeries') {
      void applyBatchClassification({ type: 'setSeries', series: classificationValue.value.trim() })
      return
    }
    const tags = normalizeTags(classificationValue.value)
    if (!tags.length) {
      classificationError.value = '请输入至少一个标签'
      return
    }
    void applyBatchClassification({ type: action, tags })
  }

  const submitClearSpecificSeries = () => {
    if (selectedClearSeries.value.length === 0) {
      classificationError.value = '请至少选择一个系列'
      return
    }
    void applyBatchClassification({ type: 'clearSpecificSeries', seriesList: [...selectedClearSeries.value] })
  }

  const submitClassificationStatus = (status: ReadingStatus) => {
    void applyBatchClassification({ type: 'setReadingStatus', status })
  }

  const batchDelete = async () => {
    if (!selectedCount.value) return
    const confirmed = await confirmDialog({
      title: '批量删除书籍',
      message: `确定删除选中的 ${selectedCount.value} 本书吗？\n将同时删除章节、书签和本地文件。`,
      confirmText: '确认删除',
      cancelText: '取消',
      tone: 'danger',
    })
    if (!confirmed) return
    try {
      batchWorking.value = true
      const result = await window.electronAPI.library.deleteBooks(Array.from(selectedBookIds.value))
      selectedBookIds.value = new Set()
      await refreshAfterBatch()
      notifySuccess(`已删除 ${result.deleted} 本书籍`)
    } catch (error) {
      console.error('Batch delete failed:', error)
      notifyError(getErrorMessage(error, '批量删除失败，请重试'))
    } finally {
      batchWorking.value = false
    }
  }

  const batchExport = async () => {
    if (!selectedCount.value) return
    try {
      batchWorking.value = true
      const result = await window.electronAPI.library.exportBooks(Array.from(selectedBookIds.value))
      if (!result.canceled) {
        if (result.failed) notifyError(`导出完成：成功 ${result.success}，失败 ${result.failed}`)
        else notifySuccess(`已导出 ${result.success} 本书籍`)
      }
    } catch (error) {
      console.error('Batch export failed:', error)
      notifyError(getErrorMessage(error, '批量导出失败，请重试'))
    } finally {
      batchWorking.value = false
    }
  }

  const exportSingleBook = async (bookId: number) => {
    try {
      const result = await window.electronAPI.library.exportBooks([bookId])
      if (!result.canceled) {
        if (result.failed) notifyError('导出书籍失败')
        else notifySuccess('书籍已导出')
      }
    } catch (error) {
      console.error('Single book export failed:', error)
      notifyError(getErrorMessage(error, '导出书籍失败，请重试'))
    }
  }

  const deleteBook = async (bookId: number) => {
    const confirmed = await confirmDialog({
      title: '删除书籍',
      message: '确定要删除这本书吗？将同时清理章节和书签数据。',
      confirmText: '删除',
      cancelText: '取消',
      tone: 'danger',
    })
    if (!confirmed) return
    try {
      await window.electronAPI.library.deleteBook(bookId)
      invalidateDataStore()
      await fetchBooks()
      notifySuccess('书籍已删除')
    } catch (error) {
      console.error('Failed to delete book:', error)
      notifyError(getErrorMessage(error, '删除书籍失败，请重试'))
    }
  }

  const setCover = async (bookId: number) => {
    const filePath = await window.electronAPI.dialog.openImage()
    if (!filePath) return
    try {
      const result = await window.electronAPI.app.copyCover(filePath)
      if (!result.success) throw new Error(result.error || '复制封面失败')
      await window.electronAPI.library.updateBook(bookId, { coverFile: result.filename! })
      invalidateDataStore()
      await fetchBooks()
    } catch (error) {
      console.error('Failed to set cover:', error)
      notifyError(getErrorMessage(error, '设置封面失败，请重试'))
    }
  }

  const removeCover = async (bookId: number) => {
    try {
      await window.electronAPI.library.updateBook(bookId, { coverFile: null })
      invalidateDataStore()
      await fetchBooks()
    } catch (error) {
      console.error('Failed to remove cover:', error)
      notifyError(getErrorMessage(error, '移除封面失败，请重试'))
    }
  }

  const togglePin = async (book: BookDisplay) => {
    try {
      await window.electronAPI.library.updateBook(book.id, { pinned: !book.pinned })
      invalidateDataStore()
      await fetchBooks()
    } catch (error) {
      console.error('Failed to toggle pin:', error)
      notifyError(getErrorMessage(error, '更新置顶状态失败，请重试'))
    }
  }

  const formatDate = (epochMs: number) => {
    if (!epochMs) return ''
    return new Date(epochMs).toLocaleDateString('zh-CN')
  }

  const formatChapter = (book: BookDisplay) => {
    if (!book.chapterCount) return '暂无章节'
    const chapterNumber = Math.min(Math.max(book.progressIndex + 1, 1), book.chapterCount)
    return book.currentChapterTitle
      ? `第 ${chapterNumber} 章 ${book.currentChapterTitle}`
      : `第 ${chapterNumber} / ${book.chapterCount} 章`
  }

  const formatProgressPercent = (book: BookDisplay): number => {
    if (!book.chapterCount || book.chapterCount <= 0) return 0
    if (book.readingStatus === 'finished') return 100
    return Math.min(100, Math.max(0, Math.round(((book.progressIndex + 1) / book.chapterCount) * 100)))
  }

  onMounted(() => { void fetchBooks() })
  watch(settingsLoaded, (loaded) => {
    if (loaded && books.value.length > 0) void prefetchBookshelfProgress()
  })
  onUnmounted(() => {
    progressPrefetchRun++
    clearProgressSyncStatusTimer()
  })

  return {
    books,
    loading,
    importing,
    progressSyncStatus,
    managementMode,
    selectedBookIds,
    selectedTags,
    tagMatchMode,
    showAllTagsDialog,
    selectedSeries,
    selectedStatus,
    searchQuery,
    showFilterPanel,
    editingBook,
    savingMetadata,
    batchWorking,
    showBatchClassification,
    classificationStep,
    classificationAction,
    classificationValue,
    classificationError,
    selectedClearSeries,
    selectedBooksSeriesList,
    showFolderImport,
    folderImportRoot,
    folderImportItems,
    folderImportScanning,
    folderImportRunning,
    folderImportFinished,
    folderImportFailedItems,
    folderImportProgress,
    viewMode,
    bookshelfSortOrder,
    bookshelfShowAddEntry,
    bookshelfPinTagFilter,
    bookshelfPinSeriesFilter,
    bookshelfPinStatusFilter,
    bookshelfShowsQuickTagStrip,
    filteredBooks,
    tagCounts,
    seriesCounts,
    availableTags,
    availableSeries,
    hasActiveFilters,
    selectedCount,
    allFilteredSelected,
    bookshelfStatusText,
    fetchBooks,
    addBook,
    openFolderImport,
    openFolderImportFromPath,
    closeFolderImport,
    runFolderImport,
    retryFailedFolderImports,
    toggleSelectedTag,
    toggleTagMatchMode,
    setTagMatchMode,
    clearSelectedTags,
    openAllTagsDialog,
    closeAllTagsDialog,
    setViewMode,
    toggleFilterPanel,
    setSortOrder,
    setManagementMode,
    toggleSelectAllFiltered,
    toggleBookSelection,
    handleBookClick,
    openBookMetadataEditor,
    closeBookMetadataEditor,
    saveBookMetadata,
    clearFilters,
    openBatchClassification,
    closeBatchClassification,
    chooseClassificationAction,
    submitClassificationInput,
    submitClearSpecificSeries,
    submitClassificationStatus,
    openBook: options.onOpenBook,
    batchDelete,
    batchExport,
    exportSingleBook,
    deleteBook,
    setCover,
    removeCover,
    togglePin,
    formatDate,
    formatChapter,
    formatProgressPercent,
  }
}

export type UseBookshelfReturn = ReturnType<typeof useBookshelf>
