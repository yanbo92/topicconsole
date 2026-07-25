/// <reference types="vite/client" />

declare module 'monaco-editor/esm/vs/editor/editor.api2.js' {
  export * from 'monaco-editor'
}

declare module 'monaco-editor/esm/vs/language/json/monaco.contribution' {
  // This monaco version exports `jsonDefaults` from the contribution module but
  // ships an empty `.d.ts`. Declare just the setter we use to trim JSON down to
  // main-thread highlighting.
  export const jsonDefaults: {
    setModeConfiguration(config: {
      documentFormattingEdits?: boolean
      documentRangeFormattingEdits?: boolean
      completionItems?: boolean
      hovers?: boolean
      documentSymbols?: boolean
      tokens?: boolean
      colors?: boolean
      foldingRanges?: boolean
      diagnostics?: boolean
      selectionRanges?: boolean
    }): void
  }
}
