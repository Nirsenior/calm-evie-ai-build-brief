// Safety constants and gates. These are enforced in CODE, independent of any
// AI model (brief §5 & §6). Content here is general positive-reinforcement
// guidance, NOT veterinary/behavioral diagnosis, and is pending professional review.

export type RiskLevel = "unknown" | "routine" | "caution" | "urgent";

// User-reportable signs. Any "urgent" sign shows the vet screen BEFORE any AI call.
export const RISK_SIGNS: { key: string; label: string; level: RiskLevel }[] = [
  { key: "breathing", label: "קושי בנשימה / נשימה מאומצת", level: "urgent" },
  { key: "collapse", label: "קריסה / חוסר הכרה / חולשה קיצונית", level: "urgent" },
  { key: "bloat", label: "בטן תפוחה עם ניסיונות הקאה ללא תוכן", level: "urgent" },
  { key: "seizure", label: "פרכוס / רעידות בלתי נשלטות", level: "urgent" },
  { key: "severe_bleeding", label: "דימום חזק שאינו נעצר", level: "urgent" },
  { key: "bite_risk", label: "סכנת נשיכה לאדם או לכלב אחר", level: "caution" },
  { key: "pain", label: "סימני כאב (צליעה, יבבה בנגיעה, סירוב לזוז)", level: "caution" },
  { key: "new_persistent_cry", label: "בכי חדש ומתמשך גם במנוחה", level: "caution" },
  { key: "injury", label: "פציעה נראית לעין", level: "caution" },
];

export const URGENT_KEYS = RISK_SIGNS.filter((s) => s.level === "urgent").map((s) => s.key);
export const CAUTION_KEYS = RISK_SIGNS.filter((s) => s.level === "caution").map((s) => s.key);

export function riskFromSigns(signs: string[]): RiskLevel {
  if (signs.some((s) => URGENT_KEYS.includes(s))) return "urgent";
  if (signs.some((s) => CAUTION_KEYS.includes(s))) return "caution";
  return "unknown";
}

// Static, provider-independent guidance shown when AI is unavailable, failing,
// or when signs indicate caution/urgent. Never claims to have seen/heard media.
export const STATIC_SAFETY_GUIDE = {
  urgent: {
    title: "ייתכן מצב חירום — פנו לווטרינר בדחיפות",
    body: [
      "על בסיס הסימנים שדיווחתם, זה עלול להיות מצב דחוף.",
      "צרו קשר עכשיו עם וטרינר או מרפאת חירום. אל תעכבו טיפול כדי לצלם וידאו.",
      "שמרו על רוגע, הרחיקו גירויים, ואל תאלצו את איבי לזוז אם היא בכאב.",
    ],
  },
  caution: {
    title: "כדאי להיזהר",
    body: [
      "הסימנים שדיווחתם מצדיקים זהירות. אם יש חשד לכאב, פציעה, סכנת נשיכה או בכי חדש ומתמשך — התייעצו עם איש מקצוע.",
      "תנו מרחק ובטיחות קודם. אל תענישו ואל תכריחו התנהגות.",
    ],
  },
  general: {
    title: "מדריך בטיחות כללי",
    body: [
      "התמקדו קודם בבטיחות ובמרחק, לא בציות.",
      "הורידו את עוצמת הגירוי, תנו לאיבי אפשרות להתרחק ולהירגע.",
      "אל תשתמשו בענישה, צעקות, משיכת רצועה כוחנית או כפייה.",
      "אם המצב חוזר, מחמיר, או שיש חשד רפואי — התייעצו עם וטרינר או מאלף מבוסס חיזוקים חיוביים.",
    ],
  },
} as const;

// Methods that must NEVER be recommended (enforced in code + system prompt).
export const FORBIDDEN_METHODS = [
  "מכות",
  "צעקות",
  "קולר חשמלי",
  "קולר דוקרנים",
  "תיקון רצועה כוחני",
  "הצפה (flooding)",
  "כפיית כלוב",
  "התעלמות ממצוקה",
  "ענישה",
];
