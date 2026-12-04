/**
 * Deterministic SQLite / Room Expense Store & JSON-RPC 2.0 MCP Protocol Engine
 * Mirrors ExpenseDao.kt and McpProtocolHandler.kt on 127.0.0.1:8765/mcp.
 */

import {
  computeDeduplicationHash,
  EXPENSE_CATEGORIES,
  ExpenseCategory,
  normalizeCategoryOrDefault,
  VALID_STANDARD_CATEGORIES,
} from './chargeParser';

export interface ExpenseEntity {
  id: number;
  amount: number;
  rawMerchant: string;
  cleanMerchantName: string | null;
  category: ExpenseCategory;
  sourceApp: string;
  timestamp: number;
  isCategorized: boolean;
  deduplicationHash: string;
}

export interface CategoryTotalProjection {
  category: ExpenseCategory;
  totalAmount: number;
  transactionCount: number;
}

export type TimeframeOption = 'today' | 'this_week' | 'this_month' | 'all_time';

export interface JsonRpcRequest {
  jsonrpc: '2.0';
  id?: number | string | null;
  method: string;
  params?: Record<string, unknown>;
}

export interface JsonRpcResponse {
  jsonrpc: '2.0';
  id: number | string | null;
  result?: unknown;
  error?: {
    code: number;
    message: string;
  };
}

export class EdgeSpendDatabase {
  private expenses: ExpenseEntity[] = [];
  private nextId = 1;

  constructor(initialSeed: Omit<ExpenseEntity, 'id'>[] = []) {
    for (const item of initialSeed) {
      this.insertExpense(item);
    }
  }

  /**
   * Mirrors `@Insert(onConflict = OnConflictStrategy.IGNORE)` on unique `deduplicationHash`.
   * Returns new row ID or -1 if ignored due to duplicate hash.
   */
  insertExpense(expense: Omit<ExpenseEntity, 'id'>): number {
    const exists = this.expenses.some(
      (e) => e.deduplicationHash === expense.deduplicationHash
    );
    if (exists) {
      return -1;
    }
    const id = this.nextId++;
    const entity: ExpenseEntity = {
      ...expense,
      id,
    };
    this.expenses.push(entity);
    this.expenses.sort((a, b) => b.timestamp - a.timestamp);
    return id;
  }

  getAllExpenses(): ExpenseEntity[] {
    return [...this.expenses].sort((a, b) => b.timestamp - a.timestamp);
  }

  /**
   * Exact SQL `SELECT COALESCE(SUM(amount), 0.0) FROM expenses WHERE timestamp >= :start AND timestamp <= :end`
   */
  getTotalSpentBetween(startTimeMillis: number, endTimeMillis: number): number {
    let sum = 0;
    for (const e of this.expenses) {
      if (e.timestamp >= startTimeMillis && e.timestamp <= endTimeMillis) {
        sum += e.amount;
      }
    }
    return Math.round(sum * 100) / 100;
  }

  getTransactionCountBetween(
    startTimeMillis: number,
    endTimeMillis: number
  ): number {
    let count = 0;
    for (const e of this.expenses) {
      if (e.timestamp >= startTimeMillis && e.timestamp <= endTimeMillis) {
        count++;
      }
    }
    return count;
  }

  /**
   * Exact SQL `SELECT category, SUM(amount), COUNT(*) FROM expenses WHERE ... GROUP BY category ORDER BY totalAmount DESC`
   */
  getCategoryTotalsBetween(
    startTimeMillis: number,
    endTimeMillis: number
  ): CategoryTotalProjection[] {
    const groups = new Map<
      ExpenseCategory,
      { totalAmount: number; transactionCount: number }
    >();

    for (const e of this.expenses) {
      if (e.timestamp >= startTimeMillis && e.timestamp <= endTimeMillis) {
        const current = groups.get(e.category) ?? {
          totalAmount: 0,
          transactionCount: 0,
        };
        current.totalAmount =
          Math.round((current.totalAmount + e.amount) * 100) / 100;
        current.transactionCount += 1;
        groups.set(e.category, current);
      }
    }

    return Array.from(groups.entries())
      .map(([category, stats]) => ({
        category,
        totalAmount: stats.totalAmount,
        transactionCount: stats.transactionCount,
      }))
      .sort((a, b) => b.totalAmount - a.totalAmount);
  }

