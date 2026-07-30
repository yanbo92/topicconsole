import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import vm from 'node:vm'

import ts from 'typescript'

const sourceUrl = new URL('../src/pages/settings/lib/exportSettings.ts', import.meta.url)
const source = await readFile(sourceUrl, 'utf8')
const transpiled = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2020,
  },
  fileName: sourceUrl.pathname,
  reportDiagnostics: true,
})

const errors = transpiled.diagnostics?.filter((diagnostic) => diagnostic.category === ts.DiagnosticCategory.Error) ?? []
assert.deepEqual(errors, [])

const loadedModule = { exports: {} }
vm.runInNewContext(transpiled.outputText, {
  exports: loadedModule.exports,
  module: loadedModule,
})
const { runSettingsExport } = loadedModule.exports

function effects(exportSettings) {
  const calls = {
    success: 0,
    failure: 0,
  }
  return {
    calls,
    dependencies: {
      exportSettings,
      notifySuccess: () => { calls.success += 1 },
      notifyFailure: () => { calls.failure += 1 },
    },
  }
}

test('cancelled export does not show a toast', async () => {
  const { calls, dependencies } = effects(async () => ({ cancelled: true }))

  await runSettingsExport(dependencies)

  assert.deepEqual(calls, {
    success: 0,
    failure: 0,
  })
})

test('completed export shows success', async () => {
  const { calls, dependencies } = effects(async () => ({ cancelled: false }))

  await runSettingsExport(dependencies)

  assert.deepEqual(calls, {
    success: 1,
    failure: 0,
  })
})

test('failed export shows failure without success', async () => {
  const { calls, dependencies } = effects(async () => {
    throw new Error('write failed')
  })

  await runSettingsExport(dependencies)

  assert.deepEqual(calls, {
    success: 0,
    failure: 1,
  })
})
