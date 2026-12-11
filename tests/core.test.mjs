import { test, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, rmSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import ts from 'typescript';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, '.test-dist');
const fixture = name => readFileSync(path.join(root, 'tests', 'fixtures', name), 'utf8');

// 先把共享源码转译为 ESM，并补上 Node 直接加载所需的扩展名与 JSON import attribute。
function buildModules() {
  rmSync(outDir, { recursive: true, force: true });
  const options = {
    module: ts.ModuleKind.ES2022,
    target: ts.ScriptTarget.ES2022,
    jsx: ts.JsxEmit.ReactJSX,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    resolveJsonModule: true,
    allowSyntheticDefaultImports: true,
    strict: true,
    skipLibCheck: true,
  };
  const program = ts.createProgram(
    [path.join(root, 'src', 'data.ts'), path.join(root, 'src', 'courseProgress.ts'), path.join(root, 'src', 'courseRoute.ts'), path.join(root, 'src', 'backup.ts'), path.join(root, 'src', 'ledger.ts'), path.join(root, 'src', 'noteAnchors.ts')],
    { ...options, outDir, noEmit: false },
  );
  const result = program.emit();
  const errors = ts.getPreEmitDiagnostics(program).concat(result.diagnostics).filter(item => item.category === ts.DiagnosticCategory.Error);
  assert.deepEqual(errors.map(item => ts.flattenDiagnosticMessageText(item.messageText, '\n')), [], '源码应能编译');
  for (const file of readdirSync(outDir).filter(file => file.endsWith('.js'))) {
    const target = path.join(outDir, file);
    let source = readFileSync(target, 'utf8').replace(
      /(from\s+['"])(\.\/[^'"]+)(['"])/g,
      (_, prefix, specifier, quote) => {
        if (specifier.endsWith('.json')) return `${prefix}${specifier}${quote} with { type: 'json' }`;
        if (/\.(?:js|mjs|cjs|css)$/.test(specifier)) return `${prefix}${specifier}${quote}`;
        return `${prefix}${specifier}.js${quote}`;
      },
    );
    if (file === 'courseProgress.js') {
      source = source.replace("from './courses.json'", "from './courses-fixture.json'");
    }
    writeFileSync(target, source);
  }
  writeFileSync(path.join(outDir, 'courses-fixture.json'), fixture('courses.json'));
}

function createLocalStorage({ quotaKeys = new Set() } = {}) {
  const store = new Map();
  const removed = [];
  return {
    getItem: key => (store.has(key) ? store.get(key) : null),
    setItem(key, value) {
      if (quotaKeys.has(key)) {
        const error = new Error('QuotaExceededError');
        error.name = 'QuotaExceededError';
        throw error;
      }
      store.set(key, String(value));
    },
    removeItem: key => { removed.push(key); store.delete(key); },
    clear: () => store.clear(),
    removed,
  };
}

beforeEach(() => {
  globalThis.localStorage = createLocalStorage();
  if (!existsSync(outDir)) buildModules();
});

after(() => {
  rmSync(outDir, { recursive: true, force: true });
});

async function load(name) {
  return import(pathToFileURL(path.join(outDir, `${name}.js`)).href);
}

test('备份导出-恢复往返，未建账时省略 ledger，恢复不写 null', async () => {
  const backup = await load('backup');
  const payload = backup.buildBackupPayload();
  assert.equal(payload.version, 1);
  assert.ok(!('ledger' in payload), '未建账时不导出 ledger 字段');
  assert.deepEqual(payload.tasks, []);
  localStorage.setItem('study-mobile:ledger:v1', JSON.stringify({ mode: 'personal', personal: [], demo: [] }));
  const legacy = { ...payload, ledger: null };
  assert.ok(backup.validateBackupPayload(legacy));
  const result = backup.restoreBackupAtomic(legacy);
  assert.equal(result.ok, true);
  assert.ok(localStorage.getItem('study-mobile:ledger:v1').includes('personal'), '旧备份 ledger:null 保留目标机账本');
});

test('账本校验：合法账本通过，损坏账本拒绝', async () => {
  const ledger = await load('ledger');
  assert.ok(ledger.isValidLedger({ mode: 'personal', personal: [], demo: [] }));
  assert.ok(!ledger.isValidLedger({ mode: 'other', personal: [], demo: [] }));
  assert.ok(!ledger.isValidLedger({ mode: 'personal', personal: [{ id: 'x', kind: 'expense', cents: -5, category: '餐饮', date: '2026-01-01', note: '' }], demo: [] }));
});

test('原子恢复：中途写失败回滚到导入前状态', async () => {
  const backup = await load('backup');
  const payload = backup.buildBackupPayload();
  const failing = createLocalStorage({ quotaKeys: new Set(['study-mobile:course-progress:v1']) });
  failing.setItem('study-mobile:today-preview:v1', JSON.stringify([{ id: 'keep' }]));
  globalThis.localStorage = failing;
  const result = backup.restoreBackupAtomic({ ...payload, tasks: [{ id: 'new' }] });
  assert.equal(result.ok, false);
  assert.match(result.message, /恢复失败/);
  assert.equal(failing.getItem('study-mobile:today-preview:v1'), JSON.stringify([{ id: 'keep' }]), 'tasks 键回滚');
  assert.equal(failing.getItem('study-mobile:day-notes:v1'), null, '未写入的键保持缺失');
});

