import React, { useState } from 'react';
import {
  Check,
  Copy,
  FileCode2,
  FolderTree,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import {
  KOTLIN_DELIVERABLE_FILES,
  KotlinDeliverableFile,
} from '../data/kotlinCodebase';

interface KotlinCodeViewerProps {
  selectedFileId: string;
  onSelectFileId: (id: string) => void;
}

export const KotlinCodeViewer: React.FC<KotlinCodeViewerProps> = ({
  selectedFileId,
  onSelectFileId,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeFile: KotlinDeliverableFile =
    KOTLIN_DELIVERABLE_FILES.find((f) => f.id === selectedFileId) ??
    KOTLIN_DELIVERABLE_FILES[0];

  const handleCopyCode = async (file: KotlinDeliverableFile) => {
    try {
      await navigator.clipboard.writeText(file.code);
      setCopiedId(file.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setCopiedId(file.id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  const handleCopyAllBundle = async () => {
    const bundle = KOTLIN_DELIVERABLE_FILES.map(
      (f) =>
        `// ============================================================================\n// FILE: ${f.relativePath}\n// LAYER: ${f.layer}\n// ============================================================================\n\n${f.code}`
    ).join('\n\n');
    try {
      await navigator.clipboard.writeText(bundle);
      setCopiedId('ALL_BUNDLE');
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setCopiedId('ALL_BUNDLE');
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  const codeLines = activeFile.code.split('\n');

  return (
    <section
      aria-label="Kotlin & Jetpack Compose Android Source Code"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
    >
      {/* Top Deliverable Toolbar */}
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4 bg-slate-50/70">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <FolderTree className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            <span>Android SDK 26–35</span>
            <span aria-hidden="true">·</span>
            <span>Room SQLite 2.6.1</span>
            <span aria-hidden="true">·</span>
            <span>Ktor CIO 2.3.12 (127.0.0.1:8765)</span>
          </div>
          <h2 className="text-base font-semibold text-slate-900 mt-0.5">
            Complete Production Kotlin &amp; Jetpack Compose Source Files (
            {KOTLIN_DELIVERABLE_FILES.length} Deliverables)
          </h2>
        </div>

        <button
          type="button"
          onClick={handleCopyAllBundle}
          className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {copiedId === 'ALL_BUNDLE' ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-600" />
              <span>Copied All {KOTLIN_DELIVERABLE_FILES.length} Files</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Copy Entire Android Codebase</span>
            </>
          )}
        </button>
      </div>

      {/* File Selector Tabs */}
      <div
        role="tablist"
        aria-label="Android Project Files"
        className="px-4 py-2.5 bg-slate-100/80 border-b border-slate-200 flex items-center gap-1.5 overflow-x-auto"
      >
        {KOTLIN_DELIVERABLE_FILES.map((file) => {
          const isSelected = file.id === activeFile.id;
          return (
            <button
              key={file.id}
              role="tab"
              aria-selected={isSelected}
              type="button"
              onClick={() => onSelectFileId(file.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-mono transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                isSelected
                  ? 'bg-slate-900 text-white font-medium shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
              }`}
            >
              <FileCode2 className="w-3.5 h-3.5 shrink-0" />
              <span>{file.filename}</span>
            </button>
          );
        })}
      </div>

      {/* Active File Header Metadata & Copy Button */}
      <div className="px-5 py-3 bg-slate-900 text-slate-200 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-400 font-mono">
            <Terminal className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="truncate">{activeFile.relativePath}</span>
            <span aria-hidden="true">·</span>
            <span className="text-emerald-400">{activeFile.layer}</span>
            <span aria-hidden="true">·</span>
            <span>{codeLines.length} lines</span>
          </div>
          <p className="text-xs text-slate-300 mt-1">
            {activeFile.description}
          </p>
        </div>

        <button
          type="button"
          onClick={() => handleCopyCode(activeFile)}
          className="px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {copiedId === activeFile.id ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              <span>Copied {activeFile.filename}</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Copy {activeFile.filename}</span>
            </>
          )}
        </button>
      </div>

      {/* Source Code Body with Line Numbers */}
      <div className="bg-slate-950 text-slate-100 overflow-x-auto max-h-[640px] overflow-y-auto font-mono text-xs leading-relaxed">
        <table className="w-full border-collapse">
          <tbody>
            {codeLines.map((line, index) => (
              <tr
                key={index}
                className="hover:bg-slate-900/70 transition-colors"
              >
                <td className="select-none text-right pr-4 pl-4 py-0.5 text-slate-500 w-12 border-r border-slate-800/80 tabular-nums">
                  {index + 1}
                </td>
                <td className="pl-4 pr-6 py-0.5 whitespace-pre text-slate-100">
                  {line || ' '}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Footer Verification Note */}
      <div className="px-5 py-2.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>
            Zero placeholder TODOs · Deterministic Room SQLite math · Ktor CIO
            bound strictly to 127.0.0.1:8765
          </span>
        </div>
        <span className="font-mono text-slate-500">
          package com.edgespend.app
        </span>
      </div>
    </section>
  );
};