  /**
   * Exact SQL `SELECT * FROM expenses WHERE is_categorized = 0 ORDER BY timestamp DESC LIMIT :limit`
   */
  getUncategorizedCharges(limit = 20): ExpenseEntity[] {
    return this.expenses
      .filter((e) => !e.isCategorized)
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, limit);
  }

  updateCategoryAndMerchant(
    id: number,
    cleanMerchantName: string,
    category: string
  ): number {
    const idx = this.expenses.findIndex((e) => e.id === id);
    if (idx === -1) return 0;

    const normalizedCategory = normalizeCategoryOrDefault(category);
    this.expenses[idx] = {
      ...this.expenses[idx],
      cleanMerchantName: cleanMerchantName.trim(),
      category: normalizedCategory,
      isCategorized: true,
    };
    return 1;
  }

  batchUpdateCategories(
    updates: Array<{ id: number; cleanMerchantName: string; category: string }>
  ): number {
    let updatedCount = 0;
    for (const item of updates) {
      updatedCount += this.updateCategoryAndMerchant(
        item.id,
        item.cleanMerchantName,
        item.category
      );
    }
    return updatedCount;
  }
}

export function resolveTimeframeWindow(
  timeframe: string,
  referenceNowMillis: number = Date.now()
): { startMillis: number; endMillis: number } {
  const nowDate = new Date(referenceNowMillis);

  if (timeframe === 'today') {
    const startOfToday = new Date(
      nowDate.getFullYear(),
      nowDate.getMonth(),
      nowDate.getDate(),
      0,
      0,
      0,
      0
    ).getTime();
    return { startMillis: startOfToday, endMillis: referenceNowMillis };
  }

  if (timeframe === 'this_week') {
    const day = nowDate.getDay(); // 0 (Sun) to 6 (Sat)
    const diffToMonday = day === 0 ? 6 : day - 1;
    const monday = new Date(
      nowDate.getFullYear(),
      nowDate.getMonth(),
      nowDate.getDate() - diffToMonday,
      0,
      0,
      0,
      0
    ).getTime();
    return { startMillis: monday, endMillis: referenceNowMillis };
  }

  if (timeframe === 'this_month') {
    const startOfMonth = new Date(
      nowDate.getFullYear(),
      nowDate.getMonth(),
      1,
      0,
      0,
      0,
      0
    ).getTime();
    return { startMillis: startOfMonth, endMillis: referenceNowMillis };
  }

  return { startMillis: 0, endMillis: referenceNowMillis };
}

