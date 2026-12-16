export const password = {
  rulesTitle: "The new password needs",
  rules: {
    length: "8 to 20 characters",
    lower: "a small letter (a–z)",
    upper: "a capital letter (A–Z)",
    digit: "a number (0–9)",
    special: "a symbol, like ! @ # or ?",
  },
  ruleMet: "Done",
  ruleNotMet: "Not yet",
  current: "Current password",
  new: "New password",
  confirm: "Type the new password again",
  errors: {
    currentRequired: "Enter your current password.",
    newRequired: "Enter a new password.",
    rules: "The new password does not meet every rule in the list.",
    sameAsCurrent: "Choose a password that is different from your current one.",
    confirmRequired: "Type the new password again.",
    mismatch: "The two passwords are not the same.",
  },
} as const;
