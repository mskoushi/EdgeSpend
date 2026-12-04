import React, { useState } from 'react';
import {
  Check,
  Copy,
  Play,
  Radio,
  Send,
  Sparkles,
  Terminal,
} from 'lucide-react';
import {
  NOTIFICATION_PRESETS,
  NotificationPreset,
} from '../data/seedExpenses';
import {
  parseNotificationWithDiagnostics,
  VALID_STANDARD_CATEGORIES,
} from '../utils/chargeParser';
import { JsonRpcRequest, JsonRpcResponse } from '../utils/mcpEngine';

export interface RpcLogEntry {
  id: string;
  timestamp: number;
  toolLabel: string;
  request: JsonRpcRequest;
  response: JsonRpcResponse;
}

interface McpInspectorPanelProps {
  isMcpActive: boolean;
  isNotificationListenerEnabled: boolean;
  uncategorizedCount: number;
  rpcLogs: RpcLogEntry[];
  lastNotificationDiag: {
    timestamp: number;
    title: string;
    bodyText: string;
    accepted: boolean;
    reason: string;
    duplicateIgnored?: boolean;
  } | null;
  onFireNotification: (
    packageName: string,
    title: string,
    bodyText: string
  ) => void;
  onExecuteMcpRequest: (toolLabel: string, req: JsonRpcRequest) => void;
  onRunFullEdgeGallerySync: () => void;
}

