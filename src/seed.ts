import seedData from './seed/import.json';

type SeedEntry = { key: string; value: unknown };

const importedFlag = 'study-mobile:seed-imported:v1';

/**
 * 首次启动时把从电脑端迁移的真实数据写入 localStorage。
 * 只导入一次，且只写入当前没有本地数据的键，避免覆盖用户后续操作。
 */
export function importSeedOnce(): void {
  try {
    if (localStorage.getItem(importedFlag)) return;
    const entries = (seedData as { entries: SeedEntry[] }).entries;
    for (const { key, value } of entries) {
      if (localStorage.getItem(key) === null) {
        localStorage.setItem(key, JSON.stringify(value));
      }
    }
    localStorage.setItem(importedFlag, '1');
  } catch {
    // 存储不可用时静默降级为示例数据，不阻塞页面渲染
  }
}
