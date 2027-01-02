import { onUnmounted, ref, type Ref } from 'vue'
import { saveSetting } from './useSettings'

export type UpdaterStateKind =
  | 'idle'
  | 'checking'
  | 'available'
  | 'up-to-date'
  | 'downloading'
  | 'installing'
  | 'downloaded'
  | 'error'
  | 'info'

export function useUpdaterStatus(silentUpdate: Ref<boolean>) {
  const appVersion = ref('')
  const updateStatus = ref('')
  const updateDetail = ref('')
  const updateStateKind = ref<UpdaterStateKind>('idle')
  const updateAvailable = ref(false)
  const updateReady = ref(false)
  const isDownloading = ref(false)
  const isInstalling = ref(false)
  const updateManual = ref(false)

  let offUpdaterStatus: (() => void) | null = null
  let autoInstallOnDownloaded = false
  let installTimer: ReturnType<typeof setTimeout> | null = null

  const clearInstallTimer = () => {
    if (installTimer !== null) {
      clearTimeout(installTimer)
      installTimer = null
    }
  }

  const triggerSilentInstall = async () => {
    try {
      const result = await window.electronAPI.updater.installSilent()
      if (result === false) {
        isInstalling.value = false
        updateReady.value = !updateManual.value
        updateStateKind.value = 'error'
        updateStatus.value = '自动安装未启动，请点击立即安装重试'
      }
    } catch (error) {
      isInstalling.value = false
      updateReady.value = !updateManual.value
      updateStateKind.value = 'error'
      updateStatus.value = '自动安装失败'
      updateDetail.value = error instanceof Error ? error.message : String(error)
    }
  }

  const handleStatus = (data: { status: string; version?: string; percent?: number; message?: string }) => {
    switch (data.status) {
      case 'checking':
        updateStateKind.value = 'checking'
        updateStatus.value = '正在检查更新...'
        updateManual.value = false
        break
      case 'available':
        updateStateKind.value = 'available'
        updateStatus.value = `发现新版本 v${data.version}`
        updateAvailable.value = true
        updateReady.value = false
        updateManual.value = false
        isDownloading.value = false
        isInstalling.value = false
        break
      case 'up-to-date':
        updateStateKind.value = 'up-to-date'
        updateStatus.value = '已是最新版本'
        updateManual.value = false
        isDownloading.value = false
        isInstalling.value = false
        break
      case 'downloading':
        updateStateKind.value = 'downloading'
        updateStatus.value = silentUpdate.value || autoInstallOnDownloaded
          ? `正在下载 ${data.percent}%（完成后自动安装并重启）`
          : `正在下载 ${data.percent}%`
        isDownloading.value = true
        break
      case 'downloaded':
        updateAvailable.value = false
        isDownloading.value = false
        if (silentUpdate.value || autoInstallOnDownloaded) {
          autoInstallOnDownloaded = false
          updateReady.value = false
          isInstalling.value = true
          updateStateKind.value = 'installing'
          updateStatus.value = '下载完成，正在静默安装并自动重启...'
          clearInstallTimer()
          installTimer = setTimeout(() => {
            installTimer = null
            void triggerSilentInstall()
          }, 450)
        } else {
          updateReady.value = true
          updateStateKind.value = 'downloaded'
          updateStatus.value = '下载完成，可立即安装'
        }
        break
      case 'error':
        clearInstallTimer()
        autoInstallOnDownloaded = false
        updateStateKind.value = 'error'
        updateStatus.value = '更新失败'
        updateDetail.value = data.message || ''
        isDownloading.value = false
        isInstalling.value = false
        break
      case 'unsupported':
        clearInstallTimer()
        autoInstallOnDownloaded = false
        updateStateKind.value = 'info'
        updateStatus.value = '免安装版需手动更新'
        updateDetail.value = data.message || ''
        isDownloading.value = false
        isInstalling.value = false
        break
      case 'manual':
        clearInstallTimer()
        autoInstallOnDownloaded = false
        updateStateKind.value = 'info'
        updateStatus.value = 'macOS 需手动更新'
        updateDetail.value = data.message || ''
        updateAvailable.value = false
        updateReady.value = false
        updateManual.value = true
        isDownloading.value = false
        isInstalling.value = false
        break
    }
  }

  const initializeUpdaterStatus = async () => {
    try { appVersion.value = await window.electronAPI.app.getVersion() } catch (_) { appVersion.value = '?.?.?' }
    offUpdaterStatus?.()
    offUpdaterStatus = window.electronAPI.updater.onStatus(handleStatus)
  }

  const checkForUpdate = async () => {
    clearInstallTimer()
    autoInstallOnDownloaded = false
    updateStateKind.value = 'checking'
    updateStatus.value = '正在检查更新...'
    updateDetail.value = ''
    updateAvailable.value = false
    updateReady.value = false
    updateManual.value = false
    isDownloading.value = false
    isInstalling.value = false
    await window.electronAPI.updater.check()
  }

  const downloadUpdate = async () => {
    clearInstallTimer()
    autoInstallOnDownloaded = silentUpdate.value
    updateStateKind.value = 'downloading'
    updateStatus.value = autoInstallOnDownloaded ? '准备下载并自动更新...' : '准备下载...'
    updateDetail.value = ''
    updateAvailable.value = false
    updateReady.value = false
    isDownloading.value = true
    isInstalling.value = false
    await window.electronAPI.updater.download()
  }

  const installNow = () => {
    if (silentUpdate.value) {
      isInstalling.value = true
      updateStateKind.value = 'installing'
      updateStatus.value = '正在静默安装并自动重启...'
      void triggerSilentInstall()
    } else {
      window.electronAPI.updater.install()
    }
  }

  const toggleSilentUpdate = async () => {
    await saveSetting('silentUpdate', silentUpdate.value ? 'true' : 'false')
  }

  onUnmounted(() => {
    clearInstallTimer()
    offUpdaterStatus?.()
    offUpdaterStatus = null
  })

  return {
    appVersion,
    updateStatus,
    updateDetail,
    updateStateKind,
    updateAvailable,
    updateReady,
    isDownloading,
    isInstalling,
    updateManual,
    initializeUpdaterStatus,
    checkForUpdate,
    downloadUpdate,
    installNow,
    toggleSilentUpdate,
  }
}