export function formatInrCurrency(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/**
 * Embedded MCP Protocol Handler matching `McpProtocolHandler.kt` on `http://127.0.0.1:8765/mcp`
 */
export class McpProtocolEngine {
  constructor(
    private readonly db: EdgeSpendDatabase,
    private readonly clock: () => number = () => Date.now()
  ) {}

  handleJsonRpc(request: JsonRpcRequest): JsonRpcResponse {
    const reqId = request.id ?? null;

    if (request.method === 'initialize') {
      return {
        jsonrpc: '2.0',
        id: reqId,
        result: {
          protocolVersion: '2024-11-05',
          capabilities: {
            tools: { listChanged: false },
          },
          serverInfo: {
            name: 'edgespend-local-mcp',
            version: '1.0.0',
            bindAddress: '127.0.0.1:8765',
          },
        },
      };
    }

    if (request.method === 'tools/list') {
      return {
        jsonrpc: '2.0',
        id: reqId,
        result: {
          tools: [
            {
              name: 'get_expense_summary',
              description:
                'Accepts timeframe (today, this_week, this_month, all_time) and returns exact SQL-calculated totals grouped by category plus total count.',
              inputSchema: {
                type: 'object',
                properties: {
                  timeframe: {
                    type: 'string',
                    enum: ['today', 'this_week', 'this_month', 'all_time'],
                  },
                },
                required: ['timeframe'],
              },
            },
            {
              name: 'get_uncategorized_charges',
              description:
                'Returns up to 20 transactions where isCategorized = false (id, amount, rawMerchant, sourceApp, date) so the on-device LLM in Edge Gallery can classify messy UPI strings.',
              inputSchema: {
                type: 'object',
                properties: {},
              },
            },
            {
              name: 'batch_update_categories',
              description:
                'Accepts a JSON array of {id, cleanMerchantName, category} from the fixed standard categories and updates Room DB.',
              inputSchema: {
                type: 'object',
                properties: {
                  updates: {
                    type: 'array',
                    items: {
                      type: 'object',
                      properties: {
                        id: { type: 'integer' },
                        cleanMerchantName: { type: 'string' },
                        category: {
                          type: 'string',
                          enum: VALID_STANDARD_CATEGORIES,
                        },
                      },
                      required: ['id', 'cleanMerchantName', 'category'],
                    },
                  },
                },
                required: ['updates'],
              },
            },
            {
              name: 'add_manual_expense',
              description:
                'Allows adding a cash or manual charge directly from an Edge Gallery chat prompt.',
              inputSchema: {
                type: 'object',
                properties: {
                  amount: { type: 'number' },
                  merchantName: { type: 'string' },
                  category: {
                    type: 'string',
                    enum: VALID_STANDARD_CATEGORIES,
                  },
                  sourceApp: { type: 'string' },
                },
                required: ['amount', 'merchantName'],
              },
            },
          ],
        },
      };
    }

    if (request.method === 'tools/call') {
      const params = request.params ?? {};
      const toolName = String(params.name ?? '');
      const args = (params.arguments as Record<string, unknown>) ?? {};

      try {
        let structuredPayload: Record<string, unknown>;

        switch (toolName) {
          case 'get_expense_summary':
            structuredPayload = this.callGetExpenseSummary(args);
            break;
          case 'get_uncategorized_charges':
            structuredPayload = this.callGetUncategorizedCharges();
            break;
          case 'batch_update_categories':
            structuredPayload = this.callBatchUpdateCategories(args);
            break;
          case 'add_manual_expense':
            structuredPayload = this.callAddManualExpense(args);
            break;
          default:
            return {
              jsonrpc: '2.0',
              id: reqId,
              error: {
                code: -32602,
                message: `Unknown MCP tool: ${toolName}`,
              },
            };
        }

        return {
          jsonrpc: '2.0',
          id: reqId,
          result: {
            content: [
              {
                type: 'text',
                text: JSON.stringify(structuredPayload, null, 2),
              },
            ],
            structuredContent: structuredPayload,
            isError: false,
          },
        };
      } catch (err) {
        return {
          jsonrpc: '2.0',
          id: reqId,
          error: {
            code: -32603,
            message:
              err instanceof Error ? err.message : 'Internal tool error',
          },
        };
      }
    }

    return {
      jsonrpc: '2.0',
      id: reqId,
      error: {
        code: -32601,
        message: `Method not found: ${request.method}`,
      },
    };
  }

  private callGetExpenseSummary(
    args: Record<string, unknown>
  ): Record<string, unknown> {
    const timeframe = String(args.timeframe ?? 'this_month');
    const now = this.clock();
    const { startMillis, endMillis } = resolveTimeframeWindow(timeframe, now);

    const totalSpend = this.db.getTotalSpentBetween(startMillis, endMillis);
    const totalCount = this.db.getTransactionCountBetween(
      startMillis,
      endMillis
    );
    const breakdown = this.db.getCategoryTotalsBetween(startMillis, endMillis);

    return {
      timeframe,
      currency: 'INR',
      totalSpend,
      formattedTotalSpend: formatInrCurrency(totalSpend),
      totalTransactionCount: totalCount,
      categoryBreakdown: breakdown.map((row) => ({
        category: row.category,
        totalAmount: row.totalAmount,
        formattedAmount: formatInrCurrency(row.totalAmount),
        transactionCount: row.transactionCount,
      })),
    };
  }

  private callGetUncategorizedCharges(): Record<string, unknown> {
    const rows = this.db.getUncategorizedCharges(20);
    return {
      count: rows.length,
      uncategorizedCharges: rows.map((r) => ({
        id: r.id,
        amount: r.amount,
        rawMerchant: r.rawMerchant,
        sourceApp: r.sourceApp,
        date: new Date(r.timestamp).toISOString(),
      })),
    };
  }

  private callBatchUpdateCategories(
    args: Record<string, unknown>
  ): Record<string, unknown> {
    const rawUpdates = Array.isArray(args.updates) ? args.updates : [];
    const parsedUpdates: Array<{
      id: number;
      cleanMerchantName: string;
      category: string;
    }> = [];

    for (const item of rawUpdates) {
      if (item && typeof item === 'object') {
        const rec = item as Record<string, unknown>;
        const id = Number(rec.id);
        const cleanMerchantName = String(rec.cleanMerchantName ?? '').trim();
        const category = String(rec.category ?? 'Other');
        if (Number.isFinite(id) && cleanMerchantName.length > 0) {
          parsedUpdates.push({ id, cleanMerchantName, category });
        }
      }
    }

    const updatedCount = this.db.batchUpdateCategories(parsedUpdates);
    return {
      status: 'success',
      requestedCount: parsedUpdates.length,
      updatedCount,
    };
  }

  private callAddManualExpense(
    args: Record<string, unknown>
  ): Record<string, unknown> {
    const amount = Number(args.amount);
    const merchantName = String(args.merchantName ?? '').trim();
    const rawCategory =
      typeof args.category === 'string' ? args.category.trim() : '';
    const sourceApp =
      typeof args.sourceApp === 'string' && args.sourceApp.trim().length > 0
        ? args.sourceApp.trim()
        : 'Cash / Manual';

    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error('Amount must be a positive number in INR');
    }
    if (!merchantName) {
      throw new Error('merchantName is required');
    }

    const isCategorized =
      rawCategory.length > 0 &&
      rawCategory.toLowerCase() !==
        EXPENSE_CATEGORIES.UNCATEGORIZED.toLowerCase();

    const normalizedCategory: ExpenseCategory = isCategorized
      ? normalizeCategoryOrDefault(rawCategory)
      : EXPENSE_CATEGORIES.UNCATEGORIZED;

    const now = this.clock();
    const deduplicationHash = computeDeduplicationHash(
      amount,
      now,
      `${sourceApp}|${merchantName}`
    );

    const insertedId = this.db.insertExpense({
      amount,
      rawMerchant: merchantName,
      cleanMerchantName: isCategorized ? merchantName : null,
      category: normalizedCategory,
      sourceApp,
      timestamp: now,
      isCategorized,
      deduplicationHash,
    });

    return {
      status: insertedId !== -1 ? 'inserted' : 'duplicate_ignored',
      id: insertedId,
      amount,
      merchantName,
      category: normalizedCategory,
      isCategorized,
    };
  }
}

