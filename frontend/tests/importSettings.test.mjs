import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import vm from 'node:vm'

import ts from 'typescript'

const sourceUrl = new URL('../src/pages/settings/lib/importSettings.ts', import.meta.url)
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
const { runSettingsImport } = loadedModule.exports

function effects(importSettings) {
  const calls = {
    loadProfiles: 0,
    success: 0,
    failure: 0,
  }
  return {
    calls,
    dependencies: {
      importSettings,
      loadProfiles: async () => { calls.loadProfiles += 1 },
      notifySuccess: () => { calls.success += 1 },
      notifyFailure: () => { calls.failure += 1 },
    },
  }
}

test('cancelled import does not reload profiles or show a toast', async () => {
  const { calls, dependencies } = effects(async () => ({
    cancelled: true,
    imported: 0,
    skipped: 0,
  }))

  await runSettingsImport(dependencies)

  assert.deepEqual(calls, {
    loadProfiles: 0,
    success: 0,
    failure: 0,
  })
})

test('completed import reloads profiles and shows success', async () => {
  const { calls, dependencies } = effects(async () => ({
    cancelled: false,
    imported: 1,
    skipped: 0,
  }))

  await runSettingsImport(dependencies)

  assert.deepEqual(calls, {
    loadProfiles: 1,
    success: 1,
    failure: 0,
  })
})

test('completed import with no imported profiles does not reload or show success', async () => {
  const { calls, dependencies } = effects(async () => ({
    cancelled: false,
    imported: 0,
    skipped: 1,
  }))

  await runSettingsImport(dependencies)

  assert.deepEqual(calls, {
    loadProfiles: 0,
    success: 0,
    failure: 0,
  })
})

test('failed import shows failure without reloading profiles', async () => {
  const { calls, dependencies } = effects(async () => {
    throw new Error('invalid backup')
  })

  await runSettingsImport(dependencies)

  assert.deepEqual(calls, {
    loadProfiles: 0,
    success: 0,
    failure: 1,
  })
})
