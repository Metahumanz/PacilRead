<script setup lang="ts">
import { onMounted, ref } from 'vue'

let cachedBarMapUrl: string | null = null

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val))
}

function roundedBoxDistance(px: number, py: number, halfW: number, halfH: number, radius: number): number {
  const qx = Math.abs(px) - halfW + radius
  const qy = Math.abs(py) - halfH + radius
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - radius
}

function roundedBoxNormal(px: number, py: number, halfW: number, halfH: number, radius: number): [number, number] {
  const qx = Math.abs(px) - halfW + radius
  const qy = Math.abs(py) - halfH + radius
  let nx = 0
  let ny = 0
  if (qx > 0 && qy > 0) {
    const len = Math.hypot(qx, qy) || 1
    nx = qx / len
    ny = qy / len
  } else if (qx > qy) {
    nx = 1
    ny = 0
  } else {
    nx = 0
    ny = 1
  }
  return [px < 0 ? -nx : nx, py < 0 ? -ny : ny]
}

function getOrBuildBevelMapUrl(): string {
  if (cachedBarMapUrl) return cachedBarMapUrl
  if (typeof document === 'undefined') return ''

  const width = 256
  const height = 64
  const radius = 28
  const bevel = 14
  const halfW = width * 0.5
  const halfH = height * 0.5

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''

  const imageData = ctx.createImageData(width, height)
  const data = imageData.data

  for (let y = 0; y < height; y++) {
    const py = y + 0.5 - halfH
    for (let x = 0; x < width; x++) {
      const px = x + 0.5 - halfW
      const d = roundedBoxDistance(px, py, halfW, halfH, radius)
      const inset = Math.max(-d, 0)
      const rise = 1 - clamp(inset / bevel, 0, 1)
      const depth = 1 - Math.sqrt(Math.max(0, 1 - rise * rise))
      const [nx, ny] = roundedBoxNormal(px, py, halfW, halfH, radius)
      const dx = -nx * depth
      const dy = -ny * depth

      const idx = (y * width + x) * 4
      data[idx] = clamp(Math.round(128 + dx * 127), 0, 255)
      data[idx + 1] = clamp(Math.round(128 + dy * 127), 0, 255)
      data[idx + 2] = 128
      data[idx + 3] = 255
    }
  }

  ctx.putImageData(imageData, 0, 0)
  cachedBarMapUrl = canvas.toDataURL('image/png')
  return cachedBarMapUrl
}

const barMapUrl = ref('')

onMounted(() => {
  barMapUrl.value = getOrBuildBevelMapUrl()
})
</script>

<template>
  <svg
    v-if="barMapUrl"
    width="0"
    height="0"
    aria-hidden="true"
    class="fixed pointer-events-none opacity-0 w-0 h-0 overflow-hidden"
  >
    <defs>
      <filter
        id="pacil-prism-glass-bar"
        x="0%"
        y="0%"
        width="100%"
        height="100%"
        color-interpolation-filters="sRGB"
      >
        <feImage
          :href="barMapUrl"
          x="0%"
          y="0%"
          width="100%"
          height="100%"
          preserveAspectRatio="none"
          result="bevelMap"
        />
        <feDisplacementMap
          in="SourceGraphic"
          in2="bevelMap"
          scale="16"
          xChannelSelector="R"
          yChannelSelector="G"
          result="refracted"
        />
      </filter>
    </defs>
  </svg>
</template>
