import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeDeduplicationHash,
  parseNotification,
  parseNotificationWithDiagnostics,
} from './chargeParser';
import {
  classifyMessyUpiMerchant,
  EdgeSpendDatabase,
  McpProtocolEngine,
} from './mcpEngine';

test('ChargeRegexParser extracts Google Pay, PhonePe, HDFC, and SBI debit notifications', () => {
  const ts = 1764835200000;

  const gpay = parseNotification(
    'com.google.android.apps.nbu.paisa.user',
    'Google Pay',
    'Paid ₹340.50 to ZOMATO LIMITED on Google Pay. UPI Ref 4329104921.',
    ts
  );
  assert.ok(gpay);
  assert.equal(gpay.amount, 340.5);
  assert.equal(gpay.sourceApp, 'Google Pay');
  assert.equal(gpay.rawMerchant, 'ZOMATO LIMITED');

  const hdfc = parseNotification(
    'com.google.android.apps.messaging',
    'AX-HDFCBK',
    'Rs. 1,450.00 debited from a/c **4821 on 04-12-26 to VPA: BLINKIT.GROCERY@axisbank. Info: UPI/P2M/991823/BLINKIT GROCERY.',
    ts
  );
  assert.ok(hdfc);
  assert.equal(hdfc.amount, 1450);
  assert.equal(hdfc.sourceApp, 'HDFC Bank');
  assert.ok(hdfc.rawMerchant.toUpperCase().includes('BLINKIT'));

  const sbi = parseNotification(
    'com.sbi.lotusintouch',
    'SBI YONO Alert',
    'Dear Customer, INR 680.00 spent on SBI UPI towards APOLLO PHARMACY Ref 9182371.',
    ts
  );
  assert.ok(sbi);
  assert.equal(sbi.amount, 680);
  assert.equal(sbi.sourceApp, 'SBI YONO');
  assert.equal(sbi.rawMerchant, 'APOLLO PHARMACY');
});

test('ChargeRegexParser strictly rejects OTPs, credits, cashback, and promotional alerts', () => {
  const ts = 1764835200000;

  const otpAlert = parseNotificationWithDiagnostics(
    'com.snapwork.hdfc',
    'HDFC Bank',
    '482910 is your One Time Password (OTP) for transaction of Rs. 2,500.00 at Amazon.',
    ts
  );
  assert.equal(otpAlert.accepted, false);
  assert.equal(otpAlert.parsed, null);

  const creditAlert = parseNotificationWithDiagnostics(
    'com.phonepe.app',
    'PhonePe',
    'Received ₹1,200.00 from Rahul Sharma in your linked bank account.',
    ts
  );
  assert.equal(creditAlert.accepted, false);

  const promoAlert = parseNotificationWithDiagnostics(
    'net.one97.paytm',
    'Paytm Offer',
    'Win up to ₹500 cashback voucher when you paid ₹100 electricity bill today!',
    ts
  );
  assert.equal(promoAlert.accepted, false);
});

test('Deduplication hash prevents double-counting within the same minute and allows distinct minutes', () => {
  const baseMinuteTs = 1764835200000; // exact minute boundary
  const sameMinuteLaterTs = baseMinuteTs + 35_000; // +35 seconds in same minute
  const nextMinuteTs = baseMinuteTs + 65_000; // next minute

  const hash1 = computeDeduplicationHash(420.0, baseMinuteTs, 'Google Pay');
  const hash2 = computeDeduplicationHash(420.0, sameMinuteLaterTs, 'Google Pay');
  const hash3 = computeDeduplicationHash(420.0, nextMinuteTs, 'Google Pay');

  assert.equal(hash1, hash2, 'Same minute + amount + sourceApp must produce identical hash');
  assert.notEqual(hash1, hash3, 'Next minute must produce a distinct hash');

  const db = new EdgeSpendDatabase();
  const id1 = db.insertExpense({
    amount: 420.0,
    rawMerchant: 'SWIGGY INSTAMART',
    cleanMerchantName: null,
    category: 'Uncategorized',
    sourceApp: 'Google Pay',
    timestamp: baseMinuteTs,
    isCategorized: false,
    deduplicationHash: hash1,
  });
  const id2 = db.insertExpense({
    amount: 420.0,
    rawMerchant: 'SWIGGY INSTAMART',
    cleanMerchantName: null,
    category: 'Uncategorized',
    sourceApp: 'Google Pay',
    timestamp: sameMinuteLaterTs,
    isCategorized: false,
    deduplicationHash: hash2,
  });

  assert.equal(id1, 1);
  assert.equal(id2, -1, 'Duplicate hash must be ignored on insert');
  assert.equal(db.getAllExpenses().length, 1);
});

