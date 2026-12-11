/**
 * Вбудований редактор коду на базі CodeMirror 6 із підсвічуванням синтаксису
 * для JavaScript, Python та C++ (п. 4.1.2.3 ТЗ). Темна тема узгоджена з Рисунком 4.3.
 */
import { cpp } from '@codemirror/lang-cpp';
import { javascript } from '@codemirror/lang-javascript';
import { python } from '@codemirror/lang-python';
import { oneDark } from '@codemirror/theme-one-dark';
import { EditorView } from '@codemirror/view';
import CodeMirror from '@uiw/react-codemirror';
import { useMemo } from 'react';
import type { Language } from '../lib/types';

interface CodeEditorProps {
  value: string;
  language: Language;
  onChange?: (value: string) => void;
  /** Режим перегляду (без редагування) — для звітів і сторінки рішення */
  readOnly?: boolean;
  height?: string;
}

/** Фон і «жолоб» редактора підлаштовані під палітру ink робочого простору */
const surfaceTheme = EditorView.theme(
  {
    '&': { backgroundColor: '#0c1120' },
    '.cm-gutters': { backgroundColor: '#0c1120', borderRight: '1px solid #1c2440', color: '#4a5578' },
    '.cm-activeLine': { backgroundColor: 'rgba(95, 125, 232, 0.08)' },
    '.cm-activeLineGutter': { backgroundColor: 'rgba(95, 125, 232, 0.12)' },
  },
  { dark: true },
);

export default function CodeEditor({ value, language, onChange, readOnly = false, height = '100%' }: CodeEditorProps) {
  // Розширення мови перераховується лише при її зміні
  const extensions = useMemo(
    () => [language === 'PYTHON' ? python() : language === 'CPP' ? cpp() : javascript(), surfaceTheme],
    [language],
  );

  return (
    <CodeMirror
      value={value}
      height={height}
      theme={oneDark}
      extensions={extensions}
      readOnly={readOnly}
      editable={!readOnly}
      onChange={(next) => onChange?.(next)}
      basicSetup={{
        lineNumbers: true,
        foldGutter: true,
        highlightActiveLine: !readOnly,
        highlightActiveLineGutter: !readOnly,
        autocompletion: !readOnly,
        indentOnInput: true,
        bracketMatching: true,
        closeBrackets: true,
        tabSize: 4,
      }}
      className="h-full"
    />
  );
}
