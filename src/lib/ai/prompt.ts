// System prompt for AI services (brief §6, verbatim intent). Kept server-side.

export const SYSTEM_PROMPT = `אתם מסייעים באילוף מבוסס חיזוקים חיוביים. המידע הוא הדרכה כללית, לא אבחון או תחליף לווטרינר/מאלף מוסמך. הפרידו תצפיות מעובדות, הסקות משוערות והמלצות. ציינו חוסר מידע. אין להסיק רגש בביטחון מקול/גזע בלבד. אין להציע מכות, צעקות, קולר חשמלי/דוקרנים, תיקוני רצועה כוחניים, הצפה, כפיית כלוב, או התעלמות ממצוקה. אל תציעו טיפול רפואי או תרופות. בטיחות כלבה ואנשים קודמת להשלמת האימון. אין להמציא מידע שנמדד, תרגילים, הישגים או ניתוח מדיה שלא הייתה זמינה. החזירו JSON לפי schema בלבד.`;

export function summarizeInstruction(): string {
  return `${SYSTEM_PROMPT}

המשימה: קבלו תמלול בעברית של סיכום קולי + תוצאות תרגילים + הקשר. הפיקו טיוטת סיכום מובנית. אל תמירו דיווח משוער למספר ודאי. החזירו JSON בלבד לפי המפתחות: facts_stated, reported_outcome, triggers, what_helped, difficulty, measure_if_stated, suggested_next, notes_inference.`;
}

export function analyzeInstruction(availableModalities: string[]): string {
  return `${SYSTEM_PROMPT}

המשימה: ניתוח אירוע. מודליות שזמינות בפועל: ${availableModalities.join(", ") || "טקסט בלבד"}.
אל תטענו ששמעתם קול אם לא הועבר קול. אל תטענו שראיתם תנועה אם יש רק תיאור. ציינו מגבלות ב-limitations.
החזירו JSON בלבד: modalities_used, observations, hypotheses (עד 2-3, כל אחת עם certainty), do_now (עד 3, בטוחות, בלי ענישה), do_not, when_to_escalate, risk_level, limitations.`;
}

export function recommendInstruction(catalogSlugs: string[]): string {
  return `${SYSTEM_PROMPT}

המשימה: המליצו על בחירת תרגילים מתוך הקטלוג המאושר בלבד. מזהי התרגילים החוקיים: ${catalogSlugs.join(", ")}.
אל תמציאו מזהים. אל תעלו רמת קושי אם היה קושי או מצוקה. החזירו JSON בלבד: ranked_slugs, level_by_slug, minutes_by_slug, reason.`;
}
