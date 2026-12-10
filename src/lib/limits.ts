import type { FormData } from './types'

// מגבלות אורך שנאכפות בשרת. הטפסים מגבילים גם בדפדפן, אבל את הדפדפן אפשר לעקוף
export const LIMITS = {
  sources: 20000, // סך כל המקורות (בדפדפן נספרים בלי המפרידים שבין המקורות)
  shortText: 300, // נושא, זווית, עמדה, הערת שיפור
  notes: 250,
  concepts: 4,
  conceptLength: 100,
  editorialArticle: 20000, // כל כתבה שמוזנת לדבר העורכים
  editorialSecondaryCount: 4,
  refineArticle: 20000,
} as const

// המפרידים שהטפסים מוסיפים בין מקורות ("\n\n---\n\n") מוסיפים כמה תווים לכל מקור
const SEPARATOR_ALLOWANCE = 100

function tooLong(value: unknown, max: number): boolean {
  return typeof value === 'string' && value.length > max
}

// מחזיר הודעת שגיאה בעברית, או null אם הבקשה תקינה
export function validateFormData(body: FormData): string | null {
  if (tooLong(body.notes, LIMITS.notes)) return `ההערות ארוכות מדי (עד ${LIMITS.notes} תווים)`
  if (tooLong(body.cluster, LIMITS.shortText) || tooLong(body.curriculumCluster, LIMITS.shortText)) {
    return 'שם האשכול ארוך מדי'
  }

  if (body.articleType === 'news' || body.articleType === 'secondary') {
    if (typeof body.sources !== 'string') return 'חסרים מקורות'
    if (body.sources.length > LIMITS.sources + SEPARATOR_ALLOWANCE) {
      return `המקורות ארוכים מדי (עד ${LIMITS.sources.toLocaleString('he-IL')} תווים). הדביקו רק את הקטעים הרלוונטיים`
    }
    if (tooLong(body.topic, LIMITS.shortText)) return `הנושא ארוך מדי (עד ${LIMITS.shortText} תווים)`
    if (!Array.isArray(body.selectedConcepts) || body.selectedConcepts.length > LIMITS.concepts
      || body.selectedConcepts.some(c => tooLong(c, LIMITS.conceptLength))) {
      return `ניתן לבחור עד ${LIMITS.concepts} מושגים`
    }
  }

  if (body.articleType === 'secondary') {
    if (!['interview', 'opinion', 'background'].includes(body.subGenre)) {
      return 'סוגת כתבת המשנה אינה מוכרת. רעננו את הדף ובחרו סוגה מחדש'
    }
    if (tooLong(body.subTopic, LIMITS.shortText)) return `זווית הכתבה ארוכה מדי (עד ${LIMITS.shortText} תווים)`
    if (tooLong(body.stance, LIMITS.shortText)) return `העמדה ארוכה מדי (עד ${LIMITS.shortText} תווים)`
  }

  if (body.articleType === 'editorial') {
    if (tooLong(body.mainArticleText, LIMITS.editorialArticle)) return 'הכתבה הראשית ארוכה מדי'
    if (!Array.isArray(body.secondaryArticleTexts) || body.secondaryArticleTexts.length > LIMITS.editorialSecondaryCount) {
      return `ניתן להוסיף עד ${LIMITS.editorialSecondaryCount} כתבות משנה`
    }
    if (body.secondaryArticleTexts.some(t => tooLong(t, LIMITS.editorialArticle))) return 'אחת מכתבות המשנה ארוכה מדי'
  }

  return null
}

export function validateRefine(body: { originalText?: unknown; refinement?: unknown }): string | null {
  if (typeof body.originalText !== 'string' || typeof body.refinement !== 'string') return 'בקשה לא תקינה'
  if (body.originalText.length > LIMITS.refineArticle) return 'הכתבה ארוכה מדי לשיפור'
  if (body.refinement.length > LIMITS.shortText) return `הערת השיפור ארוכה מדי (עד ${LIMITS.shortText} תווים)`
  return null
}
