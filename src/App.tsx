import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Edit3,
  FileCode,
  Layers,
  Plus,
  Shield,
  Sliders,
  Sparkles,
  Terminal,
  X,
} from 'lucide-react';
import { KotlinCodeViewer } from './components/KotlinCodeViewer';
import { McpInspectorPanel, RpcLogEntry } from './components/McpInspectorPanel';
import { KOTLIN_DELIVERABLE_FILES } from './data/kotlinCodebase';
import {
  buildInitialSeedExpenses,
  EDGE_GALLERY_HELPER_PROMPT,
  MCP_ENDPOINT_URL,
} from './data/seedExpenses';
import {
  ALL_DISPLAY_CATEGORIES,
  ExpenseCategory,
  parseNotificationWithDiagnostics,
  VALID_STANDARD_CATEGORIES,
} from './utils/chargeParser';
import {
  classifyMessyUpiMerchant,
  EdgeSpendDatabase,
  ExpenseEntity,
  formatInrCurrency,
  JsonRpcRequest,
  McpProtocolEngine,
  resolveTimeframeWindow,
} from './utils/mcpEngine';

type WorkspaceSection = 'emulator' | 'kotlin_code' | 'mcp_workbench';

export default function App() {
  // Single authoritative Room SQLite database & MCP engine reference
  const dbRef = useRef<EdgeSpendDatabase | null>(null);
  if (!dbRef.current) {
    dbRef.current = new EdgeSpendDatabase(buildInitialSeedExpenses());
  }
  const mcpRef = useRef<McpProtocolEngine | null>(null);
  if (!mcpRef.current) {
    mcpRef.current = new McpProtocolEngine(dbRef.current);
  }

  const [dbVersion, setDbVersion] = useState<number>(1);
  const [activeSection, setActiveSection] =
    useState<WorkspaceSection>('emulator');
  const [selectedKotlinFileId, setSelectedKotlinFileId] =
    useState<string>('build_gradle');

  // Android Service & Permission States
  const [isNotificationListenerEnabled, setIsNotificationListenerEnabled] =
    useState<boolean>(true);
  const [isMcpServerRunning, setIsMcpServerRunning] = useState<boolean>(true);

  // Dialog & Bottom Sheet States
  const [showAddExpenseModal, setShowAddExpenseModal] =
    useState<boolean>(false);
  const [showPromptHelperSheet, setShowPromptHelperSheet] =
    useState<boolean>(false);
  const [editingExpense, setEditingExpense] = useState<ExpenseEntity | null>(
    null
  );

  // Form states for "+ Add Cash Expense" modal
  const [newAmountInput, setNewAmountInput] = useState<string>('');
  const [newMerchantInput, setNewMerchantInput] = useState<string>('');
  const [newCategoryInput, setNewCategoryInput] =
    useState<ExpenseCategory>('Food & Dining');
  const [addFormError, setAddFormError] = useState<string>('');

  // Form states for Tap-to-Edit Category modal
  const [editCleanMerchant, setEditCleanMerchant] = useState<string>('');
  const [editSelectedCategory, setEditSelectedCategory] =
    useState<ExpenseCategory>('Food & Dining');

  // Clipboard & Notification Feedback
  const [copiedBanner, setCopiedBanner] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');

  const [lastNotificationDiag, setLastNotificationDiag] = useState<{
    timestamp: number;
    title: string;
    bodyText: string;
    accepted: boolean;
    reason: string;
    duplicateIgnored?: boolean;
  } | null>(null);

  const [rpcLogs, setRpcLogs] = useState<RpcLogEntry[]>(() => {
    const initialReq: JsonRpcRequest = {
      jsonrpc: '2.0',
      id: 101,
      method: 'tools/call',
      params: {
        name: 'get_expense_summary',
        arguments: { timeframe: 'this_month' },
      },
    };
    const initialRes = mcpRef.current!.handleJsonRpc(initialReq);
    return [
      {
        id: 'init-101',
        timestamp: Date.now(),
        toolLabel: 'get_expense_summary (this_month)',
        request: initialReq,
        response: initialRes,
      },
    ];
  });

  // Reactive SQL queries derived from Room database state
  const dashboardState = useMemo(() => {
    const db = dbRef.current!;
    const now = Date.now();
    const todayWindow = resolveTimeframeWindow('today', now);
    const monthWindow = resolveTimeframeWindow('this_month', now);

    const todaySpend = db.getTotalSpentBetween(
      todayWindow.startMillis,
      todayWindow.endMillis
    );
    const monthSpend = db.getTotalSpentBetween(
      monthWindow.startMillis,
      monthWindow.endMillis
    );
    const categoryBreakdown = db.getCategoryTotalsBetween(
      monthWindow.startMillis,
      monthWindow.endMillis
    );
    const allExpenses = db.getAllExpenses();
    const uncategorizedCount = allExpenses.filter(
      (e) => !e.isCategorized
    ).length;

    return {
      todaySpend,
      monthSpend,
      categoryBreakdown,
      allExpenses,
      uncategorizedCount,
    };
  }, [dbVersion]);

  const filteredTransactions = useMemo(() => {
    if (categoryFilter === 'ALL') return dashboardState.allExpenses;
    if (categoryFilter === 'UNCATEGORIZED') {
      return dashboardState.allExpenses.filter((e) => !e.isCategorized);
    }
    return dashboardState.allExpenses.filter(
      (e) => e.category === categoryFilter
    );
  }, [dashboardState.allExpenses, categoryFilter]);

  const triggerCopyFeedback = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback for restricted clipboard environments
    }
    setCopiedBanner(`${label} copied to clipboard`);
    setTimeout(() => setCopiedBanner(null), 2500);
  };

  // Handler: Fire Notification into ExpenseNotificationListener
  const handleFireNotification = (
    packageName: string,
    title: string,
    bodyText: string
  ) => {
    const now = Date.now();
    const diag = parseNotificationWithDiagnostics(
      packageName,
      title,
      bodyText,
      now
    );

    if (!diag.accepted || !diag.parsed) {
      setLastNotificationDiag({
        timestamp: now,
        title,
        bodyText,
        accepted: false,
        reason: diag.reason,
      });
      return;
    }

    const rowId = dbRef.current!.insertExpense({
      amount: diag.parsed.amount,
      rawMerchant: diag.parsed.rawMerchant,
      cleanMerchantName: null,
      category: 'Uncategorized',
      sourceApp: diag.parsed.sourceApp,
      timestamp: diag.parsed.timestamp,
      isCategorized: false,
      deduplicationHash: diag.parsed.deduplicationHash,
    });

    if (rowId === -1) {
      setLastNotificationDiag({
        timestamp: now,
        title,
        bodyText,
        accepted: false,
        reason: diag.reason,
        duplicateIgnored: true,
      });
    } else {
      setLastNotificationDiag({
        timestamp: now,
        title,
        bodyText,
        accepted: true,
        reason: `${diag.reason} → Inserted row #${rowId} (Uncategorized)`,
      });
      setDbVersion((v) => v + 1);
    }
  };

  // Handler: Execute single JSON-RPC 2.0 MCP Request
  const handleExecuteMcpRequest = (
    toolLabel: string,
    request: JsonRpcRequest
  ) => {
    if (!isMcpServerRunning) return;
    const response = mcpRef.current!.handleJsonRpc(request);
    setRpcLogs((prev) => [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: Date.now(),
        toolLabel,
        request,
        response,
      },
      ...prev.slice(0, 14),
    ]);
    setDbVersion((v) => v + 1);
  };

  // Handler: Execute full 3-step Google AI Edge Gallery Prompt Workflow over MCP
  const handleRunFullEdgeGallerySync = () => {
    if (!isMcpServerRunning) return;

    // Step 1: Call get_uncategorized_charges
    const req1: JsonRpcRequest = {
      jsonrpc: '2.0',
      id: Date.now(),
      method: 'tools/call',
      params: {
        name: 'get_uncategorized_charges',
        arguments: {},
      },
    };
    const res1 = mcpRef.current!.handleJsonRpc(req1);

    const uncategorizedRows = dbRef.current!.getUncategorizedCharges(20);
    const updates = uncategorizedRows.map((row) => {
      const classified = classifyMessyUpiMerchant(row.rawMerchant);
      return {
        id: row.id,
        cleanMerchantName: classified.cleanMerchantName,
        category: classified.category,
      };
    });

    // Step 2: Call batch_update_categories
    const req2: JsonRpcRequest = {
      jsonrpc: '2.0',
      id: Date.now() + 1,
      method: 'tools/call',
      params: {
        name: 'batch_update_categories',
        arguments: { updates },
      },
    };
    const res2 = mcpRef.current!.handleJsonRpc(req2);

    // Step 3: Call get_expense_summary (this_month)
    const req3: JsonRpcRequest = {
      jsonrpc: '2.0',
      id: Date.now() + 2,
      method: 'tools/call',
      params: {
        name: 'get_expense_summary',
        arguments: { timeframe: 'this_month' },
      },
    };
    const res3 = mcpRef.current!.handleJsonRpc(req3);

    setRpcLogs((prev) => [
      {
        id: `sync-3-${Date.now()}`,
        timestamp: Date.now(),
        toolLabel: 'get_expense_summary (Edge Gallery Step 3)',
        request: req3,
        response: res3,
      },
      {
        id: `sync-2-${Date.now()}`,
        timestamp: Date.now(),
        toolLabel: `batch_update_categories (${updates.length} rows classified)`,
        request: req2,
        response: res2,
      },
      {
        id: `sync-1-${Date.now()}`,
        timestamp: Date.now(),
        toolLabel: 'get_uncategorized_charges (Edge Gallery Step 1)',
        request: req1,
        response: res1,
      },
      ...prev.slice(0, 12),
    ]);

    setDbVersion((v) => v + 1);
    setCopiedBanner(
      updates.length > 0
        ? `Edge Gallery MCP Sync classified ${updates.length} charge(s) in Room SQLite`
        : 'All transactions are already categorized — refreshed SQL summary'
    );
    setTimeout(() => setCopiedBanner(null), 3000);
  };

  // Handler: Add Manual Cash Expense
  const handleConfirmAddManualExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = Number.parseFloat(newAmountInput);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setAddFormError('Please enter a valid INR amount greater than 0.');
      return;
    }
    if (!newMerchantInput.trim()) {
      setAddFormError('Please enter a merchant name or cash description.');
      return;
    }

    const req: JsonRpcRequest = {
      jsonrpc: '2.0',
      id: Date.now(),
      method: 'tools/call',
      params: {
        name: 'add_manual_expense',
        arguments: {
          amount: parsedAmount,
          merchantName: newMerchantInput.trim(),
          category: newCategoryInput,
          sourceApp: 'Cash / Manual',
        },
      },
    };
    const res = mcpRef.current!.handleJsonRpc(req);
    setRpcLogs((prev) => [
      {
        id: `manual-${Date.now()}`,
        timestamp: Date.now(),
        toolLabel: 'add_manual_expense',
        request: req,
        response: res,
      },
      ...prev.slice(0, 14),
    ]);

    setNewAmountInput('');
    setNewMerchantInput('');
    setAddFormError('');
    setShowAddExpenseModal(false);
    setDbVersion((v) => v + 1);
  };

  // Handler: Save Tap-to-Edit Category
  const handleConfirmEditCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingExpense) return;
    const clean =
      editCleanMerchant.trim() ||
      editingExpense.cleanMerchantName ||
      editingExpense.rawMerchant;

    dbRef.current!.updateCategoryAndMerchant(
      editingExpense.id,
      clean,
      editSelectedCategory
    );
    setEditingExpense(null);
    setDbVersion((v) => v + 1);
  };

  const openEditModalFor = (expense: ExpenseEntity) => {
    setEditingExpense(expense);
    setEditCleanMerchant(expense.cleanMerchantName || expense.rawMerchant);
    setEditSelectedCategory(
      expense.category === 'Uncategorized' ? 'Food & Dining' : expense.category
    );
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Strict 3-Zone Top Navigation Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-6 py-3.5 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setActiveSection('emulator');
          }}
          className="text-lg font-bold tracking-tight text-slate-900 font-display whitespace-nowrap shrink-0"
        >
          EdgeSpend
        </a>

        {/* Zone 2: 4 concise single-line navigation links */}
        <nav
          aria-label="Primary Workspace Navigation"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
        >
          <a
            href="#dashboard-emulator"
            onClick={(e) => {
              e.preventDefault();
              setActiveSection('emulator');
              window.scrollTo({ top: 0, behavior: 'instant' });
            }}
            className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
              activeSection === 'emulator'
                ? 'text-slate-900 underline underline-offset-8 decoration-2 decoration-emerald-700'
                : ''
            }`}
          >
            Compose UI &amp; MCP Lab
          </a>
          <a
            href="#kotlin-source"
            onClick={(e) => {
              e.preventDefault();
              setActiveSection('kotlin_code');
              window.scrollTo({ top: 0, behavior: 'instant' });
            }}
            className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
              activeSection === 'kotlin_code'
                ? 'text-slate-900 underline underline-offset-8 decoration-2 decoration-emerald-700'
                : ''
            }`}
          >
            Kotlin Codebase (12 Files)
          </a>
          <a
            href="#mcp-protocol"
            onClick={(e) => {
              e.preventDefault();
              setActiveSection('mcp_workbench');
              window.scrollTo({ top: 0, behavior: 'instant' });
            }}
            className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 ${
              activeSection === 'mcp_workbench'
                ? 'text-slate-900 underline underline-offset-8 decoration-2 decoration-emerald-700'
                : ''
            }`}
          >
            JSON-RPC 2.0 Inspector
          </a>
          <a
            href="#prompt-helper"
            onClick={(e) => {
              e.preventDefault();
              setShowPromptHelperSheet(true);
            }}
            className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
          >
            Edge Gallery Prompt
          </a>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setShowAddExpenseModal(true)}
            className="px-4 py-2 text-xs font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            + Add Cash Expense
          </button>
        </div>
      </header>

      {/* Transient Clipboard / Sync Confirmation Banner */}
      {copiedBanner && (
        <div
          role="status"
          className="bg-slate-900 text-white text-xs px-6 py-2.5 flex items-center justify-between"
        >
          <div className="flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{copiedBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setCopiedBanner(null)}
            className="text-slate-400 hover:text-white text-xs cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Content Container (1440px Desktop Presence) */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Architecture & Mode Switcher Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-2 border-b border-slate-200">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>100% Offline Android Architecture</span>
              <span aria-hidden="true">·</span>
              <span>Room SQLite Deterministic Math</span>
              <span aria-hidden="true">·</span>
              <span>Ktor CIO Loopback 127.0.0.1:8765</span>
              <span aria-hidden="true">·</span>
              <span>Zero External Network Trust</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight mt-1">
              EdgeSpend — Android Jetpack Compose &amp; Local MCP System
            </h1>
          </div>

          {/* Interactive View Switcher Segmented Control */}
          <div
            role="group"
            aria-label="Workspace View Mode"
            className="flex items-center gap-1 p-1 bg-slate-200/80 rounded-lg"
          >
            <button
              type="button"
              onClick={() => setActiveSection('emulator')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                activeSection === 'emulator'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Compose UI + Live Lab</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveSection('kotlin_code');
                window.scrollTo({ top: 0, behavior: 'instant' });
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                activeSection === 'kotlin_code'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>All 12 Kotlin &amp; XML Files</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('mcp_workbench')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                activeSection === 'mcp_workbench'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Terminal className="w-3.5 h-3.5" />
              <span>MCP &amp; Regex Workbench</span>
            </button>
          </div>
        </div>

        {/* Deliverable Jump Strip (One-click access to each required Android file) */}
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <FileCode className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>Deliverable Files:</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {KOTLIN_DELIVERABLE_FILES.map((file) => (
              <button
                key={file.id}
                type="button"
                onClick={() => {
                  setSelectedKotlinFileId(file.id);
                  setActiveSection('kotlin_code');
                }}
                className={`px-2.5 py-1 rounded text-xs font-mono transition-colors cursor-pointer whitespace-nowrap ${
                  activeSection === 'kotlin_code' &&
                  selectedKotlinFileId === file.id
                    ? 'bg-emerald-700 text-white font-medium'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {file.filename}
              </button>
            ))}
          </div>
        </div>

        {/* VIEW 1: Compose UI Dashboard + Live Notification & MCP Lab */}
        {activeSection === 'emulator' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column (5 cols): Interactive Jetpack Compose Material 3 DashboardScreen */}
            <section
              aria-label="Jetpack Compose DashboardScreen Preview"
              className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col"
            >
              {/* Simulated Android Status & Compose TopAppBar */}
              <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-display font-bold text-base tracking-tight">
                      EdgeSpend
                    </span>
                    <span className="text-xs text-emerald-400 font-mono">
                      127.0.0.1:8765
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    DashboardScreen.kt · Material 3 · Offline Room SQLite
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setShowPromptHelperSheet(true)}
                  className="px-3 py-1.5 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-slate-700 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Prompt Helper</span>
                </button>
              </div>

              <div className="p-5 space-y-5">
                {/* 1. Top Card: Total Spent This Month & Today (Exact SQL Figures in ₹) */}
                <div className="rounded-xl bg-emerald-950 text-white p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-emerald-200/90">
                      Total Spent This Month (Exact SQL SUM)
                    </span>
                    <span className="text-xs font-mono text-emerald-300 flex items-center gap-1">
                      <Shield className="w-3.5 h-3.5" />
                      <span>SQLite WAL</span>
                    </span>
                  </div>

                  <div
                    data-testid="month-spend-total"
                    className="text-3xl font-bold font-mono tabular-nums tracking-tight text-white"
                  >
                    {formatInrCurrency(dashboardState.monthSpend)}
                  </div>

                  <div className="pt-3 border-t border-emerald-800/80 grid grid-cols-2 gap-4">
                    <div>
                      <div className="text-xs text-emerald-200/80">
                        Spent Today
                      </div>
                      <div
                        data-testid="today-spend-total"
                        className="text-lg font-semibold font-mono tabular-nums text-white mt-0.5"
                      >
                        {formatInrCurrency(dashboardState.todaySpend)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-emerald-200/80">
                        Uncategorized Queue
                      </div>
                      <div
                        data-testid="uncategorized-count"
                        className="text-sm font-semibold font-mono tabular-nums text-amber-300 mt-1"
                      >
                        {dashboardState.uncategorizedCount} pending AI sync
                      </div>
                    </div>
                  </div>
                </div>

                {/* 2. Sync Status Card: NotificationListener Permission & 127.0.0.1:8765 MCP Server */}
                <div className="rounded-xl border border-slate-200 p-4 space-y-3.5 bg-slate-50/50">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-slate-900">
                      Local Loopback Sync Status
                    </h2>
                    <span className="text-xs text-slate-500 font-mono">
                      network_security_config.xml
                    </span>
                  </div>

                  {/* NotificationListener Toggle Row */}
                  <div className="flex items-center justify-between gap-3 py-1">
                    <div>
                      <div className="text-xs font-medium text-slate-900">
                        NotificationListener Permission
                      </div>
                      <div className="text-xs text-slate-500">
                        {isNotificationListenerEnabled
                          ? 'Granted · Listening to GPay, PhonePe, Paytm, BHIM & Banks'
                          : 'Disabled · Enable to capture incoming UPI alerts'}
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={isNotificationListenerEnabled}
                      aria-label="Toggle NotificationListener Permission"
                      onClick={() =>
                        setIsNotificationListenerEnabled((prev) => !prev)
                      }
                      className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        isNotificationListenerEnabled
                          ? 'bg-emerald-700 text-white'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {isNotificationListenerEnabled ? 'Granted' : 'Disabled'}
                    </button>
                  </div>

                  {/* Ktor CIO 127.0.0.1:8765 MCP Server Toggle Row */}
                  <div className="flex items-center justify-between gap-3 py-1 border-t border-slate-200/80 pt-2.5">
                    <div>
                      <div className="text-xs font-medium text-slate-900">
                        Ktor CIO MCP Server (127.0.0.1:8765)
                      </div>
                      <div className="text-xs font-mono text-slate-500">
                        {isMcpServerRunning
                          ? 'Active · Bound strictly to 127.0.0.1:8765/mcp'
                          : 'Stopped · Loopback socket closed'}
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={isMcpServerRunning}
                      aria-label="Toggle 127.0.0.1:8765 MCP Server"
                      onClick={() => setIsMcpServerRunning((prev) => !prev)}
                      className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        isMcpServerRunning
                          ? 'bg-emerald-700 text-white'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {isMcpServerRunning ? 'Active' : 'Stopped'}
                    </button>
                  </div>

                  {/* One-tap Copy MCP URL + Quick Instructions */}
                  <div className="p-3 rounded-lg bg-white border border-slate-200 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <code className="text-xs font-mono font-semibold text-slate-900">
                        {MCP_ENDPOINT_URL}
                      </code>
                      <button
                        type="button"
                        onClick={() =>
                          triggerCopyFeedback(
                            'EdgeSpend MCP URL',
                            MCP_ENDPOINT_URL
                          )
                        }
                        className="px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy MCP URL</span>
                      </button>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Paste <code className="font-mono">http://127.0.0.1:8765/mcp</code>{' '}
                      into <strong>Google AI Edge Gallery → MCP Servers</strong>,
                      then open the{' '}
                      <button
                        type="button"
                        onClick={() => setShowPromptHelperSheet(true)}
                        className="text-emerald-700 font-medium underline cursor-pointer"
                      >
                        Prompt Helper Sheet
                      </button>{' '}
                      to classify uncategorized UPI merchants on-device.
                    </p>
                  </div>
                </div>

                {/* 3. Monthly Category Breakdown (Exact SQL GROUP BY) */}
                <div className="rounded-xl border border-slate-200 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-slate-900">
                      Category Breakdown (SQL GROUP BY)
                    </h2>
                    <span className="text-xs text-slate-500 font-mono tabular-nums">
                      {dashboardState.categoryBreakdown.length} categories
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {dashboardState.categoryBreakdown.map((row) => {
                      const pct =
                        dashboardState.monthSpend > 0
                          ? Math.min(
                              100,
                              Math.round(
                                (row.totalAmount / dashboardState.monthSpend) *
                                  100
                              )
                            )
                          : 0;
                      return (
                        <div key={row.category} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-slate-800">
                              {row.category}{' '}
                              <span className="text-slate-400 font-mono">
                                ({row.transactionCount})
                              </span>
                            </span>
                            <span className="font-mono font-semibold text-slate-900 tabular-nums">
                              {formatInrCurrency(row.totalAmount)} ({pct}%)
                            </span>
                          </div>
                          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                row.category === 'Uncategorized'
                                  ? 'bg-amber-500'
                                  : 'bg-emerald-700'
                              }`}
                              style={{ width: `${Math.max(pct, 4)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 4. Recent Transactions List with Interactive Filter & Tap-to-Edit */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-semibold text-slate-900">
                        Recent Transactions ({filteredTransactions.length})
                      </h2>
                      <p className="text-xs text-slate-500">
                        Tap any transaction to edit clean merchant name &amp;
                        category
                      </p>
                    </div>

                    <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setCategoryFilter('ALL')}
                        className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                          categoryFilter === 'ALL'
                            ? 'bg-white text-slate-900 shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        All ({dashboardState.allExpenses.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setCategoryFilter('UNCATEGORIZED')}
                        className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                          categoryFilter === 'UNCATEGORIZED'
                            ? 'bg-white text-slate-900 shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Uncategorized ({dashboardState.uncategorizedCount})
                      </button>
                    </div>
                  </div>

                  <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden bg-white">
                    {filteredTransactions.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-500">
                        No transactions match the selected filter.
                      </div>
                    ) : (
                      filteredTransactions.map((expense) => {
                        const displayTitle =
                          expense.cleanMerchantName &&
                          expense.cleanMerchantName.trim().length > 0
                            ? expense.cleanMerchantName
                            : expense.rawMerchant;

                        const formattedTime = new Date(
                          expense.timestamp
                        ).toLocaleString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        });

                        return (
                          <button
                            key={expense.id}
                            type="button"
                            onClick={() => openEditModalFor(expense)}
                            className="w-full text-left p-3.5 hover:bg-slate-50 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="font-medium text-sm text-slate-900 truncate">
                                {displayTitle}
                              </div>
                              {expense.cleanMerchantName &&
                                expense.cleanMerchantName !==
                                  expense.rawMerchant && (
                                  <div className="text-[11px] font-mono text-slate-500 truncate mt-0.5">
                                    Raw UPI: {expense.rawMerchant}
                                  </div>
                                )}
                              {/* Clean unboxed metadata with typographic separators */}
                              <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 mt-1">
                                <span
                                  className={
                                    expense.isCategorized
                                      ? 'font-medium text-emerald-800'
                                      : 'font-medium text-amber-700'
                                  }
                                >
                                  {expense.category}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>{expense.sourceApp}</span>
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums">
                                  {formattedTime}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <span className="font-mono font-semibold text-sm text-slate-900 tabular-nums">
                                {formatInrCurrency(expense.amount)}
                              </span>
                              <Edit3 className="w-3.5 h-3.5 text-slate-400" />
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>

                  {/* Bottom Action Bar matching Compose FAB + Prompt Sheet */}
                  <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setShowPromptHelperSheet(true)}
                      className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                    >
                      Open Prompt Helper Sheet
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAddExpenseModal(true)}
                      className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>+ Add Cash Expense</span>
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* Right Column (7 cols): Live Notification Simulator & Ktor MCP Server Workbench */}
            <div className="lg:col-span-7 space-y-6">
              <McpInspectorPanel
                isMcpActive={isMcpServerRunning}
                isNotificationListenerEnabled={isNotificationListenerEnabled}
                uncategorizedCount={dashboardState.uncategorizedCount}
                rpcLogs={rpcLogs}
                lastNotificationDiag={lastNotificationDiag}
                onFireNotification={handleFireNotification}
                onExecuteMcpRequest={handleExecuteMcpRequest}
                onRunFullEdgeGallerySync={handleRunFullEdgeGallerySync}
              />
            </div>
          </div>
        )}

        {/* VIEW 2: Complete Production Kotlin & Jetpack Compose Source Codebase */}
        {activeSection === 'kotlin_code' && (
          <KotlinCodeViewer
            selectedFileId={selectedKotlinFileId}
            onSelectFileId={setSelectedKotlinFileId}
          />
        )}

        {/* VIEW 3: Dedicated MCP Protocol & Regex Workbench */}
        {activeSection === 'mcp_workbench' && (
          <McpInspectorPanel
            isMcpActive={isMcpServerRunning}
            isNotificationListenerEnabled={isNotificationListenerEnabled}
            uncategorizedCount={dashboardState.uncategorizedCount}
            rpcLogs={rpcLogs}
            lastNotificationDiag={lastNotificationDiag}
            onFireNotification={handleFireNotification}
            onExecuteMcpRequest={handleExecuteMcpRequest}
            onRunFullEdgeGallerySync={handleRunFullEdgeGallerySync}
          />
        )}
      </main>

      {/* DIALOG 1: "+ Add Cash Expense" Modal (Mirrors AddManualExpenseDialog in DashboardScreen.kt) */}
      {showAddExpenseModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-cash-dialog-title"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h2
                id="add-cash-dialog-title"
                className="text-lg font-bold text-slate-900"
              >
                Add Cash / Manual Expense
              </h2>
              <button
                type="button"
                aria-label="Close Add Expense Modal"
                onClick={() => {
                  setShowAddExpenseModal(false);
                  setAddFormError('');
                }}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmAddManualExpense} className="space-y-4">
              <div>
                <label
                  htmlFor="cash-amount-input"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Amount (₹ INR)
                </label>
                <input
                  id="cash-amount-input"
                  type="number"
                  step="0.01"
                  placeholder="e.g. 250.00"
                  value={newAmountInput}
                  onChange={(e) => {
                    setNewAmountInput(e.target.value);
                    setAddFormError('');
                  }}
                  className="w-full px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div>
                <label
                  htmlFor="cash-merchant-input"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Merchant / Description
                </label>
                <input
                  id="cash-merchant-input"
                  type="text"
                  placeholder="e.g. Indiranagar Fruit Market"
                  value={newMerchantInput}
                  onChange={(e) => {
                    setNewMerchantInput(e.target.value);
                    setAddFormError('');
                  }}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Category
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {ALL_DISPLAY_CATEGORIES.map((category) => (
                    <button
                      key={category}
                      type="button"
                      onClick={() => setNewCategoryInput(category)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        newCategoryInput === category
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {category}
                    </button>
                  ))}
                </div>
              </div>

              {addFormError && (
                <p className="text-xs text-red-600 font-medium">
                  {addFormError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddExpenseModal(false);
                    setAddFormError('');
                  }}
                  className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors cursor-pointer"
                >
                  Save Cash Expense
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DIALOG 2: Tap-to-Edit Transaction Category Modal (Mirrors EditCategoryDialog in DashboardScreen.kt) */}
      {editingExpense && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-category-dialog-title"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <h2
                id="edit-category-dialog-title"
                className="text-lg font-bold text-slate-900"
              >
                Categorize Transaction
              </h2>
              <button
                type="button"
                aria-label="Close Edit Category Modal"
                onClick={() => setEditingExpense(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-600 space-y-1">
              <div>Raw UPI String: {editingExpense.rawMerchant}</div>
              <div>
                Amount: {formatInrCurrency(editingExpense.amount)} · Source:{' '}
                {editingExpense.sourceApp}
              </div>
            </div>

            <form onSubmit={handleConfirmEditCategory} className="space-y-4">
              <div>
                <label
                  htmlFor="edit-clean-merchant-input"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Clean Merchant Name
                </label>
                <input
                  id="edit-clean-merchant-input"
                  type="text"
                  value={editCleanMerchant}
                  onChange={(e) => setEditCleanMerchant(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Standard Category
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {VALID_STANDARD_CATEGORIES.map((category) => (
                    <button
                      key={category}
                      type="button"
                      onClick={() => setEditSelectedCategory(category)}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                        editSelectedCategory === category
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {category}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingExpense(null)}
                  className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors cursor-pointer"
                >
                  Save to Room SQLite
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SHEET 3: Google AI Edge Gallery Prompt Helper Bottom Sheet */}
      {showPromptHelperSheet && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="prompt-sheet-title"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-emerald-700" />
                <h2
                  id="prompt-sheet-title"
                  className="text-lg font-bold text-slate-900"
                >
                  Google AI Edge Gallery Prompt Helper
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close Prompt Helper Sheet"
                onClick={() => setShowPromptHelperSheet(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-700">
                1. Local Loopback MCP Endpoint (Ktor CIO on 127.0.0.1:8765)
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                <code className="text-xs font-mono font-semibold text-slate-900">
                  {MCP_ENDPOINT_URL}
                </code>
                <button
                  type="button"
                  onClick={() =>
                    triggerCopyFeedback('EdgeSpend MCP URL', MCP_ENDPOINT_URL)
                  }
                  className="px-3 py-1 text-xs font-medium bg-white border border-slate-300 rounded hover:bg-slate-100 cursor-pointer"
                >
                  Copy URL
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-700">
                2. One-Tap Copyable Prompt for Google AI Edge Gallery
              </div>
              <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 text-sm text-slate-800 leading-relaxed">
                "{EDGE_GALLERY_HELPER_PROMPT}"
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-2">
              <button
                type="button"
                onClick={() =>
                  triggerCopyFeedback(
                    'Edge Gallery Prompt',
                    EDGE_GALLERY_HELPER_PROMPT
                  )
                }
                className="px-4 py-2.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Prompt for Edge Gallery</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  handleRunFullEdgeGallerySync();
                  setShowPromptHelperSheet(false);
                }}
                className="px-4 py-2.5 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Simulate Prompt Execution Now</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clean Minimal Footer */}
      <footer className="bg-white border-t border-slate-200 px-6 py-4 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-4">
        <div>
          EdgeSpend Android Systems Architecture · Kotlin + Jetpack Compose +
          Room SQLite + Ktor CIO Local MCP
        </div>
        <div className="font-mono">http://127.0.0.1:8765/mcp</div>
      </footer>
    </div>
  );
}
