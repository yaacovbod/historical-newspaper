// ניקוי עיצוב בקוד במקום לבקש מהמודל לבדוק אותו (חוסך טוקני חשיבה ופועל בוודאות):
// מסיר סימני רשימה בתחילת שורה וכוכביות בודדות, ומשאיר את הדגשות ה-Bold (**...**)
export function cleanArticle(text: string): string {
  return text
    .split('\n')
    .map(line => line.replace(/^(\s*)(?:[-*•]|\d{1,2}[.)])\s+/, '$1'))
    .join('\n')
    .replace(/(?<!\*)\*(?!\*)/g, '')
}