export const McpInspectorPanel: React.FC<McpInspectorPanelProps> = ({
  isMcpActive,
  isNotificationListenerEnabled,
  uncategorizedCount,
  rpcLogs,
  lastNotificationDiag,
  onFireNotification,
  onExecuteMcpRequest,
  onRunFullEdgeGallerySync,
}) => {
  const [selectedPresetId, setSelectedPresetId] = useState<string>(
    NOTIFICATION_PRESETS[0].id
  );
  const [customPackage, setCustomPackage] = useState<string>(
    NOTIFICATION_PRESETS[0].packageName
  );
  const [customTitle, setCustomTitle] = useState<string>(
    NOTIFICATION_PRESETS[0].title
  );
  const [customBody, setCustomBody] = useState<string>(
    NOTIFICATION_PRESETS[0].bodyText
  );

  // Manual MCP tool call states
  const [summaryTimeframe, setSummaryTimeframe] = useState<string>('this_month');
  const [manualMcpAmount, setManualMcpAmount] = useState<string>('280');
  const [manualMcpMerchant, setManualMcpMerchant] = useState<string>(
    'Darshini Filter Coffee & Tiffin'
  );
  const [manualMcpCategory, setManualMcpCategory] =
    useState<string>('Food & Dining');
  const [copiedRpcId, setCopiedRpcId] = useState<string | null>(null);

  const handleSelectPreset = (preset: NotificationPreset) => {
    setSelectedPresetId(preset.id);
    setCustomPackage(preset.packageName);
    setCustomTitle(preset.title);
    setCustomBody(preset.bodyText);
  };

  const livePreviewDiag = parseNotificationWithDiagnostics(
    customPackage,
    customTitle,
    customBody,
    Date.now()
  );

  return (
    <div className="space-y-6">
      {/* 1. NotificationListenerService Live Simulator */}
      <section
        aria-label="ExpenseNotificationListener Simulator"
        className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Radio className="w-3.5 h-3.5 text-emerald-700" />
              <span>ExpenseNotificationListener.kt</span>
              <span aria-hidden="true">·</span>
              <span>Deterministic Kotlin Regex</span>
            </div>
            <h3 className="text-base font-semibold text-slate-900 mt-0.5">
              UPI &amp; Bank Notification Capture Simulator
            </h3>
          </div>
          <span className="text-xs font-mono text-slate-500">
            SHA-256 Dedup: amount|minute|sourceApp
          </span>
        </div>

        {/* Preset Buttons */}
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-2">
            Select Realistic Indian UPI / Bank Alert Preset:
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {NOTIFICATION_PRESETS.map((preset) => {
              const isSelected = preset.id === selectedPresetId;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset)}
                  className={`text-left px-3 py-2 rounded-lg border text-xs transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-slate-900 bg-slate-900 text-white font-medium'
                      : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <div className="truncate">{preset.label}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Editable Notification Payload Fields */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="notif-package-input"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Android Package Name (sbn.packageName)
            </label>
            <input
              id="notif-package-input"
              type="text"
              value={customPackage}
              onChange={(e) => setCustomPackage(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>
          <div>
            <label
              htmlFor="notif-title-input"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Notification Title (EXTRA_TITLE)
            </label>
            <input
              id="notif-title-input"
              type="text"
              value={customTitle}
              onChange={(e) => setCustomTitle(e.target.value)}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="notif-body-input"
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            Notification Body Text (EXTRA_BIG_TEXT / EXTRA_TEXT)
          </label>
          <textarea
            id="notif-body-input"
            rows={2}
            value={customBody}
            onChange={(e) => setCustomBody(e.target.value)}
            className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />
        </div>

        {/* Live Deterministic Regex Preview */}
        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-700">
              ChargeRegexParser Evaluation:
            </span>
            <span
              className={`font-mono font-medium ${
                livePreviewDiag.accepted ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {livePreviewDiag.accepted ? 'VALID DEBIT MATCH' : 'IGNORED ALERT'}
            </span>
          </div>
          <p className="text-slate-600">{livePreviewDiag.reason}</p>
          {livePreviewDiag.parsed && (
            <div className="pt-1 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-slate-600">
              <span>amount: ₹{livePreviewDiag.parsed.amount.toFixed(2)}</span>
              <span aria-hidden="true">·</span>
              <span>rawMerchant: "{livePreviewDiag.parsed.rawMerchant}"</span>
              <span aria-hidden="true">·</span>
              <span>sourceApp: "{livePreviewDiag.parsed.sourceApp}"</span>
              <span aria-hidden="true">·</span>
              <span>
                hash: {livePreviewDiag.parsed.deduplicationHash.slice(0, 12)}…
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            disabled={!isNotificationListenerEnabled}
            onClick={() =>
              onFireNotification(customPackage, customTitle, customBody)
            }
            className={`px-4 py-2.5 rounded-lg text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer ${
              isNotificationListenerEnabled
                ? 'bg-slate-900 text-white hover:bg-slate-800'
                : 'bg-slate-200 text-slate-500 cursor-not-allowed'
            }`}
          >
            <Send className="w-3.5 h-3.5" />
            <span>
              {isNotificationListenerEnabled
                ? 'Post Notification to ExpenseNotificationListener'
                : 'Grant NotificationListener Permission First'}
            </span>
          </button>

          {lastNotificationDiag && (
            <span className="text-xs text-slate-600 font-mono">
              {lastNotificationDiag.duplicateIgnored
                ? 'Deduplication Guard: Duplicate alert in same minute ignored'
                : lastNotificationDiag.reason}
            </span>
          )}
        </div>
      </section>

      {/* 2. Local Ktor CIO MCP Server (127.0.0.1:8765/mcp) Tool Workbench */}
      <section
        aria-label="Ktor CIO MCP Protocol Workbench"
        className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500 font-mono">
              <Terminal className="w-3.5 h-3.5 text-emerald-700" />
              <span>POST http://127.0.0.1:8765/mcp</span>
              <span aria-hidden="true">·</span>
              <span>JSON-RPC 2.0</span>
            </div>
            <h3 className="text-base font-semibold text-slate-900 mt-0.5">
              Google AI Edge Gallery MCP Tool Execution Console
            </h3>
          </div>

          <button
            type="button"
            disabled={!isMcpActive}
            onClick={onRunFullEdgeGallerySync}
            className={`px-4 py-2 rounded-lg text-xs font-medium flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              isMcpActive
                ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                : 'bg-slate-200 text-slate-500 cursor-not-allowed'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              Run Full Edge Gallery AI Sync ({uncategorizedCount} Uncategorized)
            </span>
          </button>
        </div>

        {/* 4 MCP Tools Interactive Trigger Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {/* Tool 1: get_expense_summary */}
          <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/50 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-slate-900">
                  1. get_expense_summary
                </span>
                <span className="text-[11px] text-slate-500 font-mono">
                  Exact SQL SUM &amp; GROUP BY
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-1">
                Queries Room SQLite totals grouped by category for the chosen
                timeframe.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                aria-label="MCP summary timeframe"
                value={summaryTimeframe}
                onChange={(e) => setSummaryTimeframe(e.target.value)}
                className="px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
              >
                <option value="today">today</option>
                <option value="this_week">this_week</option>
                <option value="this_month">this_month</option>
                <option value="all_time">all_time</option>
              </select>
              <button
                type="button"
                disabled={!isMcpActive}
                onClick={() =>
                  onExecuteMcpRequest('get_expense_summary', {
                    jsonrpc: '2.0',
                    id: Date.now(),
                    method: 'tools/call',
                    params: {
                      name: 'get_expense_summary',
                      arguments: { timeframe: summaryTimeframe },
                    },
                  })
                }
                className="px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 disabled:bg-slate-300 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Play className="w-3 h-3" />
                <span>Call Tool</span>
              </button>
            </div>
          </div>

          {/* Tool 2: get_uncategorized_charges */}
          <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/50 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-slate-900">
                  2. get_uncategorized_charges
                </span>
                <span className="text-[11px] text-slate-500 font-mono">
                  LIMIT 20 (isCategorized = 0)
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-1">
                Fetches up to 20 uncategorized UPI charges so Edge Gallery LLM
                can clean merchant names.
              </p>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-500 font-mono">
                {uncategorizedCount} rows pending
              </span>
              <button
                type="button"
                disabled={!isMcpActive}
                onClick={() =>
                  onExecuteMcpRequest('get_uncategorized_charges', {
                    jsonrpc: '2.0',
                    id: Date.now(),
                    method: 'tools/call',
                    params: {
                      name: 'get_uncategorized_charges',
                      arguments: {},
                    },
                  })
                }
                className="px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 disabled:bg-slate-300 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Play className="w-3 h-3" />
                <span>Call Tool</span>
              </button>
            </div>
          </div>

          {/* Tool 3: batch_update_categories */}
          <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/50 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-slate-900">
                  3. batch_update_categories
                </span>
                <span className="text-[11px] text-slate-500 font-mono">
                  @Transaction Room Update
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-1">
                Classifies all pending uncategorized charges into the 9 fixed
                categories and saves to Room DB.
              </p>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-500">
                Classifies messy UPI handles
              </span>
              <button
                type="button"
                disabled={!isMcpActive}
                onClick={onRunFullEdgeGallerySync}
                className="px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 disabled:bg-slate-300 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Play className="w-3 h-3" />
                <span>Classify &amp; Batch Save</span>
              </button>
            </div>
          </div>

          {/* Tool 4: add_manual_expense */}
          <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/50 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-slate-900">
                  4. add_manual_expense
                </span>
                <span className="text-[11px] text-slate-500 font-mono">
                  Chat Prompt Cash Entry
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 mt-2">
                <input
                  aria-label="MCP manual expense amount"
                  type="number"
                  value={manualMcpAmount}
                  onChange={(e) => setManualMcpAmount(e.target.value)}
                  placeholder="₹"
                  className="px-2 py-1 text-xs font-mono bg-white border border-slate-300 rounded"
                />
                <input
                  aria-label="MCP manual expense merchant"
                  type="text"
                  value={manualMcpMerchant}
                  onChange={(e) => setManualMcpMerchant(e.target.value)}
                  placeholder="Merchant"
                  className="px-2 py-1 text-xs bg-white border border-slate-300 rounded col-span-2"
                />
              </div>
            </div>
            <div className="flex items-center justify-between gap-2">
              <select
                aria-label="MCP manual expense category"
                value={manualMcpCategory}
                onChange={(e) => setManualMcpCategory(e.target.value)}
                className="px-2 py-1 text-xs bg-white border border-slate-300 rounded flex-1 truncate"
              >
                {VALID_STANDARD_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={!isMcpActive}
                onClick={() =>
                  onExecuteMcpRequest('add_manual_expense', {
                    jsonrpc: '2.0',
                    id: Date.now(),
                    method: 'tools/call',
                    params: {
                      name: 'add_manual_expense',
                      arguments: {
                        amount: Number(manualMcpAmount) || 100,
                        merchantName: manualMcpMerchant || 'Cash Expense',
                        category: manualMcpCategory,
                      },
                    },
                  })
                }
                className="px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 disabled:bg-slate-300 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Play className="w-3 h-3" />
                <span>Call Tool</span>
              </button>
            </div>
          </div>
        </div>

        {/* JSON-RPC 2.0 Request / Response Inspector Log */}
        <div className="border border-slate-800 rounded-lg overflow-hidden bg-slate-950 text-slate-100">
          <div className="px-4 py-2 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-xs font-mono">
            <span className="text-slate-300">
              JSON-RPC 2.0 Wire Log (127.0.0.1:8765/mcp)
            </span>
            <span className="text-emerald-400">
              {rpcLogs.length} RPC transaction(s)
            </span>
          </div>
          <div className="max-h-72 overflow-y-auto divide-y divide-slate-800/80 font-mono text-xs">
            {rpcLogs.length === 0 ? (
              <div className="p-4 text-slate-400">
                Click any MCP tool above or "Run Full Edge Gallery AI Sync" to
                inspect the live JSON-RPC 2.0 payloads.
              </div>
            ) : (
              rpcLogs.map((entry) => (
                <div key={entry.id} className="p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-slate-400">
                    <span className="text-emerald-400 font-semibold">
                      POST /mcp → {entry.toolLabel}
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        const text = JSON.stringify(
                          { request: entry.request, response: entry.response },
                          null,
                          2
                        );
                        await navigator.clipboard.writeText(text);
                        setCopiedRpcId(entry.id);
                        setTimeout(() => setCopiedRpcId(null), 1500);
                      }}
                      className="text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer"
                    >
                      {copiedRpcId === entry.id ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-400" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copy JSON</span>
                        </>
                      )}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                    <pre className="p-2.5 rounded bg-slate-900/90 text-slate-300 overflow-x-auto text-[11px]">
                      {JSON.stringify(entry.request, null, 2)}
                    </pre>
                    <pre className="p-2.5 rounded bg-slate-900/90 text-emerald-300 overflow-x-auto text-[11px]">
                      {JSON.stringify(entry.response, null, 2)}
                    </pre>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