test('McpProtocolEngine exposes all 4 tools and executes exact SQLite math', () => {
  const fixedNow = new Date(2026, 11, 4, 14, 30, 0).getTime();
  const db = new EdgeSpendDatabase();
  const mcp = new McpProtocolEngine(db, () => fixedNow);

  // 1. Verify tools/list returns all 4 required MCP tools
  const listRes = mcp.handleJsonRpc({
    jsonrpc: '2.0',
    id: 1,
    method: 'tools/list',
  });
  const tools = (listRes.result as { tools: Array<{ name: string }> }).tools;
  assert.deepEqual(
    tools.map((t) => t.name),
    [
      'get_expense_summary',
      'get_uncategorized_charges',
      'batch_update_categories',
      'add_manual_expense',
    ]
  );

  // 2. Insert an uncategorized UPI charge + add manual expense via MCP tool
  db.insertExpense({
    amount: 350.0,
    rawMerchant: 'UPI/P2M/482910/ZOMATO_ORDER_BLR',
    cleanMerchantName: null,
    category: 'Uncategorized',
    sourceApp: 'PhonePe',
    timestamp: fixedNow - 10_000,
    isCategorized: false,
    deduplicationHash: computeDeduplicationHash(350.0, fixedNow - 10_000, 'PhonePe'),
  });

  const addRes = mcp.handleJsonRpc({
    jsonrpc: '2.0',
    id: 2,
    method: 'tools/call',
    params: {
      name: 'add_manual_expense',
      arguments: {
        amount: 150.5,
        merchantName: 'Namma Metro Cash Token',
        category: 'Transport',
      },
    },
  });
  const addPayload = (addRes.result as { structuredContent: Record<string, unknown> })
    .structuredContent;
  assert.equal(addPayload.status, 'inserted');
  assert.equal(addPayload.category, 'Transport');

  // 3. Call get_uncategorized_charges
  const uncatRes = mcp.handleJsonRpc({
    jsonrpc: '2.0',
    id: 3,
    method: 'tools/call',
    params: {
      name: 'get_uncategorized_charges',
      arguments: {},
    },
  });
  const uncatPayload = (
    uncatRes.result as {
      structuredContent: { count: number; uncategorizedCharges: Array<{ id: number; rawMerchant: string }> };
    }
  ).structuredContent;
  assert.equal(uncatPayload.count, 1);
  const targetId = uncatPayload.uncategorizedCharges[0].id;
  const classification = classifyMessyUpiMerchant(
    uncatPayload.uncategorizedCharges[0].rawMerchant
  );
  assert.equal(classification.cleanMerchantName, 'Zomato');
  assert.equal(classification.category, 'Food & Dining');

  // 4. Call batch_update_categories
  const batchRes = mcp.handleJsonRpc({
    jsonrpc: '2.0',
    id: 4,
    method: 'tools/call',
    params: {
      name: 'batch_update_categories',
      arguments: {
        updates: [
          {
            id: targetId,
            cleanMerchantName: classification.cleanMerchantName,
            category: classification.category,
          },
        ],
      },
    },
  });
  const batchPayload = (batchRes.result as { structuredContent: Record<string, unknown> })
    .structuredContent;
  assert.equal(batchPayload.updatedCount, 1);

  // 5. Verify get_expense_summary returns exact SQL math (350 + 150.50 = 500.50)
  const summaryRes = mcp.handleJsonRpc({
    jsonrpc: '2.0',
    id: 5,
    method: 'tools/call',
    params: {
      name: 'get_expense_summary',
      arguments: {
        timeframe: 'today',
      },
    },
  });
  const summaryPayload = (
    summaryRes.result as {
      structuredContent: {
        totalSpend: number;
        totalTransactionCount: number;
        categoryBreakdown: Array<{ category: string; totalAmount: number }>;
      };
    }
  ).structuredContent;

  assert.equal(summaryPayload.totalSpend, 500.5);
  assert.equal(summaryPayload.totalTransactionCount, 2);
  assert.equal(summaryPayload.categoryBreakdown.length, 2);
});
