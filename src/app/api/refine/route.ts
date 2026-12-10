import { NextRequest, NextResponse } from 'next/server'
import { geminiUrl, extractText, type GeminiResponse } from '@/lib/gemini'
import { cleanArticle } from '@/lib/clean-article'
import { validateRefine } from '@/lib/limits'

export async function POST(request: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    return NextResponse.json({ error: 'GEMINI_API_KEY לא מוגדר' }, { status: 500 })
  }

  let body: { originalText: string; refinement: string }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'בקשה לא תקינה' }, { status: 400 })
  }

  const validationError = validateRefine(body)
  if (validationError) {
    return NextResponse.json({ error: validationError }, { status: 400 })
  }

  const system = `אתה עורך טקסטים אקדמיים-היסטוריים. קיבלת כתבה שנוצרה עבור תלמיד בגרות והערה לשיפור.
עליך להחזיר את הכתבה המשופרת בלבד, תוך שמירה על אותו פורמט Markdown, סגנון ומבנה.
שמור על כל מראי המקום שבסוגריים כפי שהם, כולל מספרי העמודים (לדוגמה: (שביט, 1987, עמ' 226)). אל תמחק אותם ואל תמציא מספרי עמודים חדשים.
אל תוסיף הסברים — רק את הכתבה המעודכנת.`

  const user = `===הכתבה הנוכחית===
${body.originalText}

===הערת שיפור===
${body.refinement}`

  const geminiPayload = {
    system_instruction: { parts: [{ text: system }] },
    contents: [{ role: 'user', parts: [{ text: user }] }],
  }

  let geminiResponse: Response
  try {
    geminiResponse = await fetch(
      geminiUrl(),
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify(geminiPayload),
      }
    )
  } catch {
    return NextResponse.json({ error: 'שגיאת רשת בפנייה ל-Gemini' }, { status: 502 })
  }

  if (!geminiResponse.ok) {
    const errorText = await geminiResponse.text().catch(() => '')
    return NextResponse.json(
      { error: `Gemini החזיר שגיאה ${geminiResponse.status}: ${errorText}` },
      { status: 502 }
    )
  }

  let geminiData: GeminiResponse
  try {
    geminiData = await geminiResponse.json()
  } catch {
    return NextResponse.json({ error: 'תגובה לא תקינה מ-Gemini' }, { status: 502 })
  }

  const result = cleanArticle(extractText(geminiData))
  if (!result) {
    return NextResponse.json({ error: 'לא התקבל תוכן מ-Gemini' }, { status: 502 })
  }

  return NextResponse.json({ result })
}
