// Exercise catalog — ORIGINAL positive-reinforcement content, versioned.
// reviewStatus is "needs_review": this is general guidance, NOT certified by a
// trainer/vet. Do not distribute for responsible use before professional review
// (brief §5, §11). No fabricated certification.

export type CatalogExercise = {
  slug: string;
  category: TrackKey;
  title: string;
  goalOneLine: string;
  level: number; // 1 = easiest
  estMinutes: number;
  props: string[];
  steps: string[];
  successCriteria: string;
  stopCriteria: string;
  prerequisites: string[];
  source?: string;
};

export type TrackKey =
  | "settle"
  | "arousal"
  | "calm_activity"
  | "guests"
  | "reactivity"
  | "toy_release";

export const TRACKS: { key: TrackKey; label: string; mvp: "core" | "basic" | "extension"; measure: string }[] = [
  { key: "settle", label: "רגיעה על מיטה/מזרן", mvp: "core", measure: "משך ומספר רגעי נינוחות מרצון" },
  { key: "arousal", label: "וויסות סביב תסכול וצפצופים", mvp: "core", measure: "נסיבות וזמן התאוששות מדווח" },
  { key: "calm_activity", label: "פעילות רגועה, הרחה ומנוחה", mvp: "core", measure: "ביצוע ונינוחות לאחריה" },
  { key: "guests", label: "תגובה לאורחים / שהייה עצמאית", mvp: "basic", measure: "רמת מתח והתאוששות" },
  { key: "reactivity", label: "תגובתיות לכדורים / אופניים / רצועה", mvp: "basic", measure: "מרחק נוח אם ידוע, תגובה/התאוששות" },
  { key: "toy_release", label: "שחרור צעצוע וחזרה", mvp: "extension", measure: "ניסיונות בהקשר בטוח" },
];

export const GOAL_LABELS: Record<string, string> = {
  settle: "רגיעה מרצון בבית",
  arousal: "ניהול עוררות וצפצופים",
  calm_activity: "פעילות רגועה ומנוחה",
  guests: "רוגע עם אורחים",
  reactivity: "התמודדות עם טריגרים (מרחק בטוח)",
  toy_release: "שחרור צעצוע וחזרה",
};

