export const INVOICE_STATUSES = ["unpaid", "paid", "void"] as const;
export const PAYMENT_METHODS = ["cash", "card", "upi"] as const;

// 1 crore rupees in paise. A sanity ceiling, so a typo can't create a 10-digit invoice.
export const MAX_PAISE = 1_000_000_000;

export const IDEMPOTENCY_KEY_RE = /^[\w-]{8,64}$/;