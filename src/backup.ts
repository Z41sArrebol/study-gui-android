import { dailyKey, dateKey, loadDailyQuestions, loadDayNotes, loadTasks, notesKey, problemsKey, readStorage, todayKey, usageKey } from './data';
import { progressKey, type CourseProgress } from './courseProgress';
import { isValidLedger, ledgerKey, type Ledger } from './ledger';

export const syncSettingsKey = 'study-mobile:sync-settings:v1';

export type BackupPayload = {
  version: 1;
  exportedAt: string;
  tasks: unknown;
  dayNotes: unknown;
  courseProgress: unknown;
  dailyQuestions: unknown;
  dsProgress: unknown;
  usageReports: unknown;
  syncSettings: unknown;
  ledger?: unknown;
};

const fieldKeys: Record<string, string> = {
  tasks: todayKey,
  dayNotes: notesKey,
  courseProgress: progressKey,
  dailyQuestions: dailyKey,
  dsProgress: problemsKey,
  usageReports: usageKey,
  syncSettings: syncSettingsKey,
  ledger: ledgerKey,
};

/** 导出本机备份。未建账时省略 ledger，绝不携带云端访问凭据 token。 */
export function buildBackupPayload(): BackupPayload {
  const ledger = readStorage<Ledger | null>(ledgerKey, null);
  const payload: BackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    tasks: loadTasks(),
    dayNotes: loadDayNotes(),
    courseProgress: readStorage<CourseProgress>(progressKey, {}),
    dailyQuestions: loadDailyQuestions(),
    dsProgress: readStorage(problemsKey, {}),
    usageReports: readStorage(usageKey, {}),
    syncSettings: readStorage<Record<string, unknown>>(syncSettingsKey, {}),
  };
  if (ledger) payload.ledger = ledger;
  return payload;
}

export function backupFilename(date = dateKey()) {
  return `学习台备份-${date}.json`;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 校验备份结构。旧备份里的 ledger: null 按「未提供」处理，恢复时保留目标机已有账本。 */
export function validateBackupPayload(data: unknown): data is BackupPayload {
  if (!isPlainObject(data)) return false;
  if (data.version !== 1 || !Array.isArray(data.tasks)) return false;
  if (!data.tasks.every(task =>
    isPlainObject(task) &&
    typeof task.id === 'string' &&
    typeof task.date === 'string' &&
    typeof task.title === 'string' &&
    typeof task.done === 'boolean',
  )) return false;
  const checks: Record<string, (value: unknown) => boolean> = {
    dayNotes: value => isPlainObject(value) && Object.values(value).every(note => typeof note === 'string'),
    courseProgress,
    dailyQuestions: value => isPlainObject(value) && Object.values(value).every(isPlainObject),
    dsProgress: value => isPlainObject(value) && Object.values(value).every(date => typeof date === 'string'),
    usageReports: value => isPlainObject(value) && Object.values(value).every(isPlainObject),
    syncSettings: isPlainObject,
  };
  for (const [field, check] of Object.entries(checks)) {
    if (field in data && !check(data[field])) return false;
  }
  if ('ledger' in data && data.ledger !== null && !isValidLedger(data.ledger)) return false;
  return true;
}

function courseProgress(value: unknown) {
  if (!isPlainObject(value)) return false;
  return Object.values(value).every(record =>
    Array.isArray(record) ||
    (isPlainObject(record) &&
      (!('reviews' in record) || (Array.isArray(record.reviews) && record.reviews.every(review => typeof review === 'string'))) &&
      (!('parts' in record) || isPlainObject(record.parts))),
  );
}

/** 原子恢复：先快照全部目标键，写入任一失败即按快照回滚；回滚失败时明确报错。 */
export function restoreBackupAtomic(data: BackupPayload) {
  const writes: Array<[string, unknown]> = [];
  for (const [field, key] of Object.entries(fieldKeys)) {
    if (!(field in data)) continue;
    const value = (data as Record<string, unknown>)[field];
    if (field === 'ledger' && value === null) continue;
    writes.push([key, value]);
  }
  const snapshot = writes.map(([key]) => ({ key, value: localStorage.getItem(key) }));
  try {
    for (const [key, value] of writes) {
      localStorage.setItem(key, JSON.stringify(value));
    }
    return { ok: true as const };
  } catch (error) {
    const failures: string[] = [];
    // 先释放本次新写入占用的配额，再按快照回写，避免临界状态下无处回滚。
    for (const { key } of snapshot) {
      localStorage.removeItem(key);
    }
    for (const { key, value } of snapshot) {
      try {
        if (value === null) localStorage.removeItem(key);
        else localStorage.setItem(key, value);
      } catch {
        failures.push(key);
      }
    }
    const reason = error instanceof Error ? error.message : '未知错误';
    if (failures.length) {
      return { ok: false as const, message: `恢复未完成，回滚也失败了，请检查浏览器存储空间。原因：${reason}` };
    }
    return { ok: false as const, message: `恢复失败，已还原为导入前的数据。原因：${reason}` };
  }
}