export const CATALOG: CatalogExercise[] = [
  // ----------------------------- settle -----------------------------
  {
    slug: "settle-near-mat-l1",
    category: "settle",
    title: "רגיעה ליד המיטה",
    goalOneLine: "לבנות אסוציאציה חיובית למיטה בלי לכפות שהייה.",
    level: 1,
    estMinutes: 5,
    props: ["מיטה/מזרן", "חלק מהאוכל הרגיל"],
    steps: [
      "שבו במקום רגוע כשהמיטה נגישה, בלי לכפות על איבי להישאר.",
      "אם איבי ניגשת או שוכבת מרצונה והגוף שלה נינוח, הניחו חתיכת מזון קטנה לידה בשקט.",
      "שמרו על סשן קצר וסיימו לפני עלייה ברורה במתח.",
    ],
    successCriteria: "רגע של רגיעה מרצון, גם אם קצר. לא חובה להישאר חמש דקות.",
    stopCriteria: "אם ניכר מתח עולה, אי-נוחות או סירוב — הפחיתו דרישה/גירוי או עצרו.",
    prerequisites: [],
    source: "עקרונות לימוד רוגע (R+)",
  },
  {
    slug: "settle-duration-l2",
    category: "settle",
    title: "להאריך רגע רגיעה",
    goalOneLine: "לעודד שכיבה רגועה מעט ארוכה יותר מרצון.",
    level: 2,
    estMinutes: 6,
    props: ["מיטה/מזרן", "חלק מהאוכל הרגיל"],
    steps: [
      "כשאיבי שוכבת רגועה על המיטה, תגמלו בשקט כל כמה שניות של נינוחות.",
      "האריכו בהדרגה את הזמן בין התגמולים אם היא נשארת רפויה.",
      "סיימו בזמן שהיא עדיין רגועה, לפני שמשתעממת או קמה.",
    ],
    successCriteria: "שכיבה רגועה רציפה מעט ארוכה יותר מהבסיס, מרצון.",
    stopCriteria: "אם קמה שוב ושוב או מגלה חוסר מנוחה — חזרו לרמה 1.",
    prerequisites: ["settle-near-mat-l1"],
  },
  {
    slug: "settle-with-mild-distraction-l3",
    category: "settle",
    title: "רגיעה עם הסחה עדינה",
    goalOneLine: "לשמר רוגע כשקורה משהו קטן ברקע.",
    level: 3,
    estMinutes: 7,
    props: ["מיטה/מזרן", "חלק מהאוכל הרגיל"],
    steps: [
      "כשאיבי רגועה על המיטה, הוסיפו הסחה קטנה מאוד (קימה שקטה שלכם, רעש עדין).",
      "אם היא נשארת רגועה, תגמלו. אם קמה, המתינו בלי לדרבן ותגמלו כשתירגע שוב.",
      "עלו בעוצמת ההסחה רק אם הרוגע נשמר בקלות.",
    ],
    successCriteria: "נשארת רגועה או חוזרת לרוגע מהר אחרי הסחה קטנה.",
    stopCriteria: "אם ההסחה גורמת לעוררות ברורה — הורידו עוצמה או עצרו.",
    prerequisites: ["settle-duration-l2"],
  },

  // ----------------------------- arousal -----------------------------
  {
    slug: "arousal-sprinkle-calm-l1",
    category: "arousal",
    title: "פיזור מזון להרגעה",
    goalOneLine: "להוריד עוררות דרך חיפוש והרחה רגועה.",
    level: 1,
    estMinutes: 5,
    props: ["חלק מהאוכל הרגיל", "משטח בטוח"],
    steps: [
      "פזרו כמה פירורי מזון על הרצפה או על שטיח הרחה במקום שקט.",
      "תנו לאיבי לחפש בקצב שלה, בלי למהר אותה.",
      "שימו לב אם הנשימה והגוף נרגעים במהלך החיפוש.",
    ],
    successCriteria: "ירידה הדרגתית בקצב ובעוררות במהלך החיפוש.",
    stopCriteria: "אם מתוסכלת מאוד או נובחת על המזון — הקלו (פחות פירורים, שטח קטן).",
    prerequisites: [],
  },
  {
    slug: "arousal-pause-breather-l2",
    category: "arousal",
    title: "פסק זמן לנשום",
    goalOneLine: "ללמד הפוגה קצרה אחרי רגע מלהיב.",
    level: 2,
    estMinutes: 5,
    props: ["חלק מהאוכל הרגיל"],
    steps: [
      "אחרי רגע קטן ומלהיב (לא טריגר חזק), עצרו את הפעילות ועמדו בשקט.",
      "חכו בלי לדבר. ברגע שאיבי מורידה הילוך — צעד אחורה, ישיבה או נשיפה — תגמלו בשקט.",
      "חזרו 2-3 פעמים לכל היותר וסיימו ברוגע.",
    ],
    successCriteria: "הורדת הילוך מרצון אחרי ריגוש קטן.",
    stopCriteria: "אם העוררות רק עולה — אל תחזרו, עברו לפעילות רגועה.",
    prerequisites: ["arousal-sprinkle-calm-l1"],
  },
  {
    slug: "arousal-whining-wait-l2",
    category: "arousal",
    title: "המתנה רגועה סביב צפצוף",
    goalOneLine: "לחזק רגעי שקט קצרים במקום צפצוף, בלי ענישה.",
    level: 2,
    estMinutes: 6,
    props: ["חלק מהאוכל הרגיל"],
    steps: [
      "בסיטואציה קלה שבה איבי נוטה לצפצף מעט, המתינו בשקט.",
      "ברגע קצר של שקט או הורדת מתח — תגמלו מיד בשקט.",
      "אל תחכו לשקט ממושך בהתחלה; חזקו רגעים קטנים.",
    ],
    successCriteria: "רגעי שקט קצרים הופכים שכיחים יותר בסיטואציה קלה.",
    stopCriteria: "אם הצפצוף נובע ממצוקה אמיתית — אל תתעלמו, תנו מרחק ועזרה.",
    prerequisites: ["arousal-sprinkle-calm-l1"],
  },

  // ----------------------------- calm_activity -----------------------------
  {
    slug: "calm-sniff-walk-l1",
    category: "calm_activity",
    title: "טיול הרחה רגוע",
    goalOneLine: "לאפשר הרחה חופשית כפעילות מרגיעה.",
    level: 1,
    estMinutes: 10,
    props: ["רצועה ארוכה אם בטוח"],
    steps: [
      "בחרו מסלול שקט ומוכר ללא טריגרים ידועים.",
      "תנו לאיבי להריח בקצב שלה, בלי למשוך ובלי למהר.",
      "סיימו בזמן שהיא עדיין רגועה ומרוצה.",
    ],
    successCriteria: "הרחה חופשית ונינוחות ניכרת לאחריה.",
    stopCriteria: "אם מופיע טריגר — הגדילו מרחק או קצרו את הטיול.",
    prerequisites: [],
  },
  {
    slug: "calm-chew-rest-l1",
    category: "calm_activity",
    title: "לעיסה רגועה ומנוחה",
    goalOneLine: "לעודד מנוחה דרך פעילות לעיסה מתאימה.",
    level: 1,
    estMinutes: 10,
    props: ["פריט לעיסה מתאים ובטוח"],
    steps: [
      "הציעו פריט לעיסה מתאים במקום שקט ונוח.",
      "תנו לאיבי ללעוס במנוחה, בלי להפריע.",
      "שימו לב אם אחרי הלעיסה היא נרגעת ושוכבת.",
    ],
    successCriteria: "מעבר למנוחה רגועה אחרי הלעיסה.",
    stopCriteria: "אם יש שמירה על המשאב או מתח — תנו מרחק, אל תתעמתו.",
    prerequisites: [],
  },

  // ----------------------------- guests (safe basic) -----------------------------
  {
    slug: "guests-distance-calm-l1",
    category: "guests",
    title: "רוגע ממרחק מאורחים",
    goalOneLine: "לתרגל שקט במרחק נוח מאורח, בלי כפיית כלוב.",
    level: 1,
    estMinutes: 7,
    props: ["מיטה/מקום מוגדר", "חלק מהאוכל הרגיל"],
    steps: [
      "כשיש אורח רגוע, אפשרו לאיבי להישאר במרחק נוח שבו היא יכולה להירגע.",
      "תגמלו בשקט רגעים של רוגע והתבוננות רגועה.",
      "אל תכניסו אותה בכוח לכלוב ואל תאלצו קרבה לאורח.",
    ],
    successCriteria: "יכולת להישאר רגועה ממרחק, גם לזמן קצר.",
    stopCriteria: "אם מתח עולה — הגדילו מרחק או הוציאו אותה למרחב שקט.",
    prerequisites: [],
  },

  // ----------------------------- reactivity (safe distance only) -----------------------------
  {
    slug: "reactivity-distance-baseline-l1",
    category: "reactivity",
    title: "מרחק בטוח מטריגר",
    goalOneLine: "למצוא מרחק שבו איבי נשארת מתחת לסף, בלי להציף.",
    level: 1,
    estMinutes: 7,
    props: ["רצועה", "חלק מהאוכל הרגיל"],
    steps: [
      "אתרו מראש מרחק שבו הטריגר (כדור/אופניים) קיים אך איבי עדיין רגועה ויכולה לאכול.",
      "אל תתקרבו לטריגר. תגמלו מבט רגוע והורדת מתח מהמרחק הזה בלבד.",
      "סיימו לפני כל סימן של עלייה בעוררות. לא מייצרים טריגרים לצורך אימון.",
    ],
    successCriteria: "נשארת מתחת לסף ומסוגלת לאכול/להתפנות מהטריגר מהמרחק.",
    stopCriteria: "אם נועצת מבט, נמתחת או מסרבת לאכול — הגדילו מרחק מיד או עצרו.",
    prerequisites: [],
  },

  // ----------------------------- toy_release (extension) -----------------------------
  {
    slug: "toy-trade-l1",
    category: "toy_release",
    title: "החלפה הוגנת של צעצוע",
    goalOneLine: "לבנות שחרור צעצוע דרך החלפה חיובית, בלי כפייה.",
    level: 1,
    estMinutes: 6,
    props: ["שני צעצועים דומים או מזל\"ט", "חלק מהאוכל הרגיל"],
    steps: [
      "כשאיבי מחזיקה צעצוע, הציעו החלפה שווה (צעצוע אחר או מזון).",
      "ברגע שהיא משחררת מרצון — תנו את התמורה ותגמלו.",
      "אל תמשכו את הצעצוע מהפה ואל תרדפו אחריה.",
    ],
    successCriteria: "שחרור מרצון תמורת החלפה, בהקשר רגוע ובטוח.",
    stopCriteria: "אם יש שמירת משאב או מתח — עצרו ותנו מרחק, התייעצו עם מקצוען.",
    prerequisites: [],
  },
];

export function catalogBySlug(slug: string): CatalogExercise | undefined {
  return CATALOG.find((e) => e.slug === slug);
}
