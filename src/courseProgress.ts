import courseData from './courses.json';

export type Part = { title: string; seconds: number };
export type Lesson = { id: string; title: string; seconds: number; parts: Part[] };
export type Lecture = { label: string; title: string; lessons: Lesson[] };
export type CourseId = 'network' | 'os' | 'math';
export type LessonRecord = {
  parts: Record<string, string>;
  completedAt?: string;
  practice?: boolean;
  revisit?: boolean;
  reviews: string[];
  positionSeconds?: number;
  positionPart?: number;
};
export type CourseProgress = Record<string, LessonRecord>;

export const lecturesByCourse = courseData as Record<CourseId, Lecture[]>;
export const courseIds = Object.keys(lecturesByCourse) as CourseId[];
export const courseTitle: Record<CourseId, string> = { network: '计算机网络', os: '操作系统', math: '数学 30 讲' };
export const courseIcon: Record<CourseId, string> = { network: '/course-icons/network-b.png', os: '/course-icons/os-a.png', math: '/course-icons/math-b.png' };
export const progressKey = 'study-mobile:course-progress:v1';
export const lastLearningKey = 'study-mobile:last-learning:v1';

export type LastLearning = { courseId: CourseId; lessonId: string; part?: number };

export function isCourseId(id: string): id is CourseId {
  return id === 'network' || id === 'os' || id === 'math';
}

export function localDate(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function loadCourseProgress(): CourseProgress {
  try {
    const saved = JSON.parse(localStorage.getItem(progressKey) || '{}') as Record<string, unknown>;
    return Object.fromEntries(Object.entries(saved).map(([id, value]) => {
      // 兼容早期原型仅保存分 P 数组的数据。
      if (Array.isArray(value)) return [id, { parts: Object.fromEntries(value.map(part => [String(part), ''])), reviews: [] }];
      const record = value as Partial<LessonRecord>;
      return [id, { ...record, parts: record.parts ?? {}, reviews: record.reviews ?? [] }];
    }));
  } catch {
    return {};
  }
}

export function lessonRecord(progress: CourseProgress, id: string): LessonRecord {
  return progress[id] ?? { parts: {}, reviews: [] };
}

export function isLessonDone(lesson: Lesson, record: LessonRecord) {
  return lesson.parts.length > 0 && lesson.parts.every((_, index) => Object.prototype.hasOwnProperty.call(record.parts, String(index + 1)));
}

export function getCourseStats(courseId: CourseId, progress: CourseProgress) {
  const lessons = lecturesByCourse[courseId].flatMap(lecture => lecture.lessons);
  let doneLessons = 0;
  let doneParts = 0;
  let doneSeconds = 0;
  let practiceCount = 0;
  let reviewCount = 0;
  for (const lesson of lessons) {
    const record = lessonRecord(progress, lesson.id);
    if (isLessonDone(lesson, record)) doneLessons += 1;
    if (record.practice) practiceCount += 1;
    reviewCount += record.reviews.length;
    lesson.parts.forEach((part, index) => {
      if (!Object.prototype.hasOwnProperty.call(record.parts, String(index + 1))) return;
      doneParts += 1;
      doneSeconds += part.seconds;
    });
  }
  const totalParts = lessons.reduce((sum, lesson) => sum + lesson.parts.length, 0);
  const totalSeconds = lessons.reduce((sum, lesson) => sum + lesson.seconds, 0);
  return { doneLessons, totalLessons: lessons.length, doneParts, totalParts, doneSeconds, totalSeconds, practiceCount, reviewCount, percent: totalParts > 0 ? Math.round(doneParts / totalParts * 100) : 0 };
}

export function findLesson(courseId: CourseId, lessonId: string): Lesson | undefined {
  return lecturesByCourse[courseId].flatMap(lecture => lecture.lessons).find(lesson => lesson.id === lessonId);
}

export function readLastLearning(): LastLearning | null {
  try {
    const saved = JSON.parse(localStorage.getItem(lastLearningKey) || 'null') as Partial<LastLearning> | null;
    if (!saved || typeof saved.courseId !== 'string' || !isCourseId(saved.courseId) || typeof saved.lessonId !== 'string') return null;
    if (!findLesson(saved.courseId, saved.lessonId)) return null;
    return { courseId: saved.courseId, lessonId: saved.lessonId, part: typeof saved.part === 'number' ? saved.part : undefined };
  } catch {
    return null;
  }
}

export function writeLastLearning(pointer: LastLearning) {
  try {
    localStorage.setItem(lastLearningKey, JSON.stringify(pointer));
  } catch {
    // 指针只是续学便利，存储失败不阻塞打卡主流程。
  }
}
