export const GENDERS = ["male", "female", "other"] as const;
export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;

export const MAX_LIST_ITEMS = 20;
export const MAX_LIST_ITEM_LENGTH = 60;

// Indian mobile or landline-ish: optional +, 10 to 13 digits. Tighten if you only accept +91 mobiles.
export const PHONE_RE = /^\+?\d{10,13}$/;
export const PINCODE_RE = /^\d{6}$/;