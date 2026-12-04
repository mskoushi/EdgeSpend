import { computeDeduplicationHash } from '../utils/chargeParser';
import { ExpenseEntity } from '../utils/mcpEngine';

export interface NotificationPreset {
  id: string;
  label: string;
  packageName: string;
  appName: string;
  title: string;
  bodyText: string;
  expectedOutcome: 'debit' | 'ignored';
}

export const NOTIFICATION_PRESETS: NotificationPreset[] = [
  {
    id: 'gpay_swiggy',
    label: 'Google Pay · Swiggy Instamart (₹485.00)',
    packageName: 'com.google.android.apps.nbu.paisa.user',
    appName: 'Google Pay',
    title: 'Google Pay',
    bodyText:
      'Paid ₹485.00 to UPI/P2M/432918/SWIGGY_INSTAMART_BLR on Google Pay. UPI Ref 609218412.',
    expectedOutcome: 'debit',
  },
  {
    id: 'phonepe_uber',
    label: 'PhonePe · Uber Trip (₹265.50)',
    packageName: 'com.phonepe.app',
    appName: 'PhonePe',
    title: 'Payment Successful',
    bodyText:
      'Sent ₹265.50 to UBER_INDIA_SYSTEMS@ybl via PhonePe. Ref: 918273645.',
    expectedOutcome: 'debit',
  },
  {
    id: 'hdfc_bescom',
    label: 'HDFC Bank SMS · BESCOM Electricity (₹1,840.00)',
    packageName: 'com.snapwork.hdfc',
    appName: 'HDFC Bank',
    title: 'AD-HDFCBK',
    bodyText:
      'Rs. 1,840.00 debited from a/c **4821 on 04-12-26 to VPA: BESCOM.BLR@axisbank. Info: UPI/P2M/781239/BESCOM ELECTRICITY.',
    expectedOutcome: 'debit',
  },
  {
    id: 'sbi_apollo',
    label: 'SBI YONO · Apollo Pharmacy (₹620.00)',
    packageName: 'com.sbi.lotusintouch',
    appName: 'SBI YONO',
    title: 'SBI UPI Alert',
    bodyText:
      'Dear Customer, INR 620.00 spent on SBI UPI towards APOLLO_PHARMACY_402 Ref 8827162.',
    expectedOutcome: 'debit',
  },
  {
    id: 'icici_otp_ignore',
    label: 'ICICI Bank · OTP Verification Alert (Ignored)',
    packageName: 'com.csam.icici.bank.imobile',
    appName: 'ICICI iMobile',
    title: 'ICICI Bank OTP',
    bodyText:
      '839201 is your One Time Password (OTP) for transaction of Rs. 3,499.00 at Amazon India. Do not share.',
    expectedOutcome: 'ignored',
  },
  {
    id: 'paytm_credit_ignore',
    label: 'Paytm · Incoming Refund / Credit (Ignored)',
    packageName: 'net.one97.paytm',
    appName: 'Paytm',
    title: 'Money Received',
    bodyText:
      'Credited ₹950.00 to your Union Bank a/c XX9102 from Refunds@paytm.',
    expectedOutcome: 'ignored',
  },
];

export const EDGE_GALLERY_HELPER_PROMPT =
  'Check my uncategorized charges using the EdgeSpend MCP tool, classify each merchant into the standard categories, save the updates back to EdgeSpend, and give me a clear summary of my spending so far this month.';

export const MCP_ENDPOINT_URL = 'http://127.0.0.1:8765/mcp';

export function buildInitialSeedExpenses(nowMillis: number = Date.now()): Omit<ExpenseEntity, 'id'>[] {
  const oneHour = 3600_000;
  const oneDay = 86_400_000;

  const t1 = nowMillis - Math.floor(oneHour * 0.4); // Today
  const t2 = nowMillis - Math.floor(oneHour * 1.6); // Today
  const t3 = nowMillis - Math.floor(oneHour * 3.1); // Today
  const t4 = nowMillis - Math.floor(oneDay * 1.2); // Yesterday / This Month
  const t5 = nowMillis - Math.floor(oneDay * 2.1); // 2 days ago / This Month
  const t6 = nowMillis - Math.floor(oneDay * 2.8); // 3 days ago / This Month

  return [
    {
      amount: 340.0,
      rawMerchant: 'UPI/P2M/849201/ZOMATO_ORDER_BLR@hdfcbank',
      cleanMerchantName: null,
      category: 'Uncategorized',
      sourceApp: 'Google Pay',
      timestamp: t1,
      isCategorized: false,
      deduplicationHash: computeDeduplicationHash(340.0, t1, 'Google Pay'),
    },
    {
      amount: 890.0,
      rawMerchant: 'VPA: BLINKIT.GROCERIES.992@axisbank',
      cleanMerchantName: null,
      category: 'Uncategorized',
      sourceApp: 'PhonePe',
      timestamp: t2,
      isCategorized: false,
      deduplicationHash: computeDeduplicationHash(890.0, t2, 'PhonePe'),
    },
    {
      amount: 195.0,
      rawMerchant: 'BHARATPE.NAMMA_YATRI_AUTO@yesbank',
      cleanMerchantName: null,
      category: 'Uncategorized',
      sourceApp: 'BHIM',
      timestamp: t3,
      isCategorized: false,
      deduplicationHash: computeDeduplicationHash(195.0, t3, 'BHIM'),
    },
    {
      amount: 1450.0,
      rawMerchant: 'UPI/P2M/312098/BIGBASKET_SUPERMARKET',
      cleanMerchantName: 'BigBasket',
      category: 'Groceries',
      sourceApp: 'HDFC Bank',
      timestamp: t4,
      isCategorized: true,
      deduplicationHash: computeDeduplicationHash(1450.0, t4, 'HDFC Bank'),
    },
    {
      amount: 1199.0,
      rawMerchant: 'AIRTEL_FIBER_BROADBAND@icici',
      cleanMerchantName: 'Airtel Fiber & Mobile',
      category: 'Bills & Utilities',
      sourceApp: 'ICICI iMobile',
      timestamp: t5,
      isCategorized: true,
      deduplicationHash: computeDeduplicationHash(1199.0, t5, 'ICICI iMobile'),
    },
    {
      amount: 460.0,
      rawMerchant: 'THIRD_WAVE_COFFEE_ROASTERS_IND',
      cleanMerchantName: 'Third Wave Coffee',
      category: 'Food & Dining',
      sourceApp: 'Paytm',
      timestamp: t6,
      isCategorized: true,
      deduplicationHash: computeDeduplicationHash(460.0, t6, 'Paytm'),
    },
  ];
}
