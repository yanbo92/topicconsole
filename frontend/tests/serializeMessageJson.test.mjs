import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import vm from 'node:vm'

import ts from 'typescript'

const sourceUrl = new URL('../src/shared/lib/serializeMessageJson.ts', import.meta.url)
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
const { serializeMessageJson } = loadedModule.exports

function message(overrides = {}) {
  return {
    topic: 'persistent://public/default/test',
    partition: 0,
    ledgerId: 1,
    entryId: 2,
    batchIdx: -1,
    key: '',
    value: '{"id":1}',
    timestamp: '2026-07-28T00:00:00Z',
    headers: [],
    ...overrides,
  }
}

test('exports the complete valid JSON value without the message envelope', () => {
  const content = serializeMessageJson(message({
    value: '{"projected":true}',
    detailValue: '{"complete":true}',
  }), true)

  assert.deepEqual(JSON.parse(content), { complete: true })
})

test('falls back to the message envelope for a non-JSON value', () => {
  const original = message({ value: 'plain text' })

  assert.deepEqual(JSON.parse(serializeMessageJson(original, true)), original)
})

test('keeps the message envelope when value-only export is disabled', () => {
  const original = message()

  assert.deepEqual(JSON.parse(serializeMessageJson(original, false)), original)
})
