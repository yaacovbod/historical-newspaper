import { NextRequest, NextResponse } from 'next/server'
import { auth, currentUser } from '@clerk/nextjs/server'
import type { FormData } from '@/lib/types'
import { buildNewsPrompt, buildSecondaryPrompt, buildEditorialPrompt } from '@/lib/prompts'
import { redis } from '@/lib/redis'
import { geminiUrl, extractText, type GeminiResponse } from '@/lib/gemini'
import { cleanArticle } from '@/lib/clean-article'
import { validateFormData } from '@/lib/limits'
import { isRefusal, REFUSAL_MESSAGE } from '@/lib/refusal'

const MAX_ARTICLES = 5
const ADMIN_EMAIL = 'yaacovbod@gmail.com'

export async function POST(request: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    return NextResponse.json({ error: 'GEMINI_API_KEY לא מוגדר' }, { status: 500 })
  }

  const { userId } = await auth()
  if (!userId) return NextResponse.json({ error: 'לא מחובר' }, { status: 401 })

  const clerkUser = await currentUser()
  const isAdmin = clerkUser?.emailAddresses.some(e => e.emailAddress === ADMIN_EMAIL)

  if (!isAdmin) {
    const countRaw = await redis.get(`articles_count:${userId}`)
    const count = countRaw ? parseInt(String(countRaw), 10) : 0
    if (count >= MAX_ARTICLES) {
      return NextResponse.json(
        { error: 'הגעת למכסת הכתבות המקסימלית (5 כתבות). פנה למורה.' },
        { status: 403 }
      )
    }
  }

  let body: FormData
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'בקשה לא תקינה' }, { status: 400 })
  }

  const validationError = validateFormData(body)
  if (validationError) {
    return NextResponse.json({ error: validationError }, { status: 400 })
  }

  if (body.articleType === 'secondary' && body.subGenre === 'opinion' && !body.stance?.trim()) {
    return NextResponse.json({ error: 'במאמר דעה יש לכתוב את העמדה שלכם' }, { status: 400 })
  }

  let system: string
  let user: string

  try {
    if (body.articleType === 'news') {
      ;({ system, user } = buildNewsPrompt(body))
    } else if (body.articleType === 'secondary') {
      ;({ system, user } = buildSecondaryPrompt(body))
    } else if (body.articleType === 'editorial') {
      ;({ system, user } = buildEditorialPrompt(body))
    } else {
      return NextResponse.json({ error: 'סוג כתבה לא מוכר' }, { status: 400 })
    }
  } catch {
    return NextResponse.json({ error: 'שגיאה בבניית הפרומפט' }, { status: 500 })
  }

  const geminiPayload = {
    system_instruction: { parts: [{ text: system }] },
    contents: [{ role: 'user', parts: [{ text: user }] }],
  }

  const MAX_RETRIES = 3
  const RETRY_DELAY_MS = 2000

  let geminiResponse: Response | null = null
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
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
      if (attempt === MAX_RETRIES) {
        return NextResponse.json({ error: 'שגיאת רשת בפנייה ל-Gemini' }, { status: 502 })
      }
      await new Promise(r => setTimeout(r, RETRY_DELAY_MS * attempt))
      continue
    }

    if (geminiResponse.status === 503 && attempt < MAX_RETRIES) {
      await new Promise(r => setTimeout(r, RETRY_DELAY_MS * attempt))
      continue
    }

    break
  }

  if (!geminiResponse!.ok) {
    const errorText = await geminiResponse!.text().catch(() => '')
    return NextResponse.json(
      { error: `Gemini החזיר שגיאה ${geminiResponse!.status}: ${errorText}` },
      { status: 502 }
    )
  }

  let geminiData: GeminiResponse
  try {
    geminiData = await geminiResponse!.json()
  } catch {
    return NextResponse.json({ error: 'תגובה לא תקינה מ-Gemini' }, { status: 502 })
  }

  const result = cleanArticle(extractText(geminiData))
  if (!result) {
    return NextResponse.json({ error: 'לא התקבל תוכן מ-Gemini' }, { status: 502 })
  }

  // סירוב של המודל לא נספר במכסה ולא נשמר (הדף שומר רק תשובה מוצלחת)
  if (isRefusal(result)) {
    return NextResponse.json({ error: REFUSAL_MESSAGE }, { status: 422 })
  }

  if (!isAdmin) {
    await redis.incr(`articles_count:${userId}`)
  }

  return NextResponse.json({ result })
}
