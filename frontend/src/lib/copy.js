// Hebrew UI copy and limits from docs/PRODUCT.md section 7. Store data is never here: it comes from GET /brands.

export const MAX_AMOUNT = 10000;
export const WAKE_AFTER_MS = 3000; // "waking up" line (PRODUCT.md 5.6)
export const REQUEST_TIMEOUT_MS = 90000; // M3 #20

export const COPY = {
  title: "שארית חכמה",
  subtitle: "יתרת הסיבוס הופכת לכרטיסי מתנה, עם הכי פחות בזבוז",
  storesLabel: "באיזו חנות?",
  amountLabel: "כמה נשאר בסיבוס?",
  amountPlaceholder: "לדוגמה 53.5",
  calc: "חשב",
  calcLoading: "מחשב...",
  reset: "איפוס",
  waking: "השרת מתעורר, זה עשוי לקחת עד דקה...",
  resultTitle: "התוצאה",
  emptyTitle: "כאן יופיעו הכרטיסים לקנייה",
  emptyHint: "בוחרים חנות, מזינים סכום ולוחצים על חשב",
  giftCard: "כרטיס מתנה",
  used: "נוצל",
  wasted: "בוזבז",
  noWaste: "בלי בזבוז",
  belowTitle: "הסכום קטן מהכרטיס הקטן ביותר",
  errStore: "יש לבחור חנות",
  errEmpty: "יש להזין סכום",
  errNaN: "יש להזין מספר, למשל 53 או 53.5",
  errNonPositive: "הסכום חייב להיות גדול מ-0",
  errTooLarge: "הסכום המקסימלי הוא ₪10,000",
  errServer: "משהו השתבש בחישוב. נסו שוב.",
  errStores: "לא הצלחנו לטעון את רשימת החנויות",
  retry: "נסו שוב",
};
