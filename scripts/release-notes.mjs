// Run with Node 22+ and --experimental-strip-types. Use the same entries as the About page.
import { readFileSync } from 'node:fs'
import { changelogItems } from '../src/data/changelog.ts'

const version = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version
const tag = process.argv[2]
if (!/^v\d+\.\d+\.\d+$/.test(tag) || tag !== 'v' + version) {
  throw new Error('Release tag must match package.json')
}
const matches = changelogItems.filter(item => item.version === version)
if (matches.length !== 1 || matches[0] !== changelogItems[0]) {
  throw new Error('Add one entry for the release at the top of src/data/changelog.ts')
}
const { changes } = matches[0]
if (!Array.isArray(changes) || !changes.length || changes.some(line => typeof line !== 'string' || !line.trim())) {
  throw new Error('Empty release notes')
}
console.log(['## 更新日志', '', ...changes.map(line => '- ' + line.trim())].join('\n'))
