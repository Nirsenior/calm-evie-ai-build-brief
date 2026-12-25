// Shared display labels (Hebrew) for options used across onboarding / SOS / UI.

export const NEED_OPTIONS: { key: string; label: string }[] = [
  { key: "whining", label: "צפצופים / יללות" },
  { key: "crate_unrest", label: "נביחות / אי-שקט בכלוב" },
  { key: "guests_rest", label: "קושי במנוחה כשיש אורחים" },
  { key: "guests_jump", label: "קפיצות על אורחים" },
  { key: "reactivity_balls_bikes", label: "תגובתיות לכדורים / אופניים" },
  { key: "leash_bite", label: "משיכה / נשיכה של הרצועה" },
  { key: "toy_release", label: "קושי בשחרור צעצוע וחזרה" },
];

export const SITUATION_OPTIONS: { key: string; label: string }[] = [
  { key: "home_rest", label: "מנוחה בבית" },
  { key: "guests", label: "אורחים" },
  { key: "crate", label: "כלוב / שהייה לבד" },
  { key: "walk", label: "טיולים" },
  { key: "play", label: "אחרי משחק" },
];

export const TRIED_OPTIONS: { key: string; label: string }[] = [
  { key: "treats", label: "פינוקים ותגמול" },
  { key: "commands", label: "פקודות" },
  { key: "ignore", label: "התעלמות" },
  { key: "trainer", label: "מאלף/ת" },
  { key: "nothing", label: "עדיין כלום" },
];

export const TRIGGER_OPTIONS: { key: string; label: string }[] = [
  { key: "play_ended", label: "משחק הסתיים" },
  { key: "guests", label: "אורחים" },
  { key: "crate", label: "כלוב" },
  { key: "noise", label: "רעש" },
  { key: "walk", label: "טיול" },
  { key: "none", label: "אין טריגר ידוע" },
  { key: "other", label: "אחר" },
];

export const OUTCOME_LABELS: Record<string, string> = {
  success: "הצליח",
  hard: "היה קשה",
  stopped: "נעצר / דילגנו",
  not_measured: "לא נמדד",
};

export const INCIDENT_OUTCOME_LABELS: Record<string, string> = {
  calmed: "נרגעה",
  still_hard: "עדיין קשה",
  worsened: "החמיר",
  not_measured: "לא מדדנו",
};
