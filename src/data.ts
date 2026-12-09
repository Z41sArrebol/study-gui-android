import type { CourseId } from './CourseDetail';
import { lecturesByCourse } from './CourseDetail';
import dsModules from './ds-problems.json';

export type Period = '上午' | '下午' | '晚上' | '未定时';
export type Task = {
  id: string;
  date: string;
  title: string;
  period: Period;
  category: string;
  minutes: string;
  time: string;
  done: boolean;
  completedAt?: string;
  completedDate?: string;
};
export type DailyStatus = 'self' | 'solution' | 'skipped';
export type DailyQuestion = {
  date: string;
  questionId: string;
  title: string;
  slug?: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  status: DailyStatus | null;
  url?: string;
  updatedAt?: string;
};
export type ProblemProgress = Record<string, string>;
export const todayKey = 'study-mobile:today-preview:v1';
export const notesKey = 'study-mobile:day-notes:v1';
export const dailyKey = 'study-mobile:daily-questions:v1';
export const problemsKey = 'study-mobile:ds-progress:v1';
export const usageKey = 'study-mobile:usage-reports:v1';

export function dateKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export function shiftDate(date: string, days: number) {
  const next = new Date(`${date}T12:00:00`);
  next.setDate(next.getDate() + days);
  return dateKey(next);
}
export function formatDate(date: string) {
  return `${Number(date.slice(5, 7))} 月 ${Number(date.slice(8, 10))} 日`;
}
export function readStorage<T>(key: string, fallback: T): T {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) as T : fallback;
  } catch {
    return fallback;
  }
}
export function writeStorage(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value));
}
export function downloadJson(filename: string, value: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function exampleTasks(today: string): Task[] {
  return [
    ['复习昨天的计网笔记', '上午', '考研', '', '', true],
    ['看完网络层第 2 P', '上午', '考研', '45', '10:00', false],
    ['整理操作系统错题', '下午', '考研', '30', '15:30', false],
    ['完成数据结构课设', '下午', '校内', '', '', false],
    ['归还图书馆借书', '下午', '生活', '', '', false],
    ['复盘今天学过的内容', '晚上', '考研', '', '', false],
    ['给明天留一件小事', '晚上', '', '', '', false],
  ].map(([title, period, category, minutes, time, done], index) => ({
    id: `example-${index}`, date: today, title: String(title), period: period as Period,
    category: String(category), minutes: String(minutes), time: String(time), done: Boolean(done),
    completedAt: done ? new Date().toISOString() : undefined, completedDate: done ? today : undefined,
  }));
}
export function loadTasks() {
  const saved = readStorage<Task[]>(todayKey, exampleTasks(dateKey()));
  return saved.filter(task => !task.id.startsWith('example-'));
}
export function loadDayNotes() {
  return readStorage<Record<string, string>>(notesKey, {});
}
export function loadDailyQuestions() {
  return readStorage<Record<string, DailyQuestion>>(dailyKey, {});
}
export function loadProblemProgress() {
  return readStorage<ProblemProgress>(problemsKey, {});
}

export type HistoryEvent = {
  id: string;
  date: string;
  kind: 'task' | 'course' | 'review' | 'daily' | 'problem' | 'note';
  title: string;
  meta: string;
  seconds?: number;
  completed?: boolean;
};
export function getHistoryEvents(): HistoryEvent[] {
  const events: HistoryEvent[] = [];
  for (const task of loadTasks()) {
    events.push({
      id: `task-${task.id}`, date: task.done ? task.completedDate ?? task.completedAt?.slice(0, 10) ?? task.date : task.date,
      kind: 'task', title: task.title, meta: `${task.done ? '已完成' : '待完成'} · ${task.category || task.period}`,
      seconds: task.done ? Number(task.minutes) * 60 || undefined : undefined, completed: task.done,
    });
  }
  for (const [date, note] of Object.entries(loadDayNotes())) {
    if (note.trim()) events.push({ id: `note-${date}`, date, kind: 'note', title: note.trim(), meta: '每日备注' });
  }
  for (const [id, record] of Object.entries(readStorage<import('./CourseDetail').CourseProgress>('study-mobile:course-progress:v1', {}))) {
    const found = (Object.keys(lecturesByCourse) as CourseId[]).flatMap(courseId =>
      lecturesByCourse[courseId].flatMap(lecture => lecture.lessons.filter(lesson => lesson.id === id).map(lesson => ({ courseId, lesson }))),
    )[0];
    if (!found) continue;
    const { lesson, courseId } = found;
    const title = `${courseId === 'network' ? '计算机网络' : courseId === 'os' ? '操作系统' : '数学 30 讲'} · ${lesson.title}`;
    lesson.parts.forEach((part, index) => {
      const date = record.parts[String(index + 1)];
      if (date) events.push({ id: `part-${id}-${index}`, date, kind: 'course', title: `${title} · P${index + 1}`, meta: part.title, seconds: part.seconds });
    });
    record.reviews.forEach((date, index) => events.push({ id: `review-${id}-${index}`, date, kind: 'review', title, meta: '课程复习' }));
  }
  for (const [date, question] of Object.entries(loadDailyQuestions())) {
    if (question.status) events.push({
      id: `daily-${date}`, date, kind: 'daily', title: `${question.questionId}. ${question.title}`,
      meta: `每日一题 · ${question.status === 'self' ? '自行完成' : question.status === 'solution' ? '辅助完成' : '题解跳过'}`,
    });
  }
  for (const [id, date] of Object.entries(loadProblemProgress())) {
    const problem = dsModules.flatMap(module => module.problems as Array<{ id: string; no: string; title: string }>).find(item => item.id === id);
    events.push({ id: `problem-${id}`, date, kind: 'problem', title: problem ? `${problem.no}. ${problem.title}` : id, meta: '数据结构 C 题单' });
  }
  return events.sort((a, b) => b.date.localeCompare(a.date));
}
