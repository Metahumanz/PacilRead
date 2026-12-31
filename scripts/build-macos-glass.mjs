import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

if (process.platform !== 'darwin') {
  console.log(`[macos-glass] skipped on ${process.platform}`)
  process.exit(0)
}

function parseTargetArch() {
  const args = process.argv.slice(2)
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--arch' && args[i + 1]) {
      return args[i + 1]
    }
    if (args[i].startsWith('--arch=')) {
      return args[i].slice('--arch='.length)
    }
  }
  return process.arch
}

function findNodeIncludeDir() {
  const candidates = [
    process.env.NODE_INCLUDE_DIR,
    join(dirname(process.execPath), '..', 'include', 'node'),
    '/usr/local/include/node',
    '/opt/homebrew/include/node',
  ].filter(Boolean)

  for (const dir of candidates) {
    if (existsSync(join(dir, 'node_api.h'))) {
      return dir
    }
  }

  throw new Error(
    `Could not locate node_api.h. Checked: ${candidates.join(', ')}. Set NODE_INCLUDE_DIR if using a custom Node install.`,
  )
}

function compileSlice(sourcePath, outputPath, clangArch, includeDir) {
  execFileSync(
    'clang++',
    [
      '-std=c++17',
      '-ObjC++',
      '-fobjc-arc',
      '-O2',
      '-mmacosx-version-min=11.0',
      '-dynamiclib',
      '-undefined',
      'dynamic_lookup',
      '-I',
      includeDir,
      '-framework',
      'Cocoa',
      '-framework',
      'AppKit',
      '-arch',
      clangArch,
      sourcePath,
      '-o',
      outputPath,
    ],
    { stdio: 'inherit' },
  )
}

const target = parseTargetArch()
const rootDir = process.cwd()
const sourcePath = resolve(rootDir, 'native/macos-liquid-glass/macos_liquid_glass.mm')
const outputDir = resolve(rootDir, 'dist-electron/native')
const outputPath = join(outputDir, 'macos_liquid_glass.node')

if (!existsSync(sourcePath)) {
  throw new Error(`Missing native source file: ${sourcePath}`)
}

const includeDir = findNodeIncludeDir()
mkdirSync(outputDir, { recursive: true })

if (target === 'universal') {
  const tempDir = mkdtempSync(join(tmpdir(), 'pacilread-macos-glass-'))
  try {
    const armSlice = join(tempDir, 'arm64.node')
    const x64Slice = join(tempDir, 'x64.node')
    compileSlice(sourcePath, armSlice, 'arm64', includeDir)
    compileSlice(sourcePath, x64Slice, 'x86_64', includeDir)
    execFileSync('lipo', ['-create', armSlice, x64Slice, '-output', outputPath], { stdio: 'inherit' })
  } finally {
    rmSync(tempDir, { recursive: true, force: true })
  }
} else {
  const clangArch = target === 'x64' || target === 'x86_64' ? 'x86_64' : 'arm64'
  compileSlice(sourcePath, outputPath, clangArch, includeDir)
}

console.log(`[macos-glass] built ${outputPath} (${target}) using headers from ${includeDir}`)