test('课程进度：旧数组归一化、空小节防御与路由守卫', async () => {
  const course = await load('courseProgress');
  localStorage.setItem('study-mobile:course-progress:v1', JSON.stringify({ 'NET1-01': ['1', '2'], 'NET1-02': { parts: { 1: '2026-12-01' } } }));
  const progress = course.loadCourseProgress();
  const lessons = JSON.parse(fixture('courses.json')).network[0].lessons;
  assert.ok(course.isLessonDone(lessons[0], progress['NET1-01']));
  assert.equal(progress['NET1-01'].parts['1'], '', '旧数组日期为空串而非伪造今天');
  assert.equal(course.isLessonDone({ ...lessons[0], parts: [] }, progress['NET1-01']), false, '空小节不计为已完成');
  assert.equal(course.getCourseStats('math', progress).percent, 0, '未开始课程进度为 0');
  assert.ok(course.isCourseId('network') && !course.isCourseId('history'));
  const record = progress['NET1-02'];
  assert.equal(record.reviews.length, 0, '缺失 reviews 字段归一化为空数组');
});

test('历史事件：completionDate 本机时区口径与课程路由', async () => {
  const data = await load('data');
  const task = { id: 't1', date: '2026-12-09', title: '跨午夜', period: '晚上', category: '', minutes: '', time: '', done: true, completedAt: '2026-12-09T16:30:00.000Z' };
  const expected = new Date('2026-12-09T16:30:00.000Z');
  const localKey = `${expected.getFullYear()}-${String(expected.getMonth() + 1).padStart(2, '0')}-${String(expected.getDate()).padStart(2, '0')}`;
  assert.equal(data.completionDate(task), localKey);
  localStorage.setItem('study-mobile:course-progress:v1', JSON.stringify({ 'NET1-01': { parts: { 1: '2026-12-08', 2: '' }, reviews: ['2026-12-09'] } }));
  const events = data.getHistoryEvents();
  const part = events.find(event => event.id === 'part-NET1-01-0');
  assert.ok(part, '有日期的完成分 P 进入按日回顾');
  assert.equal(part.route, 'course/network/NET1-01');
  assert.ok(!events.some(event => event.id === 'part-NET1-01-1'), '无日期的完成分 P 不进入按日回顾');
  const review = events.find(event => event.kind === 'review');
  assert.equal(review.route, 'course/network/NET1-01');
  const problem = events.find(event => event.kind === 'problem');
  assert.equal(problem, undefined);
});

test('Markdown 锚点：按真实二级标题顺序提取，忽略代码块伪标题', async () => {
  const anchors = await load('noteAnchors');
  const sections = anchors.extractNoteSections(fixture('note-with-duplicate-headings.md'));
  assert.deepEqual(sections.map(section => section.id), ['note-section-0', 'note-section-1', 'note-section-2']);
  assert.deepEqual(sections.map(section => section.text), ['概述', '细节', '概述']);
});

test('备份校验：拒绝条目级结构损坏的备份', async () => {
  const backup = await load('backup');
  const base = backup.buildBackupPayload();
  const invalid = [
    { tasks: [{ id: 't', date: '2026-12-10', title: 'x' }] },
    { dayNotes: { one: 1 } },
    { courseProgress: { lesson: { reviews: [1], parts: {} } } },
    { dsProgress: { '2026-12-10': 1 } },
    { dailyQuestions: { one: 'bad' } },
    { usageReports: { one: [] } },
  ];
  for (const patch of invalid) {
    assert.equal(backup.validateBackupPayload({ ...base, ...patch }), false, JSON.stringify(patch));
  }
});

test('原子恢复：配额释放后按快照回滚，回滚前先清空本次全部键', async () => {
  const backup = await load('backup');
  const payload = backup.buildBackupPayload();
  const failing = createLocalStorage({ quotaKeys: new Set(['study-mobile:course-progress:v1']) });
  const original = JSON.stringify([{ id: 'old' }]);
  failing.setItem('study-mobile:today-preview:v1', original);
  globalThis.localStorage = failing;
  const result = backup.restoreBackupAtomic({ ...payload, tasks: [{ id: 'new', date: '2026-12-10', title: 'new', done: false }] });
  assert.equal(result.ok, false);
  assert.ok(failing.removed.includes('study-mobile:today-preview:v1'), '回滚前应释放本次涉及键');
  assert.equal(failing.getItem('study-mobile:today-preview:v1'), original);
});

test('课程路由：非法课程与非法编码不抛 URIError', async () => {
  const route = await load('courseRoute');
  assert.equal(route.isInvalidCourseRoute('course/unknown'), true);
  assert.equal(route.isInvalidCourseRoute('course/'), true);
  assert.doesNotThrow(() => route.parseCourseRoute('course/%'));
  assert.equal(route.parseCourseRoute('course/%').courseId, null);
  assert.equal(route.parseCourseRoute('course/%/x%').lessonId, '');
  assert.equal(route.parseCourseRoute('course/network/NET1-01').lessonId, 'NET1-01');
});

test('真实分 P 撤销与整节补齐，零分 P 课程除零', async () => {
  const course = await load('courseProgress');
  const lesson = JSON.parse(fixture('courses.json')).network[0].lessons[0];
  localStorage.setItem(course.progressKey, JSON.stringify({ [lesson.id]: { parts: { 1: '2026-12-10' }, reviews: [] } }));
  const progress = course.loadCourseProgress();
  delete progress[lesson.id].parts['1'];
  assert.equal(course.isLessonDone(lesson, progress[lesson.id]), false);
  lesson.parts.forEach((_, index) => { progress[lesson.id].parts[String(index + 1)] = '2026-12-10'; });
  assert.equal(course.isLessonDone(lesson, progress[lesson.id]), true);
  assert.equal(course.getCourseStats('math', {}).percent, 0);
});
