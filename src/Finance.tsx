import { useEffect, useRef, useState, type FormEvent } from "react";
import { DateRangePicker, FloatingDatePicker, MonthPicker as GlassMonthPicker } from "./DatePickers";
import GlassToast from "./GlassToast";
import NeatIcon, { type NeatIconName } from "./NeatIcon";
import GlassNav from "./GlassNav";
import { GlassMenu, useLongPress } from "./LongPress";
import { GlassSelect } from "./GlassControls";
import { withViewTransition } from "./viewTransition";
import {
  categories,
  colors,
  csv,
  demoLedger,
  filterEntries,
  ledgerKey,
  localDate,
  money,
  monthRange,
  parseMoney,
  splitCategories,
  total,
  type Entry,
  type EntryKind,
  type Ledger,
  type Query,
} from "./ledger";
import "./finance.css";

type View = "home" | "stats" | "records" | "export" | "edit";
const viewTitles: Record<View, string> = {
  home: "日常账本",
  stats: "收支统计",
  records: "账单明细",
  export: "导出账单",
  edit: "记一笔",
};
const categoryIcons: Record<string, NeatIconName> = {
  餐饮: "utensils",
  交通: "train",
  购物: "bag",
  学习: "book-open",
  生活: "home",
  娱乐: "headphones",
  其他支出: "receipt",
  生活费: "wallet",
  兼职: "briefcase",
  退款: "undo",
  其他收入: "arrow-down",
};
function currentView(): View {
  const value = location.hash.split("/")[1];
  return value === "stats" ||
    value === "records" ||
    value === "export" ||
    value === "edit"
    ? value
    : "home";
}
function readLedger(): { ledger: Ledger; error: string } {
  try {
    const raw = localStorage.getItem(ledgerKey);
    if (!raw) return { ledger: demoLedger(), error: "" };
    const data = JSON.parse(raw);
    const validEntry = (entry: Entry) =>
      entry &&
      typeof entry.id === "string" &&
      (entry.kind === "expense" || entry.kind === "income") &&
      Number.isSafeInteger(entry.cents) &&
      entry.cents > 0 &&
      categories[entry.kind].includes(entry.category) &&
      /^\d{4}-\d{2}-\d{2}$/.test(entry.date) &&
      typeof entry.note === "string";
    if (
      !data ||
      !["demo", "personal"].includes(data.mode) ||
      !Array.isArray(data.personal) ||
      !Array.isArray(data.demo) ||
      !data.personal.every(validEntry) ||
      !data.demo.every(validEntry)
    )
      throw Error("账本格式无法识别");
    return { ledger: data, error: "" };
  } catch {
    return {
      ledger: demoLedger(),
      error: "账本读取失败。原始数据仍保存在浏览器中，请先检查本地存储。",
    };
  }
}

