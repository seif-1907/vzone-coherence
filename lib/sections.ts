export type Sectioned = { section?: string | null; section_note?: string | null };

export type LessonGroup<T> = { title: string | null; note: string | null; items: { lesson: T; index: number }[] };

/** Groups lessons that sit next to each other and share a section name (e.g. "Phase 1 — Foundation"). */
export function groupLessons<T extends Sectioned>(list: T[]): LessonGroup<T>[] {
  const groups: LessonGroup<T>[] = [];
  list.forEach((lesson, index) => {
    const title = lesson.section?.trim() || null;
    const last = groups[groups.length - 1];
    if (last && last.title === title) {
      last.items.push({ lesson, index });
      if (!last.note && lesson.section_note) last.note = lesson.section_note;
    } else {
      groups.push({ title, note: title ? lesson.section_note ?? null : null, items: [{ lesson, index }] });
    }
  });
  return groups;
}