/**
 * Deterministic On-Device Edge Gallery Classifier simulator for noisy Indian UPI strings.
 * Used when the user triggers "Run Edge Gallery AI Sync" in the interactive emulator.
 */
export function classifyMessyUpiMerchant(rawMerchant: string): {
  cleanMerchantName: string;
  category: ExpenseCategory;
} {
  const upper = rawMerchant.toUpperCase();

  if (
    upper.includes('SWIGGY') ||
    upper.includes('INSTAMART') ||
    upper.includes('BLINKIT') ||
    upper.includes('ZEPTO') ||
    upper.includes('BIGBASKET') ||
    upper.includes('DMART')
  ) {
    if (
      upper.includes('INSTAMART') ||
      upper.includes('BLINKIT') ||
      upper.includes('ZEPTO') ||
      upper.includes('BIGBASKET') ||
      upper.includes('DMART')
    ) {
      const name = upper.includes('INSTAMART')
        ? 'Swiggy Instamart'
        : upper.includes('BLINKIT')
        ? 'Blinkit Groceries'
        : upper.includes('ZEPTO')
        ? 'Zepto Now'
        : upper.includes('BIGBASKET')
        ? 'BigBasket'
        : 'DMart Supermarket';
      return { cleanMerchantName: name, category: 'Groceries' };
    }
    return { cleanMerchantName: 'Swiggy Food Delivery', category: 'Food & Dining' };
  }

  if (
    upper.includes('ZOMATO') ||
    upper.includes('STARBUCKS') ||
    upper.includes('THIRD WAVE') ||
    upper.includes('MCDONALD') ||
    upper.includes('DOMINOS') ||
    upper.includes('CAFE') ||
    upper.includes('RESTAURANT') ||
    upper.includes('BIRYANI')
  ) {
    const clean = upper.includes('ZOMATO')
      ? 'Zomato'
      : upper.includes('STARBUCKS')
      ? 'Starbucks Coffee'
      : upper.includes('THIRD WAVE')
      ? 'Third Wave Coffee'
      : upper.includes('DOMINOS')
      ? "Domino's Pizza"
      : 'Local Café & Dining';
    return { cleanMerchantName: clean, category: 'Food & Dining' };
  }

  if (
    upper.includes('UBER') ||
    upper.includes('OLA') ||
    upper.includes('RAPIDO') ||
    upper.includes('NAMMA YATRI') ||
    upper.includes('NAMMA_YATRI') ||
    upper.includes('IRCTC') ||
    upper.includes('BMRCL') ||
    upper.includes('METRO') ||
    upper.includes('HPCL') ||
    upper.includes('INDIAN OIL') ||
    upper.includes('SHELL')
  ) {
    const clean = upper.includes('UBER')
      ? 'Uber India'
      : upper.includes('OLA')
      ? 'Ola Cabs'
      : upper.includes('RAPIDO')
      ? 'Rapido Bike Taxi'
      : upper.includes('NAMMA YATRI') || upper.includes('NAMMA_YATRI')
      ? 'Namma Yatri Auto'
      : upper.includes('IRCTC')
      ? 'IRCTC Railways'
      : upper.includes('HPCL') || upper.includes('INDIAN OIL')
      ? 'Fuel Station (Petro)'
      : 'Metro Transit';
    return { cleanMerchantName: clean, category: 'Transport' };
  }

  if (
    upper.includes('BESCOM') ||
    upper.includes('AIRTEL') ||
    upper.includes('JIO') ||
    upper.includes('ACT FIBERNET') ||
    upper.includes('TATA POWER') ||
    upper.includes('ELECTRICITY') ||
    upper.includes('BBMP')
  ) {
    const clean = upper.includes('BESCOM')
      ? 'BESCOM Electricity'
      : upper.includes('AIRTEL')
      ? 'Airtel Fiber & Mobile'
      : upper.includes('JIO')
      ? 'Reliance Jio'
      : 'Utility Bill Payment';
    return { cleanMerchantName: clean, category: 'Bills & Utilities' };
  }

  if (
    upper.includes('AMAZON') ||
    upper.includes('FLIPKART') ||
    upper.includes('MYNTRA') ||
    upper.includes('NYKAA') ||
    upper.includes('DECATHLON') ||
    upper.includes('CROMA')
  ) {
    const clean = upper.includes('AMAZON')
      ? 'Amazon India'
      : upper.includes('FLIPKART')
      ? 'Flipkart'
      : upper.includes('MYNTRA')
      ? 'Myntra Fashion'
      : upper.includes('DECATHLON')
      ? 'Decathlon Sports'
      : 'Retail Shopping';
    return { cleanMerchantName: clean, category: 'Shopping' };
  }

  if (
    upper.includes('APOLLO') ||
    upper.includes('PHARMACY') ||
    upper.includes('1MG') ||
    upper.includes('MEDPLUS') ||
    upper.includes('PRACT') ||
    upper.includes('HOSPITAL')
  ) {
    const clean = upper.includes('APOLLO')
      ? 'Apollo Pharmacy'
      : upper.includes('1MG')
      ? 'Tata 1mg Health'
      : 'Medical & Pharmacy';
    return { cleanMerchantName: clean, category: 'Health' };
  }

  if (
    upper.includes('NETFLIX') ||
    upper.includes('BOOKMYSHOW') ||
    upper.includes('SPOTIFY') ||
    upper.includes('PVR') ||
    upper.includes('YOUTUBE')
  ) {
    const clean = upper.includes('BOOKMYSHOW')
      ? 'BookMyShow Tickets'
      : upper.includes('NETFLIX')
      ? 'Netflix India'
      : upper.includes('PVR')
      ? 'PVR Inox Cinemas'
      : 'Digital Entertainment';
    return { cleanMerchantName: clean, category: 'Entertainment' };
  }

  // Clean up messy UPI VPA handles like BHARATPE.902184@yesbank -> BharatPe Merchant
  const stripped = rawMerchant
    .replace(/@[a-zA-Z0-9._-]+$/, '')
    .replace(/^(UPI|VPA|P2M|P2A|BHARATPE|PAYTMQR)[0-9/_.-]*/i, '')
    .replace(/[._-]+/g, ' ')
    .trim();

  if (stripped.length >= 3) {
    const titleCased = stripped
      .split(/\s+/)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');
    return { cleanMerchantName: titleCased, category: 'Other' };
  }

  return { cleanMerchantName: rawMerchant, category: 'Other' };
}
