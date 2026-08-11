import { VocabularyItem, FirestoreLesson } from "../types";
import { TRAVEL_LESSONS } from "../data/travelLessons";
import { COMPANY_LESSONS } from "../data/companyLessons";
import { WORKPLACE_LESSONS } from "../data/workplaceLessons";
import { GRAMMAR_LESSONS } from "../data/grammarLessons";
import { A1_STORIES } from "../data/a1Stories";

export function getStoredCompletedLessonIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const saved = localStorage.getItem("completed_lesson_ids");
    return saved ? JSON.parse(saved) : [];
  } catch (e) {
    return [];
  }
}

export function isLessonCompletedById(
  idOrTitle: string,
  level?: string,
  completedIds: string[] = getStoredCompletedLessonIds()
): boolean {
  if (!idOrTitle) return false;
  if (completedIds.includes(idOrTitle)) return true;
  if (level && completedIds.includes(`${level}_${idOrTitle}`)) return true;
  return false;
}

/**
 * Collects all unique vocabulary words (approx 10 words per lesson) from completed lessons
 * into a dedicated "الكلمات التي تم دراستها" pool.
 */
export function getStudiedVocabularyPool(firestoreLessons: FirestoreLesson[] = []): VocabularyItem[] {
  const completedIds = getStoredCompletedLessonIds();
  const vocabPool: VocabularyItem[] = [];

  // Helper to process lesson
  const processLesson = (lesson: { id?: string; title?: string; level?: string; vocabulary?: VocabularyItem[] }) => {
    if (!lesson || !lesson.vocabulary || lesson.vocabulary.length === 0) return;
    const identifier = lesson.id || `${lesson.level || "a1"}_${lesson.title}`;
    const isCompleted =
      completedIds.includes(identifier) ||
      (lesson.id && completedIds.includes(lesson.id)) ||
      (lesson.title && lesson.level && completedIds.includes(`${lesson.level}_${lesson.title}`));

    if (isCompleted) {
      vocabPool.push(...lesson.vocabulary);
    }
  };

  // 1. Firestore lessons
  firestoreLessons.forEach(processLesson);

  // 2. A1 Stories
  A1_STORIES.forEach((story) => {
    if (story.vocabulary && story.vocabulary.length > 0) {
      const isComp = isLessonCompletedById(story.id, "a1", completedIds);
      if (isComp) vocabPool.push(...story.vocabulary);
    }
  });

  // 3. Travel lessons
  TRAVEL_LESSONS.forEach((les) => {
    if (les.vocabulary && les.vocabulary.length > 0) {
      const isComp = isLessonCompletedById(les.id, les.level, completedIds);
      if (isComp) vocabPool.push(...les.vocabulary);
    }
  });

  // 4. Company lessons
  COMPANY_LESSONS.forEach((les) => {
    if (les.vocabulary && les.vocabulary.length > 0) {
      const isComp = isLessonCompletedById(les.id, les.level, completedIds);
      if (isComp) vocabPool.push(...les.vocabulary);
    }
  });

  // 5. Workplace lessons
  WORKPLACE_LESSONS.forEach((les) => {
    if (les.vocabulary && les.vocabulary.length > 0) {
      const isComp = isLessonCompletedById(les.id, les.level, completedIds);
      if (isComp) vocabPool.push(...les.vocabulary);
    }
  });

  // 6. Grammar lessons
  GRAMMAR_LESSONS.forEach((les) => {
    if (les.vocabulary && les.vocabulary.length > 0) {
      const isComp = isLessonCompletedById(les.id, les.level, completedIds);
      if (isComp) vocabPool.push(...les.vocabulary);
    }
  });

  // Fallback if user hasn't completed any lessons yet: gather vocabulary from available lessons
  if (vocabPool.length === 0) {
    firestoreLessons.forEach((l) => {
      if (l.vocabulary) vocabPool.push(...l.vocabulary);
    });
    A1_STORIES.forEach((s) => {
      if (s.vocabulary) vocabPool.push(...s.vocabulary);
    });
    TRAVEL_LESSONS.forEach((l) => {
      if (l.vocabulary) vocabPool.push(...l.vocabulary);
    });
    WORKPLACE_LESSONS.forEach((l) => {
      if (l.vocabulary) vocabPool.push(...l.vocabulary);
    });
  }

  if (vocabPool.length === 0) {
    return [
      { word: "Welcome", arabic: "أهلاً وسهلاً", pronunciation: "wel-kuhm", example: "Welcome to AMK English!", exampleArabic: "أهلاً بك في منصة AMK الإنجليزية!" },
      { word: "Learn", arabic: "يتعلم", pronunciation: "lurn", example: "I learn English every day.", exampleArabic: "أنا أتعلم الإنجليزية كل يوم." },
      { word: "Practice", arabic: "يمارس", pronunciation: "prak-tis", example: "Practice makes perfect.", exampleArabic: "الممارسة تؤدي إلى الإتقان." },
      { word: "Speaking", arabic: "المحادثة", pronunciation: "spee-king", example: "Speaking English is fun.", exampleArabic: "التحدث بالإنجليزية ممتع." },
      { word: "Grammar", arabic: "القواعد", pronunciation: "gram-er", example: "Grammar helps you build correct sentences.", exampleArabic: "القواعد تساعدك في بناء جمل صحيحة." }
    ];
  }

  // Deduplicate words by English word
  const uniqueMap = new Map<string, VocabularyItem>();
  vocabPool.forEach((item) => {
    if (item && item.word) {
      const key = item.word.trim().toLowerCase();
      if (!uniqueMap.has(key)) {
        uniqueMap.set(key, item);
      }
    }
  });

  return Array.from(uniqueMap.values());
}

/**
 * Returns a randomized list of vocabulary items selected randomly from the "الكلمات التي تم دراستها" pool.
 */
export function getCompletedVocabularyPool(firestoreLessons: FirestoreLesson[] = []): VocabularyItem[] {
  const studiedPool = getStudiedVocabularyPool(firestoreLessons);
  // Shuffle randomly on every call
  return [...studiedPool].sort(() => Math.random() - 0.5);
}

