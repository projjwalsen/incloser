export type SafetyReportCategory =
  | "child_safety"
  | "harassment"
  | "harmful_content"
  | "fake_account"
  | "other";

export const SAFETY_REPORT_CATEGORIES: {
  value: SafetyReportCategory;
  label: string;
  hint: string;
}[] = [
  {
    value: "child_safety",
    label: "Child safety concern",
    hint: "Suspected child sexual abuse or exploitation (CSAE)",
  },
  {
    value: "harassment",
    label: "Harassment or bullying",
    hint: "Threats, intimidation, or repeated unwanted contact",
  },
  {
    value: "harmful_content",
    label: "Inappropriate or harmful content",
    hint: "Content that may harm others or violates community rules",
  },
  {
    value: "fake_account",
    label: "Fake or suspicious account",
    hint: "Impersonation, scams, or misleading profiles",
  },
  {
    value: "other",
    label: "Other safety concern",
    hint: "Any other issue affecting safety on InCloser",
  },
];