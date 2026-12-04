/**
 * Deterministic Charge Regex Parser & Deduplication Engine
 * Mirrors the exact Kotlin logic in ChargeRegexParser (ExpenseNotificationListener.kt).
 */

export const EXPENSE_CATEGORIES = {
  UNCATEGORIZED: 'Uncategorized',
  FOOD_AND_DINING: 'Food & Dining',
  GROCERIES: 'Groceries',
  TRANSPORT: 'Transport',
  BILLS_AND_UTILITIES: 'Bills & Utilities',
  SHOPPING: 'Shopping',
  ENTERTAINMENT: 'Entertainment',
  HEALTH: 'Health',
  TRANSFERS: 'Transfers',
  OTHER: 'Other',
} as const;

export type StandardCategory =
  | 'Food & Dining'
  | 'Groceries'
  | 'Transport'
  | 'Bills & Utilities'
  | 'Shopping'
  | 'Entertainment'
  | 'Health'
  | 'Transfers'
  | 'Other';

export type ExpenseCategory = StandardCategory | 'Uncategorized';

export const VALID_STANDARD_CATEGORIES: StandardCategory[] = [
  'Food & Dining',
  'Groceries',
  'Transport',
  'Bills & Utilities',
  'Shopping',
  'Entertainment',
  'Health',
  'Transfers',
  'Other',
];

export const ALL_DISPLAY_CATEGORIES: ExpenseCategory[] = [
  ...VALID_STANDARD_CATEGORIES,
  'Uncategorized',
];

export function normalizeCategoryOrDefault(input: string): StandardCategory {
  const trimmed = (input || '').trim().toLowerCase();
  const match = VALID_STANDARD_CATEGORIES.find(
    (c) => c.toLowerCase() === trimmed
  );
  return match ?? 'Other';
}

export const SUPPORTED_PACKAGES: Record<string, string> = {
  'com.google.android.apps.nbu.paisa.user': 'Google Pay',
  'com.phonepe.app': 'PhonePe',
  'net.one97.paytm': 'Paytm',
  'in.org.npci.upiapp': 'BHIM',
  'com.snapwork.hdfc': 'HDFC Bank',
  'com.sbi.lotusintouch': 'SBI YONO',
  'com.csam.icici.bank.imobile': 'ICICI iMobile',
  'com.infrasofttech.centralbank': 'Union Bank',
  'com.axis.mobile': 'Axis Mobile',
  'com.google.android.apps.messaging': 'Bank SMS',
  'com.samsung.android.messaging': 'Bank SMS',
};

const DEBIT_KEYWORD_REGEX =
  /\b(debited|paid|sent|spent|payment\s+of|transferred|purchase\s+of)\b/i;

const IGNORE_ALERT_REGEX =
  /\b(credited|received|refund|cashback|otp|one\s+time\s+password|verification\s+code|avail\s+bal|available\s+limit|win\s+up\s+to|offer|voucher|reward|failed|declined|reversed|mandate\s+created|autopay\s+setup|collect\s+request)\b/i;

const AMOUNT_REGEX =
  /(?:₹|INR|Rs\.?|Rupees)\s*([0-9]{1,3}(?:,[0-9]{2,3})*(?:\.[0-9]{1,2})?|[0-9]+(?:\.[0-9]{1,2})?)/i;

const MERCHANT_PATTERNS: RegExp[] = [
  /\b(?:paid\s+to|sent\s+to|trf\s+to|transfer\s+to|to|at|towards)\s+(?:UPI\/(?:P2M|P2A)\/[0-9]+\/|VPA\s*:\s*)?([A-Za-z0-9._@&'-]+(?:\s+[A-Za-z0-9._@&'-]+){0,4}?)(?=\s+(?:on|via|using|from|ref|upi|txn|avl|bal|ac|a\/c|for|dated|\.|$)|$)/i,
  /(?:Info\s*:\s*UPI\/(?:P2M|P2A)\/[0-9]+\/|UPI\/(?:P2M|P2A)\/[0-9]+\/|VPA\s*:\s*)([A-Za-z0-9._@&-]+(?:\s+[A-Za-z0-9._@&-]+){0,3}?)(?=\s+(?:on|via|using|from|ref|upi|txn|avl|bal|ac|a\/c|for|dated|\.|$)|$)/i,
];

export interface ParsedCharge {
  amount: number;
  rawMerchant: string;
  sourceApp: string;
  timestamp: number;
  deduplicationHash: string;
}

export interface ParseDiagnosticResult {
  accepted: boolean;
  reason: string;
  parsed: ParsedCharge | null;
}

/**
 * Deterministic FNV-1a / SHA-style hex hash of `amount + timestamp_minute + sourceApp`
 * that runs synchronously in both Node unit tests and browser runtime.
 */
