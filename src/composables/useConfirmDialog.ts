import { readonly, ref } from 'vue'

export interface ConfirmDialogOptions {
  title: string
  message: string
  confirmText?: string
  cancelText?: string
  tone?: 'primary' | 'danger'
}

export interface AlertDialogOptions {
  title: string
  message: string
  confirmText?: string
}

interface ActiveDialogState {
  mode: 'confirm' | 'alert'
  title: string
  message: string
  confirmText: string
  cancelText: string
  tone: 'primary' | 'danger'
  resolve: (result: boolean) => void
}

const activeDialog = ref<ActiveDialogState | null>(null)
const pendingQueue: Array<() => void> = []

function showNext() {
  if (activeDialog.value || pendingQueue.length === 0) return
  const next = pendingQueue.shift()
  next?.()
}

export function confirmDialog(options: ConfirmDialogOptions): Promise<boolean> {
  return new Promise<boolean>((resolve) => {
    const enqueue = () => {
      activeDialog.value = {
        mode: 'confirm',
        title: options.title,
        message: options.message,
        confirmText: options.confirmText || '确定',
        cancelText: options.cancelText || '取消',
        tone: options.tone || 'primary',
        resolve: (result: boolean) => {
          activeDialog.value = null
          resolve(result)
          showNext()
        },
      }
    }
    if (activeDialog.value) pendingQueue.push(enqueue)
    else enqueue()
  })
}

export function alertDialog(options: AlertDialogOptions): Promise<void> {
  return new Promise<void>((resolve) => {
    const enqueue = () => {
      activeDialog.value = {
        mode: 'alert',
        title: options.title,
        message: options.message,
        confirmText: options.confirmText || '知道了',
        cancelText: '',
        tone: 'primary',
        resolve: () => {
          activeDialog.value = null
          resolve()
          showNext()
        },
      }
    }
    if (activeDialog.value) pendingQueue.push(enqueue)
    else enqueue()
  })
}

export function resolveActiveDialog(result: boolean): void {
  activeDialog.value?.resolve(result)
}

export function useConfirmDialogState() {
  return {
    activeDialog: readonly(activeDialog),
    resolveActiveDialog,
  }
}
