// Business details shown on the legal pages, contact page, footer and receipts.
// ⚠️ Fill these in before going live — QPay and customers need real, reachable contact details.
// They can be set through environment variables (NEXT_PUBLIC_…) or edited here directly.

const env = (v: string | undefined, fallback: string) => (v && v.trim()) || fallback;

export const BUSINESS = {
  /** Brand / site name. */
  brand: "UColor",
  /** Legal name of the merchant on the QPay contract (person or company). */
  legalName: env(process.env.NEXT_PUBLIC_BUSINESS_LEGAL_NAME, "[Гэрээ байгуулсан хувь хүн / байгууллагын нэр]"),
  /** Registration number (регистрийн дугаар). */
  registerNo: env(process.env.NEXT_PUBLIC_BUSINESS_REGISTER_NO, "[Регистрийн дугаар]"),
  /** Official address. */
  address: env(process.env.NEXT_PUBLIC_BUSINESS_ADDRESS, "[Хаяг]"),
  /** Support email for questions, complaints and refunds. */
  email: env(process.env.NEXT_PUBLIC_SUPPORT_EMAIL, "[support@your-domain]"),
  /** Support phone. Intentionally not shown anywhere (owner's choice): contact is by email and the form. */
  phone: "",
  /** Optional Facebook page URL. */
  facebook: process.env.NEXT_PUBLIC_SUPPORT_FACEBOOK?.trim() || "",
  /** Service category as registered with QPay. */
  activity: "Зөвлөгөө өгөх үйлчилгээ (хувийн өнгөний зөвлөгөө)",
  /** How fast we answer, in working days. */
  replyDays: 1,
  /** Date the legal texts were last updated. */
  legalUpdated: "2026-12-12",
};

/** Price of the PDF color book in MNT. Unset → the book stays free and QPay is off. */
export const BOOK_PRICE = Number(process.env.NEXT_PUBLIC_BOOK_PRICE_MNT ?? 0) || 0;
export const paymentsEnabled = () => BOOK_PRICE > 0;
/** Optional regular price, shown crossed out next to BOOK_PRICE while the book is on sale. */
export const BOOK_LIST_PRICE = Number(process.env.NEXT_PUBLIC_BOOK_LIST_PRICE_MNT ?? 0) || 0;
export const onSale = () => BOOK_PRICE > 0 && BOOK_LIST_PRICE > BOOK_PRICE;
export const salePercent = () => (onSale() ? Math.round((1 - BOOK_PRICE / BOOK_LIST_PRICE) * 100) : 0);

export const mnt = (n: number) => `${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}₮`;

/** Refund rules, shared by the refund page, terms and the checkout dialog. */
export const REFUND = {
  /** Days after payment the customer can ask for a refund. */
  requestDays: 14,
  /** Working days we have to fix a delivery problem before refunding. */
  fixDays: 3,
  /** Working days to decide on a request. */
  decideDays: 3,
  /** Working days to return the money once approved. */
  payoutDays: 7,
};