export function computeDeduplicationHash(
  amount: number,
  timestampMillis: number,
  sourceApp: string
): string {
  const timestampMinute = Math.floor(timestampMillis / 60000);
  const normalizedAmount = amount.toFixed(2);
  const normalizedSource = sourceApp.trim().toLowerCase();
  const rawKey = `${normalizedAmount}|${timestampMinute}|${normalizedSource}`;

  // Deterministic 128-bit four-lane hash formatted as 32-char hex
  let h1 = 0xdeadbeef ^ rawKey.length;
  let h2 = 0x41c6ce57 ^ rawKey.length;
  let h3 = 0x811c9dc5 ^ rawKey.length;
  let h4 = 0x9e3779b9 ^ rawKey.length;

  for (let i = 0; i < rawKey.length; i++) {
    const ch = rawKey.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
    h3 = Math.imul(h3 ^ ch, 16777619);
    h4 = Math.imul(h4 ^ ch, 2246822519);
  }

  h1 =
    Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^
    Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 =
    Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^
    Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  h3 =
    Math.imul(h3 ^ (h3 >>> 16), 2246822507) ^
    Math.imul(h4 ^ (h4 >>> 13), 3266489909);
  h4 =
    Math.imul(h4 ^ (h4 >>> 16), 2246822507) ^
    Math.imul(h3 ^ (h3 >>> 13), 3266489909);

  const hex = (n: number) => (n >>> 0).toString(16).padStart(8, '0');
  return `${hex(h1)}${hex(h2)}${hex(h3)}${hex(h4)}`;
}

export function resolveSourceApp(
  packageName: string,
  combinedText: string
): string {
  const mapped = SUPPORTED_PACKAGES[packageName];
  if (mapped && mapped !== 'Bank SMS') {
    return mapped;
  }
  const upper = combinedText.toUpperCase();
  if (upper.includes('HDFC')) return 'HDFC Bank';
  if (upper.includes('SBI') || upper.includes('STATE BANK')) return 'SBI';
  if (upper.includes('ICICI')) return 'ICICI Bank';
  if (upper.includes('AXIS')) return 'Axis Bank';
  if (upper.includes('UNION BANK')) return 'Union Bank';
  if (upper.includes('GPAY') || upper.includes('GOOGLE PAY')) return 'Google Pay';
  if (upper.includes('PHONEPE')) return 'PhonePe';
  if (upper.includes('PAYTM')) return 'Paytm';
  if (upper.includes('BHIM')) return 'BHIM';
  return mapped || 'UPI / Bank Alert';
}

function extractMerchant(combinedText: string, title?: string | null): string {
  for (const regex of MERCHANT_PATTERNS) {
    const match = combinedText.match(regex);
    if (match && match[1]) {
      const candidate = match[1].trim().replace(/[.,;:-]+$/, '').trim();
      if (candidate.length >= 2 && candidate.toLowerCase() !== 'account') {
        return candidate;
      }
    }
  }
  const fallback =
    title && title.trim().length > 0
      ? title.trim()
      : combinedText.slice(0, 48).trim();
  return fallback;
}

export function parseNotificationWithDiagnostics(
  packageName: string,
  title: string | null | undefined,
  bodyText: string | null | undefined,
  timestampMillis: number
): ParseDiagnosticResult {
  const combinedText = [title?.trim(), bodyText?.trim()]
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!combinedText) {
    return {
      accepted: false,
      reason: 'Empty notification payload',
      parsed: null,
    };
  }

  const ignoreMatch = combinedText.match(IGNORE_ALERT_REGEX);
  if (ignoreMatch) {
    return {
      accepted: false,
      reason: `Ignored non-debit alert (matched exclusion keyword "${ignoreMatch[0]}")`,
      parsed: null,
    };
  }

  const debitMatch = combinedText.match(DEBIT_KEYWORD_REGEX);
  if (!debitMatch) {
    return {
      accepted: false,
      reason: 'Rejected: No debit action keyword (debited, paid, sent, spent)',
      parsed: null,
    };
  }

  const amountMatch = combinedText.match(AMOUNT_REGEX);
  if (!amountMatch || !amountMatch[1]) {
    return {
      accepted: false,
      reason: 'Rejected: No valid Indian Rupee amount (₹ / INR / Rs.) found',
      parsed: null,
    };
  }

  const rawAmountStr = amountMatch[1].replace(/,/g, '');
  const amount = Number.parseFloat(rawAmountStr);
  if (!Number.isFinite(amount) || amount <= 0) {
    return {
      accepted: false,
      reason: 'Rejected: Parsed amount is zero or invalid',
      parsed: null,
    };
  }

  const sourceApp = resolveSourceApp(packageName, combinedText);
  const rawMerchant = extractMerchant(combinedText, title);
  const deduplicationHash = computeDeduplicationHash(
    amount,
    timestampMillis,
    sourceApp
  );

  return {
    accepted: true,
    reason: `Captured debit of ₹${amount.toFixed(2)} via ${sourceApp} (keyword "${debitMatch[0]}")`,
    parsed: {
      amount,
      rawMerchant,
      sourceApp,
      timestamp: timestampMillis,
      deduplicationHash,
    },
  };
}

export function parseNotification(
  packageName: string,
  title: string | null | undefined,
  bodyText: string | null | undefined,
  timestampMillis: number
): ParsedCharge | null {
  return parseNotificationWithDiagnostics(
    packageName,
    title,
    bodyText,
    timestampMillis
  ).parsed;
}