export default function Finance({ onBack }: { onBack: () => void }) {
  const [initial] = useState(readLedger);
  const [ledger, setLedger] = useState(initial.ledger);
  const [view, setView] = useState<View>(currentView);
  const [month, setMonth] = useState(localDate().slice(0, 7));
  const [query, setQuery] = useState<Query>({
    ...monthRange(month),
    kind: "all",
    category: "",
    text: "",
  });
  const [editing, setEditing] = useState<Entry | null>(null);
  const [newKind, setNewKind] = useState<EntryKind>("expense");
  const [returnView, setReturnView] = useState<View>("home");
  const [notice, setNotice] = useState("");
  const [noticeTone, setNoticeTone] = useState<"success" | "error">("success");
  const [editorError, setEditorError] = useState("");
  const [deletePending, setDeletePending] = useState(false);
  const deleteDialog = useRef<HTMLDialogElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const entries = ledger[ledger.mode];
  const monthEntries = filterEntries(entries, {
    ...monthRange(month),
    kind: "all",
    category: "",
    text: "",
  });
  const queriedEntries = filterEntries(entries, query);
  useEffect(() => {
    const update = () => {
      // 离开记账时由主路由统一播放页面过渡，避免同一哈希触发两次。
      if (!location.hash.startsWith("#finance")) return;
      withViewTransition(() => setView(currentView()));
      setDeletePending(false);
    };
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  useEffect(() => {
    document.title = `${viewTitles[view]} · 学习台`;
  }, [view]);
  useEffect(() => {
    if (deletePending) deleteDialog.current?.showModal();
    else deleteDialog.current?.close();
  }, [deletePending]);
  function navigate(next: View) {
    location.hash = next === "home" ? "finance" : `finance/${next}`;
    setDeletePending(false);
  }
  function showNotice(message: string, tone: "success" | "error" = "success") {
    setNoticeTone(tone);
    setNotice(message);
  }
  function commit(next: Ledger) {
    try {
      localStorage.setItem(ledgerKey, JSON.stringify(next));
    } catch {
      showNotice("保存失败，请检查浏览器存储空间后重试。", "error");
      return false;
    }
    setLedger(next);
    return true;
  }
  function openEditor(kind: EntryKind, entry: Entry | null = null) {
    setEditing(entry);
    setNewKind(kind);
    setReturnView(view);
    navigate("edit");
  }
  function save(entry: Entry) {
    const next = entries.some((item) => item.id === entry.id)
      ? entries.map((item) => (item.id === entry.id ? entry : item))
      : [...entries, entry];
    if (commit({ ...ledger, [ledger.mode]: next })) {
      navigate(returnView);
      showNotice("已保存到本机");
    }
  }
  function removeEntry() {
    if (!editing) return;
    if (
      commit({
        ...ledger,
        [ledger.mode]: entries.filter((item) => item.id !== editing.id),
      })
    ) {
      navigate(returnView);
      showNotice("已删除这笔记录");
    }
  }
  function exportCsv() {
    if (!queriedEntries.length) return;
    const url = URL.createObjectURL(
      new Blob([csv(queriedEntries)], { type: "text/csv;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `学习台-${ledger.mode === "demo" ? "示例账本" : "个人账本"}-${query.from}-${query.to}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showNotice(`已导出 ${queriedEntries.length} 笔记录`);
  }
  if (initial.error)
    return (
      <div className="finance-error" role="alert">
        <p>{initial.error}</p>
        <button onClick={onBack}>返回学习台</button>
      </div>
    );

  return (
    <div className="finance-shell" ref={shellRef}>
      <div className={`finance-scroll ${view === "edit" ? "is-editor" : ""}`} key={view}>
        <header className="finance-header">
          <button aria-label="返回学习台" onClick={onBack}>
            <NeatIcon name="arrow-left" size={18} />
          </button>
          <h1>{view === "edit" && editing ? "编辑账单" : viewTitles[view]}</h1>
          {view === "export" ? <span className="finance-header-spacer"/> : <button aria-label="导出账单" onClick={() => navigate("export")}>
            <NeatIcon name="download" size={18} />
          </button>}
        </header>
        <div className="ledger-mode">
          <span>
            <i />
            {ledger.mode === "demo" ? "示例账本" : "我的账本"}{" "}
            <small>· 本机保存</small>
          </span>
          <button
            onClick={() => {
              if (
                commit({
                  ...ledger,
                  mode: ledger.mode === "demo" ? "personal" : "demo",
                })
              )
                navigate("home");
            }}
          >
            {ledger.mode === "demo" ? "使用我的账本" : "查看示例"}
          </button>
        </div>

        {view === "home" && (
          <>
            <section className="finance-overview">
              <GlassMonthPicker month={month} onChange={setMonth} />
              <p>本月支出</p>
              <Amount cents={total(monthEntries, "expense")} large />
              <div className="finance-inline-summary">
                <span>
                  收入 <b>¥ {money(total(monthEntries, "income"))}</b>
                </span>
                <span>
                  结余{" "}
                  <b>
                    ¥{" "}
                    {money(
                      total(monthEntries, "income") -
                        total(monthEntries, "expense"),
                    )}
                  </b>
                </span>
              </div>
            </section>
            <div className="ledger-stack">
              <button
                className="ledger-main-card"
                onClick={() => {
                  setQuery({
                    ...monthRange(month),
                    kind: "all",
                    category: "",
                    text: "",
                  });
                  navigate("records");
                }}
              >
                <span className="ledger-card-surface" aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                <span className="ledger-card-heading">
                  <NeatIcon name="wallet" size={19} /> 日常收支
                </span>
                <strong>
                  {monthEntries.length}
                  <small> 笔生活记录</small>
                </strong>
                <span className="ledger-card-bottom">
                  {month.replace("-", " / ")}
                  <NeatIcon name="arrow-up-right" size={19} />
                </span>
              </button>
            </div>
            <section className="finance-drawer">
              <div className="drawer-handle" />
              <div className="finance-shortcuts">
                <button onClick={() => openEditor("expense")}>
                  <span>
                    <NeatIcon name="receipt" size={24} />
                  </span>
                  记支出
                </button>
                <button onClick={() => openEditor("income")}>
                  <span>
                    <NeatIcon name="wallet" size={24} />
                  </span>
                  记收入
                </button>
                <button onClick={() => navigate("stats")}>
                  <span>
                    <NeatIcon name="chart-bar" size={23} />
                  </span>
                  看统计
                </button>
                <button
                  onClick={() => {
                    setQuery({
                      ...monthRange(month),
                      kind: "all",
                      category: "",
                      text: "",
                    });
                    navigate("records");
                  }}
                >
                  <span>
                    <NeatIcon name="search" size={23} />
                  </span>
                  查账单
                </button>
              </div>
              <div className="finance-section-heading">
                <h2>支出构成</h2>
                <button onClick={() => navigate("stats")}>
                  查看统计 <NeatIcon name="chevron-right" size={13} />
                </button>
              </div>
              <CategoryBar entries={monthEntries} kind="expense" compact />
              <div className="finance-section-heading recent-heading">
                <h2>最近账单</h2>
                <button
                  onClick={() => {
                    setQuery({
                      ...monthRange(month),
                      kind: "all",
                      category: "",
                      text: "",
                    });
                    navigate("records");
                  }}
                >
                  全部 <NeatIcon name="chevron-right" size={13} />
                </button>
              </div>
              <EntryList
                entries={monthEntries.slice(0, 4)}
                onEdit={(entry) => openEditor(entry.kind, entry)}
              />
            </section>
          </>
        )}

        {view === "stats" && (
          <Statistics
            entries={entries}
            month={month}
            setMonth={setMonth}
            onCategory={(kind, category, from, to) => {
              setQuery({ kind, category, from, to, text: "" });
              navigate("records");
            }}
          />
        )}

        {view === "records" && (
          <section className="finance-page-content">
            <div className="finance-search-box">
              <NeatIcon name="search" size={17} />
              <input
                placeholder="搜索分类或备注"
                aria-label="搜索账单"
                value={query.text}
                onChange={(event) =>
                  setQuery({ ...query, text: event.target.value })
                }
              />
              {query.text && (
                <button
                  aria-label="清空搜索"
                  onClick={() => setQuery({ ...query, text: "" })}
                >
                  <NeatIcon name="close" size={15} />
                </button>
              )}
            </div>
            <QueryFields query={query} setQuery={setQuery} resetRange={monthRange(month)} />
            <div className="record-summary">
              <span>共 {queriedEntries.length} 笔</span>
              <span>
                支出 ¥{money(total(queriedEntries, "expense"))} · 收入 ¥
                {money(total(queriedEntries, "income"))}
              </span>
            </div>
            <EntryList
              entries={queriedEntries}
              onEdit={(entry) => openEditor(entry.kind, entry)}
              grouped
            />
          </section>
        )}

        {view === "edit" && (
          <EntryEditor
            key={editing?.id || newKind}
            entry={editing}
            kind={newKind}
            onSave={save}
            onDelete={() => setDeletePending(true)}
            error={editorError}
            onError={setEditorError}
            portalRoot={shellRef.current}
          />
        )}

        {view === "export" && (
          <section className="finance-page-content">
            <div className="export-intro">
              <h2>把账单带走</h2>
              <p>按时间、类型和分类筛选，导出为 Excel 可打开的 CSV 文件。</p>
            </div>
            <QueryFields query={query} setQuery={setQuery} resetRange={monthRange(month)} />
            <label className="export-search">
              备注关键词
              <input
                placeholder="全部备注"
                value={query.text}
                onChange={(event) =>
                  setQuery({ ...query, text: event.target.value })
                }
              />
            </label>
            <div className="export-summary">
              <span>
                待导出记录
                <strong>
                  {queriedEntries.length}
                  <small> 笔</small>
                </strong>
              </span>
              <span>
                收入<strong>¥ {money(total(queriedEntries, "income"))}</strong>
              </span>
              <span>
                支出<strong>¥ {money(total(queriedEntries, "expense"))}</strong>
              </span>
            </div>
            <button
              className="finance-primary"
              disabled={!queriedEntries.length}
              onClick={exportCsv}
            >
              <NeatIcon name="download" size={17} />
              下载 CSV
            </button>
            <p className="finance-footnote">
              {ledger.mode === "demo"
                ? "当前导出示例账本，文件名会标明“示例”。"
                : "导出包含日期、收支类型、分类、金额和备注。"}
            </p>
          </section>
        )}
      </div>
      {view !== "edit" && (
        <footer className="bottom-bar finance-bottom-bar">
          <GlassNav className="finance-nav" aria-label="记账导航">
            {(
              [
                ["home", "home", "总览"],
                ["stats", "chart-bar", "统计"],
                ["records", "receipt", "账单"],
                ["export", "download", "导出"],
              ] as const
            ).map(([target, icon, label]) => (
              <button
                key={target}
                aria-current={view === target ? "page" : undefined}
                className={view === target ? "active" : ""}
                onClick={() => navigate(target)}
              >
                <NeatIcon
                  name={icon}
                  size={17}
                  variant={view === target ? "solid" : "line"}
                />
                <span>{label}</span>
              </button>
            ))}
          </GlassNav>
          <button
            className="add-button finance-add-button"
            aria-label="记一笔"
            onClick={() => openEditor("expense")}
          >
            <NeatIcon name="plus" size={22} />
          </button>
        </footer>
      )}
      {notice && (
        <GlassToast message={notice} tone={noticeTone} onDismiss={() => setNotice("")} />
      )}
      <dialog
        ref={deleteDialog}
        className="finance-confirm"
        aria-labelledby="delete-title"
        onCancel={() => setDeletePending(false)}
        onClose={() => setDeletePending(false)}
      >
        <h2 id="delete-title">删除这笔账单？</h2>
        <p>删除后，本页统计会一起更新。</p>
        <div>
          <button autoFocus onClick={() => setDeletePending(false)}>
            取消
          </button>
          <button className="danger" onClick={removeEntry}>
            确认删除
          </button>
        </div>
      </dialog>
    </div>
  );
}

function Amount({ cents, large = false }: { cents: number; large?: boolean }) {
  const [whole, decimals] = money(cents).split(".");
  return (
    <div className={`finance-amount ${large ? "large" : ""}`}>
      <span className="currency">¥</span>
      {whole}
      <span className="decimals">.{decimals}</span>
    </div>
  );
}
function EntryList({
  entries,
  onEdit,
  grouped = false,
}: {
  entries: Entry[];
  onEdit: (entry: Entry) => void;
  grouped?: boolean;
}) {
  if (!entries.length)
    return (
      <div className="finance-empty">
        <NeatIcon name="wallet" size={26} />
        <p>这里还没有账单</p>
        <span>记下一笔，收支就有了踪迹。</span>
      </div>
    );
  return (
    <div className="finance-entry-list">
      {entries.map((entry, index) => <EntryRow key={entry.id} entry={entry} grouped={grouped && entry.date !== entries[index - 1]?.date} onEdit={() => onEdit(entry)}/>) }
    </div>
  );
}

function EntryRow({ entry, grouped, onEdit }: { entry: Entry; grouped: boolean; onEdit: () => void }) {
  const [details, setDetails] = useState(false);
  const longPress = useLongPress(() => setDetails(true));
  return <>
    <div>
      {grouped && <h3 className="entry-date-heading">{entry.date}</h3>}
      <button className="finance-entry" aria-label={`查看账单 ${entry.note || entry.category} ${money(entry.cents)}元`} {...longPress} onClick={onEdit}>
        <span className={`entry-symbol ${entry.kind}`}><NeatIcon name={categoryIcons[entry.category]} size={21}/></span>
        <span className="entry-description"><strong>{entry.note || entry.category}</strong><small>{entry.category} · {entry.date.slice(5).replace("-", "/")}</small></span>
        <b className={entry.kind}>{entry.kind === "income" ? "+" : "−"}{money(entry.cents)}</b>
        <NeatIcon name="chevron-right" className="entry-chevron" size={12}/>
      </button>
    </div>
    {details && <GlassMenu title={entry.note || entry.category} description={`${entry.kind === "income" ? "收入" : "支出"} · ${entry.category}`} onClose={() => setDetails(false)} actions={[{ label: "编辑这笔记录", onSelect: onEdit }]}>
      <dl className="glass-menu-details"><dt>金额</dt><dd>{entry.kind === "income" ? "+" : "−"} ¥ {money(entry.cents)}</dd><dt>日期</dt><dd>{entry.date}</dd><dt>分类</dt><dd>{entry.category}</dd><dt>备注</dt><dd>{entry.note || "未填写"}</dd></dl>
    </GlassMenu>}
  </>;
}
function QueryFields({
  query,
  setQuery,
  resetRange,
}: {
  query: Query;
  setQuery: (query: Query) => void;
  resetRange: { from: string; to: string };
}) {
  const available =
    query.kind === "expense"
      ? categories.expense
      : query.kind === "income"
        ? categories.income
        : [...categories.expense, ...categories.income];
  return (
    <div className="finance-query">
      <DateRangePicker
        from={query.from}
        to={query.to}
        resetRange={resetRange}
        onChange={(range) => setQuery({ ...query, ...range })}
      />
      <div>
        <label>
          收支类型
          <GlassSelect
            className="finance-filter-select"
            label="收支类型"
            value={query.kind}
            options={[{ value: "all", label: "全部收支" }, { value: "expense", label: "支出" }, { value: "income", label: "收入" }]}
            onChange={(kind) =>
              setQuery({ ...query, kind, category: "" })
            }
          />
        </label>
        <label>
          分类
          <GlassSelect
            className="finance-filter-select"
            label="分类"
            value={query.category}
            options={[{ value: "", label: "全部分类" }, ...available.map(category => ({ value: category, label: category }))]}
            onChange={(category) =>
              setQuery({ ...query, category })
            }
          />
        </label>
      </div>
    </div>
  );
}

function EntryEditor({
  entry,
  kind,
  onSave,
  onDelete,
  error,
  onError,
  portalRoot,
}: {
  entry: Entry | null;
  kind: EntryKind;
  onSave: (entry: Entry) => void;
  onDelete: () => void;
  error: string;
  onError: (message: string) => void;
  portalRoot: HTMLElement | null;
}) {
  const [type, setType] = useState(entry?.kind || kind);
  const [amount, setAmount] = useState(
    entry ? (entry.cents / 100).toFixed(2) : "",
  );
  const [category, setCategory] = useState(
    entry?.category || categories[kind][0],
  );
  const [date, setDate] = useState(entry?.date || localDate());
  const [note, setNote] = useState(entry?.note || "");
  const [saving, setSaving] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
  }, []);
  function submit(event: FormEvent) {
    event.preventDefault();
    const cents = parseMoney(amount);
    if (cents === null) {
      onError("请输入大于 0 的金额，最多两位小数");
      return;
    }
    if (!date || localDate(new Date(`${date}T12:00:00`)) !== date) {
      onError("请选择有效日期");
      return;
    }
    const saved: Entry = {
      id:
        entry?.id ||
        globalThis.crypto?.randomUUID?.() ||
        `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      kind: type,
      category,
      date,
      note: note.trim(),
      cents,
      createdAt: entry?.createdAt || new Date().toISOString(),
    };
    setSaving(true);
    // 先让按钮内的光带完整扫过，再切回账本页。
    saveTimer.current = setTimeout(() => {
      saveTimer.current = null;
      onSave(saved);
    }, 520);
  }
  return (
    <form className="finance-editor finance-page-content" onSubmit={submit}>
      <div className="finance-segments">
        {(["expense", "income"] as const).map((value) => (
          <button
            key={value}
            type="button"
            className={type === value ? "active" : ""}
            onClick={() => {
              setType(value);
              setCategory(categories[value][0]);
            }}
          >
            {value === "expense" ? "支出" : "收入"}
          </button>
        ))}
      </div>
      <label className="amount-input-label">
        {type === "expense" ? "支出金额" : "收入金额"}
        <div>
          <span>¥</span>
          <input
            autoFocus
            inputMode="decimal"
            aria-label="金额"
            autoComplete="off"
            placeholder="0.00"
            value={amount}
            onChange={(event) => {
              setAmount(event.target.value);
              onError("");
            }}
          />
        </div>
      </label>
      <fieldset className="finance-category-picker">
        <legend>选择分类</legend>
        {categories[type].map((item) => (
          <label key={item} className={category === item ? "selected" : ""}>
            <input
              type="radio"
              name="category"
              value={item}
              checked={category === item}
              onChange={() => setCategory(item)}
            />
            <NeatIcon name={categoryIcons[item]} size={22} />
            <span>{item}</span>
          </label>
        ))}
      </fieldset>
      <div className="finance-field">
        日期
        <FloatingDatePicker
          value={date}
          portalRoot={portalRoot}
          onChange={setDate}
        />
      </div>
      <label className="finance-field">
        备注 <small>选填</small>
        <textarea
          maxLength={500}
          rows={3}
          placeholder="这笔钱用在了哪里？"
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </label>
      {error && <GlassToast className="editor-toast" message={error} tone="error" onDismiss={() => onError("")} />}
      <button className={`finance-primary sweep-button ${saving ? "is-sweeping" : ""}`} type="submit" disabled={saving}>
        <span className="sweep-button-light" aria-hidden="true" />
        <NeatIcon name="check" size={18} />
        <span>{entry ? "保存修改" : "保存这笔记录"}</span>
      </button>
      {entry && (
        <button type="button" className="finance-delete" onClick={onDelete}>
          <NeatIcon name="trash" size={15} />
          删除账单
        </button>
      )}
    </form>
  );
}

function CategoryBar({
  entries,
  kind,
  compact = false,
  onSelect,
}: {
  entries: Entry[];
  kind: EntryKind;
  compact?: boolean;
  onSelect?: (category: string) => void;
}) {
  const breakdown = splitCategories(entries, kind);
  const sum = total(entries, kind);
  if (!sum)
    return (
      <p className="finance-no-breakdown">
        记录{kind === "expense" ? "支出" : "收入"}后，即可查看分类占比。
      </p>
    );
  return (
    <>
      <div className="category-proportions" aria-label="分类占比">
        {breakdown.map((item, index) => (
          <span
            key={item.category}
            className={index >= 3 ? "striped" : ""}
            style={{ flex: item.cents, backgroundColor: colors[index] }}
            title={`${item.category} ${Math.round((item.cents / sum) * 100)}%`}
          />
        ))}
      </div>
      {compact ? (
        <div className="category-legend">
          {breakdown.slice(0, 3).map((item, index) => (
            <span key={item.category}>
              <i style={{ background: colors[index] }} />
              {item.category}
              <b>{Math.round((item.cents / sum) * 100)}%</b>
            </span>
          ))}
        </div>
      ) : (
        <div className="category-details">
          {breakdown.map((item, index) => (
            <button
              key={item.category}
              disabled={!onSelect}
              onClick={() => onSelect?.(item.category)}
            >
              <i style={{ background: colors[index] }} />
              <span>
                {item.category}
                <small>{((item.cents / sum) * 100).toFixed(1)}%</small>
              </span>
              <b>¥ {money(item.cents)}</b>
              <NeatIcon name="chevron-right" size={13} />
            </button>
          ))}
        </div>
      )}
    </>
  );
}

function Statistics({
  entries,
  month,
  setMonth,
  onCategory,
}: {
  entries: Entry[];
  month: string;
  setMonth: (month: string) => void;
  onCategory: (
    kind: EntryKind,
    category: string,
    from: string,
    to: string,
  ) => void;
}) {
  const [period, setPeriod] = useState("month");
  const [kind, setKind] = useState<EntryKind>("expense");
  const [point, setPoint] = useState<number | null>(null);
  const range = monthRange(month);
  let from = range.from;
  let to = range.to;
  if (period === "day") {
    from = month === localDate().slice(0, 7) ? localDate() : to;
    to = from;
  }
  if (period === "week") {
    const end = new Date(
      `${month === localDate().slice(0, 7) ? localDate() : to}T12:00:00`,
    );
    to = localDate(end);
    end.setDate(end.getDate() - 6);
    from = localDate(end);
  }
  if (period === "year") {
    from = `${month.slice(0, 4)}-01-01`;
    to = `${month.slice(0, 4)}-12-31`;
  }
  if (period === "half") {
    const start = new Date(`${month}-01T12:00:00`);
    start.setMonth(start.getMonth() - 5);
    from = localDate(start);
  }
  const monthlyBuckets = period === "year" || period === "half";
  const selected = filterEntries(entries, {
    from,
    to,
    kind: "all",
    category: "",
    text: "",
  });
  const count =
    period === "year"
      ? 12
      : period === "half"
        ? 6
        : Math.round(
            (new Date(`${to}T12:00:00`).getTime() -
              new Date(`${from}T12:00:00`).getTime()) /
              86400000,
          ) + 1;
  const values = Array.from({ length: count }, (_, index) => {
    const date = new Date(`${from}T12:00:00`);
    if (monthlyBuckets) date.setMonth(date.getMonth() + index);
    else date.setDate(date.getDate() + index);
    const key = localDate(date);
    return {
      label: monthlyBuckets
        ? `${date.getMonth() + 1}月`
        : `${date.getMonth() + 1}/${date.getDate()}`,
      cents: total(
        selected.filter((entry) =>
          monthlyBuckets
            ? entry.date.slice(0, 7) === key.slice(0, 7)
            : entry.date === key,
        ),
        kind,
      ),
    };
  });
  const peak = Math.max(...values.map((value) => value.cents), 100);
  const points = values.map((value, index) => ({
    x: values.length === 1 ? 150 : 12 + (index / (values.length - 1)) * 276,
    y: 133 - (value.cents / peak) * 100,
  }));
  const line =
    values.length === 1
      ? `M12,${points[0].y} L288,${points[0].y}`
      : points
          .map((value, index) => {
            if (!index) return `M${value.x},${value.y}`;
            const previous = points[index - 1];
            const middle = (previous.x + value.x) / 2;
            return `C${middle},${previous.y} ${middle},${value.y} ${value.x},${value.y}`;
          })
          .join(" ");
  const active =
    point === null
      ? values.reduce(
          (best, value, index) =>
            value.cents > values[best].cents ? index : best,
          0,
        )
      : Math.min(point, values.length - 1);
  return (
    <section className="finance-page-content statistics-page">
      <GlassMonthPicker
        month={month}
        onChange={(value) => {
          setMonth(value);
          setPoint(null);
        }}
      />
      <div className="finance-segments">
        {[
          ["day", "当日"],
          ["week", "近七天"],
          ["month", "整月"],
          ["half", "半年"],
          ["year", "全年"],
        ].map(([value, label]) => (
          <button
            key={value}
            className={period === value ? "active" : ""}
            onClick={() => {
              setPeriod(value);
              setPoint(null);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="stats-title">
        <button
          className={kind === "expense" ? "chosen" : ""}
          onClick={() => {
            setKind("expense");
            setPoint(null);
          }}
        >
          支出
        </button>
        <button
          className={kind === "income" ? "chosen" : ""}
          onClick={() => {
            setKind("income");
            setPoint(null);
          }}
        >
          收入
        </button>
      </div>
      <Amount cents={total(selected, kind)} />
      <p className="stats-date-range">
        {from} 至 {to}
      </p>
      <div className="finance-chart">
        <div className="chart-value">
          <span>{values[active].label}</span>
          <b>¥ {money(values[active].cents)}</b>
        </div>
        <svg
          viewBox="0 0 300 160"
          role="img"
          aria-label={`${kind === "expense" ? "支出" : "收入"}趋势图`}
        >
          <defs>
            <linearGradient id="finance-area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#5eead4" stopOpacity=".45" />
              <stop offset="100%" stopColor="#5eead4" stopOpacity=".02" />
            </linearGradient>
          </defs>
          <path d={`${line} L288,145 L12,145 Z`} fill="url(#finance-area)" />
          <path
            d={line}
            fill="none"
            stroke="#0d9488"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <line
            x1={points[active].x}
            x2={points[active].x}
            y1="14"
            y2="145"
            stroke="#b6d9d2"
            strokeDasharray="3 4"
          />
          <circle
            cx={points[active].x}
            cy={points[active].y}
            r="4"
            fill="#0d9488"
            stroke="white"
            strokeWidth="2"
          />
        </svg>
        <div className="chart-point-controls">
          {values.map((value, index) => (
            <button
              key={index}
              aria-label={`${value.label} ${money(value.cents)}元`}
              aria-pressed={active === index}
              onClick={() => setPoint(index)}
            />
          ))}
        </div>
        <div className="chart-axis">
          <span>{values[0].label}</span>
          {values.length > 1 && (
            <>
              <span>{values[Math.floor(values.length / 2)].label}</span>
              <span>{values[values.length - 1].label}</span>
            </>
          )}
        </div>
      </div>
      <div className="stats-breakdown">
        <div className="finance-section-heading">
          <h2>{kind === "expense" ? "支出构成" : "收入来源"}</h2>
          <NeatIcon name="sliders" size={15} />
        </div>
        <CategoryBar
          entries={selected}
          kind={kind}
          onSelect={(category) => onCategory(kind, category, from, to)}
        />
        <p className="finance-footnote">点击分类查看对应账单</p>
      </div>
    </section>
  );
}
