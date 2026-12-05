// Gno for Monaco: Go's Monarch tokens plus Gno's builtins, and a cellar theme.
import type { Monaco } from '@monaco-editor/react';

export function registerGno(monaco: Monaco) {
  if (monaco.languages.getLanguages().some((l: { id: string }) => l.id === 'gno')) return;
  monaco.languages.register({ id: 'gno', extensions: ['.gno'] });
  monaco.languages.setMonarchTokensProvider('gno', {
    keywords: ['break', 'case', 'chan', 'const', 'continue', 'default', 'defer', 'else', 'fallthrough', 'for', 'func', 'go', 'goto',
      'if', 'import', 'interface', 'map', 'package', 'range', 'return', 'select', 'struct', 'switch', 'type', 'var'],
    builtins: ['realm', 'address', 'cross', 'revive', 'append', 'len', 'cap', 'make', 'new', 'panic', 'recover', 'println',
      'string', 'int', 'int64', 'uint64', 'bool', 'byte', 'rune', 'any', 'error', 'true', 'false', 'nil', 'bigint'],
    tokenizer: {
      root: [
        [/\/\/.*$/, 'comment'],
        [/\/\*/, 'comment', '@comment'],
        [/"([^"\\]|\\.)*"/, 'string'],
        [/`[^`]*`/, 'string'],
        [/\bcur\b/, 'variable.cur'],
        [/[A-Z][\w]*(?=\s*\()/, 'function.exported'],
        [/[a-zA-Z_]\w*/, { cases: { '@keywords': 'keyword', '@builtins': 'type', '@default': 'identifier' } }],
        [/\d[\d_]*(\.\d+)?/, 'number'],
      ],
      comment: [[/\*\//, 'comment', '@pop'], [/./, 'comment']],
    },
  });
  monaco.editor.defineTheme('cellar', {
    base: 'vs-dark', inherit: true,
    rules: [
      { token: 'comment', foreground: '8a7b64', fontStyle: 'italic' },
      { token: 'keyword', foreground: 'e8b04a' },
      { token: 'type', foreground: '6cc0a8' },
      { token: 'string', foreground: 'e9c98a' },
      { token: 'number', foreground: 'ef7a6a' },
      { token: 'variable.cur', foreground: 'ffcf7a', fontStyle: 'bold' },
      { token: 'function.exported', foreground: 'efe3c8' },
    ],
    colors: {
      'editor.background': '#120e0a', 'editor.foreground': '#efe3c8', 'editorLineNumber.foreground': '#5e4b38',
      'editorLineNumber.activeForeground': '#c9a45a', 'editor.selectionBackground': '#3d2c1f', 'editorCursor.foreground': '#e8b04a',
      'editor.lineHighlightBackground': '#1f1610',
    },
  });
}
