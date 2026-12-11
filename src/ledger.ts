export type EntryKind = "expense" | "income";
export type Entry = {
  id: string;
  kind: EntryKind;
  cents: number;
  category: string;
  date: string;
  note: string;
  createdAt?: string;
};
export type Ledger = {
  mode: "demo" | "personal";
  personal: Entry[];
  demo: Entry[];
};
export type Query = {
  from: string;
  to: string;
  kind: string;
  category: string;
  text: string;
};
export const ledgerKey = "study-mobile:ledger:v1";
export const categories = {
  expense: ["餐饮", "交通", "购物", "学习", "生活", "娱乐", "其他支出"],
  income: ["生活费", "兼职", "退款", "其他收入"],
};
export const colors = [
  "#0d9488",
  "#2dd4bf",
  "#99e5d7",
  "#b3d0cb",
  "#d5e1df",
  "#aebdc4",
  "#e2e8f0",
];

export function localDate(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export function monthRange(month: string) {
  const [year, number] = month.split("-").map(Number);
  return { from: `${month}-01`, to: localDate(new Date(year, number, 0, 12)) };
}
export function parseMoney(value: string) {
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(value.trim())) return null;
  const [whole, fraction = ""] = value.trim().split(".");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return cents > 0 ? cents : null;
}
export function money(cents: number) {
  return (cents / 100).toLocaleString("zh-CN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
export function filterEntries(entries: Entry[], query: Query) {
  const text = query.text.trim().toLocaleLowerCase();
  return entries
    .filter(
      (entry) =>
        entry.date >= query.from &&
        entry.date <= query.to &&
        (query.kind === "all" || entry.kind === query.kind) &&
        (!query.category || entry.category === query.category) &&
        (!text ||
          `${entry.note} ${entry.category}`.toLocaleLowerCase().includes(text)),
    )
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) ||
        (b.createdAt || "").localeCompare(a.createdAt || "") ||
        b.id.localeCompare(a.id),
    );
}
export function total(entries: Entry[], kind: EntryKind) {
  return entries
    .filter((entry) => entry.kind === kind)
    .reduce((sum, entry) => sum + entry.cents, 0);
}
export function splitCategories(entries: Entry[], kind: EntryKind) {
  return categories[kind]
    .map((category) => ({
      category,
      cents: entries
        .filter((entry) => entry.kind === kind && entry.category === category)
        .reduce((sum, entry) => sum + entry.cents, 0),
    }))
    .filter((item) => item.cents > 0)
    .sort((a, b) => b.cents - a.cents);
}
export function demoLedger(): Ledger {
  const today = new Date();
  const month = localDate(today).slice(0, 7);
  const day = today.getDate();
  const demo: Entry[] = [];
  for (let index = 1; index <= day; index++) {
    const date = `${month}-${String(index).padStart(2, "0")}`;
    demo.push({
      id: `demo-food-${index}`,
      kind: "expense",
      cents: [2450, 3200, 1850, 4600, 2800][index % 5],
      category: "餐饮",
      date,
      note: index === day ? "午餐 · 校园食堂" : "日常餐饮",
    });
    if (index % 2 === 0)
      demo.push({
        id: `demo-trip-${index}`,
        kind: "expense",
        cents: 600,
        category: "交通",
        date,
        note: "地铁出行",
      });
  }
  demo.push({
    id: "demo-book",
    kind: "expense",
    cents: 12800,
    category: "学习",
    date: `${month}-01`,
    note: "王道考研资料",
  });
  demo.push({
    id: "demo-shop",
    kind: "expense",
    cents: 16900,
    category: "购物",
    date: `${month}-${String(Math.min(day, 4)).padStart(2, "0")}`,
    note: "生活用品",
  });
  demo.push({
    id: "demo-income",
    kind: "income",
    cents: 200000,
    category: "生活费",
    date: `${month}-01`,
    note: "本月生活费",
  });
  return { mode: "demo", personal: [], demo };
}

export function isValidLedger(data: unknown): data is Ledger {
  if (!data || typeof data !== "object") return false;
  const candidate = data as Partial<Ledger>;
  const validEntry = (entry: Entry) =>
    entry &&
    typeof entry.id === "string" &&
    (entry.kind === "expense" || entry.kind === "income") &&
    Number.isSafeInteger(entry.cents) &&
    entry.cents > 0 &&
    categories[entry.kind].includes(entry.category) &&
    /^\d{4}-\d{2}-\d{2}$/.test(entry.date) &&
    typeof entry.note === "string";
  return (
    (candidate.mode === "demo" || candidate.mode === "personal") &&
    Array.isArray(candidate.personal) &&
    Array.isArray(candidate.demo) &&
    candidate.personal.every(validEntry) &&
    candidate.demo.every(validEntry)
  );
}

export function csv(entries: Entry[]) {
  const cell = (value: string) => {
    const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
    return `"${safe.replaceAll('"', '""')}"`;
  };
  const rows = [
    ["日期", "类型", "分类", "金额（元）", "备注"],
    ...entries.map((entry) => [
      entry.date,
      entry.kind === "expense" ? "支出" : "收入",
      entry.category,
      (entry.cents / 100).toFixed(2),
      entry.note,
    ]),
  ];
  return "\uFEFF" + rows.map((row) => row.map(cell).join(",")).join("\r\n");
}
