import type { Dictionary } from "../types";

export const password: Dictionary["password"] = {
  rulesTitle: "كلمة المرور الجديدة تحتاج إلى",
  rules: {
    length: "من 8 إلى 20 حرفًا",
    lower: "حرف إنجليزي صغير (a–z)",
    upper: "حرف إنجليزي كبير (A–Z)",
    digit: "رقم (0–9)",
    special: "رمز، مثل ! @ # أو ?",
  },
  ruleMet: "تم",
  ruleNotMet: "لم يتحقق بعد",
  current: "كلمة المرور الحالية",
  new: "كلمة المرور الجديدة",
  confirm: "اكتب كلمة المرور الجديدة مرة أخرى",
  errors: {
    currentRequired: "أدخل كلمة المرور الحالية.",
    newRequired: "أدخل كلمة مرور جديدة.",
    rules: "كلمة المرور الجديدة لا تحقق كل الشروط في القائمة.",
    sameAsCurrent: "اختر كلمة مرور مختلفة عن كلمة المرور الحالية.",
    confirmRequired: "اكتب كلمة المرور الجديدة مرة أخرى.",
    mismatch: "كلمتا المرور غير متطابقتين.",
  },
};
