<script setup lang="ts">
import { ref } from 'vue'
import { useAppTheme } from '../composables/useAppTheme'
import { useBookshelf } from '../composables/useBookshelf'
import BookshelfClassicView from './bookshelf/BookshelfClassicView.vue'
import BookshelfModernView from './bookshelf/BookshelfModernView.vue'

const emit = defineEmits<{ (e: 'open-book', bookId: number): void }>()

const { appUiMode } = useAppTheme()
const modernViewRef = ref<InstanceType<typeof BookshelfModernView> | null>(null)

const bookshelf = useBookshelf({
  onOpenBook: (bookId) => emit('open-book', bookId),
})

defineExpose({
  triggerImport: () => bookshelf.addBook(),
  triggerFolderImport: () => bookshelf.openFolderImport(),
  openFolderImportFromPath: (folderPath: string) => bookshelf.openFolderImportFromPath(folderPath),
  focusSearch: () => {
    modernViewRef.value?.focusSearch()
  },
})
</script>

<template>
  <BookshelfModernView
    v-if="appUiMode === 'modern'"
    ref="modernViewRef"
    :bookshelf="bookshelf"
  />
  <BookshelfClassicView
    v-else
    :bookshelf="bookshelf"
  />
</template>
