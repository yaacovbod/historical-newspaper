// שם המודל נקבע במשתנה הסביבה GEMINI_MODEL, כדי שאפשר יהיה להחליף מודל ב-Vercel בלי לשנות קוד
// gemini-2.5-pro הושבת ב-1.12.2026 (בקשות אליו מנותבות ל-gemini-3.8-flash)
// נבחר hydrogen אחרי השוואה מול carbon על אותו קלט: איכות דומה, פי 3 זול יותר ופי 2.7 מהיר יותר (9.12.2026)
export const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-4-hydrogen'

export function geminiUrl(): string {
  return `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`
}

export type GeminiResponse = {
  candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[]
}

// מחבר את כל חלקי הטקסט בתשובה ומדלג על חלקי "חשיבה", שמודלים חדשים עשויים להחזיר
export function extractText(data: GeminiResponse): string {
  const parts = data?.candidates?.[0]?.content?.parts ?? []
  return parts
    .filter(p => !p.thought && typeof p.text === 'string')
    .map(p => p.text)
    .join('')
    .trim()
}
