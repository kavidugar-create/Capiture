import { spawnSync } from 'node:child_process'
import { globSync } from 'node:fs'
import { basename, resolve } from 'node:path'
import { build } from 'vite'

// Compile the same TypeScript and asset imports used by the game. Node runs
// each suite in its own process without opening a browser or a test server.
const suites = globSync('src/**/*.test.ts')
const input = Object.fromEntries(suites.map(file => [basename(file, '.ts'), resolve(file)]))
const outDir = 'node_modules/.cache/capiture-tests'
await build({
  configFile: false,
  logLevel: 'error',
  mode: 'test',
  define: { 'import.meta.env.DEV': 'true' },
  build: {
    ssr: true, target: 'node24', outDir, emptyOutDir: false,
    rolldownOptions: { input, output: { entryFileNames: '[name].mjs', chunkFileNames: 'shared/[hash].mjs' } },
  },
})
const tests = Object.keys(input).map(id => resolve(outDir, id + '.mjs'))
const result = spawnSync(process.execPath, ['--test', ...tests], { stdio: 'inherit' })
process.exitCode = result.status ?? 1

