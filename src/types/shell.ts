import type { AppIconName } from '../components/common/AppIcon.vue'

export interface HomeNavItem {
  key: 'bookshelf' | 'stats' | 'bookmarks' | 'settings'
  label: string
  icon: string
  iconName: AppIconName
  visible: boolean
  active: boolean
  select: () => void
}
