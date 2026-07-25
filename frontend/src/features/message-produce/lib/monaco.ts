import { loader } from '@monaco-editor/react'
import * as monaco from 'monaco-editor/esm/vs/editor/editor.api2.js'
import EditorWorker from 'monaco-editor/esm/vs/editor/editor.worker?worker'
import { jsonDefaults } from 'monaco-editor/esm/vs/language/json/monaco.contribution'

type MonacoGlobal = typeof globalThis & {
  MonacoEnvironment?: {
    getWorker: () => Worker
  }
}

;(globalThis as MonacoGlobal).MonacoEnvironment = {
  getWorker: () => new EditorWorker(),
}

// Register the JSON language, but strip it down to *only* main-thread
// tokenization (`tokens`). Every other JSON feature — validation, folding,
// symbols, hovers, completion, formatting, colors, selection ranges — runs in
// the json language worker, which we don't ship. Leaving them on makes Monaco
// call worker methods on the generic editor worker and spam the console with
// "Missing requestHandler" errors. The produce value is free-form text, so
// highlighting is all we want.
jsonDefaults.setModeConfiguration({
  documentFormattingEdits: false,
  documentRangeFormattingEdits: false,
  completionItems: false,
  hovers: false,
  documentSymbols: false,
  tokens: true,
  colors: false,
  foldingRanges: false,
  diagnostics: false,
  selectionRanges: false,
})

// Supplying the ESM instance keeps @monaco-editor/react from using its CDN loader.
loader.config({ monaco })

export { monaco }
