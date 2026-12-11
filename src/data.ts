import { lecturesByCourse, loadCourseProgress, type CourseId } from './courseProgress';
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
// 28 考研预计初试日（12 月倒数第二个周末：2027-12-18~19，408 为 12-19 下午）。
export const examDate = '2027-12-18';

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
export function loadTasks() {
  const saved = readStorage<Task[]>(todayKey, []);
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
  route?: string;
};
export function completionDate(task: Task) {
  if (task.completedDate) return task.completedDate;
  if (!task.completedAt) return '';
  const completed = new Date(task.completedAt);
  return Number.isNaN(completed.getTime()) ? '' : dateKey(completed);
}
export function getHistoryEvents(): HistoryEvent[] {
  const events: HistoryEvent[] = [];
  for (const task of loadTasks()) {
    events.push({
      id: `task-${task.id}`, date: task.done ? completionDate(task) || task.date : task.date,
      kind: 'task', title: task.title, meta: `${task.done ? '已完成' : '待完成'} · ${task.category || task.period}`,
      seconds: task.done ? Number(task.minutes) * 60 || undefined : undefined, completed: task.done,
    });
  }
  for (const [date, note] of Object.entries(loadDayNotes())) {
    if (note.trim()) events.push({ id: `note-${date}`, date, kind: 'note', title: note.trim(), meta: '每日备注', route: 'tools' });
  }
  const lessonMap = new Map<string, { courseId: CourseId; lessonTitle: string; parts: Array<{ title: string; seconds: number }> }>();
  for (const courseId of Object.keys(lecturesByCourse) as CourseId[]) {
    for (const lesson of lecturesByCourse[courseId].flatMap(lecture => lecture.lessons)) {
      lessonMap.set(lesson.id, { courseId, lessonTitle: lesson.title, parts: lesson.parts });
    }
  }
  for (const [id, record] of Object.entries(loadCourseProgress())) {
    const found = lessonMap.get(id);
    if (!found) continue;
    const { lessonTitle, courseId } = found;
    const title = `${courseId === 'network' ? '计算机网络' : courseId === 'os' ? '操作系统' : '数学 30 讲'} · ${lessonTitle}`;
    const route = `course/${courseId}/${encodeURIComponent(id)}`;
    // 无日期的已完成分 P 计入总进度统计，不进入按日回顾。
    found.parts.forEach((part, index) => {
      const date = record.parts[String(index + 1)];
      if (date) events.push({ id: `part-${id}-${index}`, date, kind: 'course', title: `${title} · P${index + 1}`, meta: part.title, seconds: part.seconds, route });
    });
    record.reviews.forEach((date, index) => events.push({ id: `review-${id}-${index}`, date, kind: 'review', title, meta: '课程复习', route }));
  }
  for (const [date, question] of Object.entries(loadDailyQuestions())) {
    if (question.status) events.push({
      id: `daily-${date}`, date, kind: 'daily', title: `${question.questionId}. ${question.title}`,
      meta: `每日一题 · ${question.status === 'self' ? '自行完成' : question.status === 'solution' ? '辅助完成' : '题解跳过'}`,
      route: 'daily',
    });
  }
  const problemMap = new Map<string, { no: string; title: string }>();
  for (const module of dsModules) for (const item of module.problems as Array<{ id: string; no: string; title: string }>) problemMap.set(item.id, item);
  for (const [id, date] of Object.entries(loadProblemProgress())) {
    const problem = problemMap.get(id);
    events.push({ id: `problem-${id}`, date, kind: 'problem', title: problem ? `${problem.no}. ${problem.title}` : id, meta: '数据结构 C 题单', route: 'problems' });
  }
  return events.sort((a, b) => b.date.localeCompare(a.date));
}
