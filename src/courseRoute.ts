import { isCourseId, type CourseId } from './courseProgress';

export type CourseRoute = { courseId: CourseId | null; lessonId: string };

function decodeSegment(segment: string) {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

/** 解析课程路由；非法编码按无效课程处理，而不是抛 URIError 白屏。 */
export function parseCourseRoute(hash: string): CourseRoute {
  const segments = hash.slice('course/'.length).split('/');
  const courseId = decodeSegment(segments[0] ?? '');
  const lessonId = decodeSegment(segments[1] ?? '');
  return {
    courseId: courseId !== null && isCourseId(courseId) ? courseId : null,
    lessonId: lessonId ?? '',
  };
}

export function isInvalidCourseRoute(hash: string) {
  return hash.startsWith('course/') && !parseCourseRoute(hash).courseId;
}
