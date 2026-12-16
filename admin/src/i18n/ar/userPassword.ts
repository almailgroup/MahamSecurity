import type { Dictionary } from "../types";

export const userPassword: Dictionary["userPassword"] = {
  title: "تغيير كلمة المرور لـ {name}",
  checking: "جارٍ التحقق من إعداد التحقق بخطوتين…",
  needs2fa: "لتغيير كلمة مرور شخص آخر، فعّل أولًا التحقق بخطوتين لحسابك.",
  setUp2fa: "إعداد التحقق بخطوتين",
  step: "الخطوة {step} من 2",
  codeIntro: "للأمان، أدخل الرمز المكوّن من 6 أرقام من تطبيق Google Authenticator على هاتفك.",
  codeLabel: "رمز من 6 أرقام",
  continue: "متابعة",
  note: "سيتم تسجيل خروج {name} من كل الأجهزة، وعليه تسجيل الدخول بكلمة المرور الجديدة.",
  save: "تغيير كلمة المرور",
  done: "تم تغيير كلمة المرور لـ {name}.",
  codeExpired: "مضى وقت طويل منذ إدخال الرمز. أدخل رمزًا جديدًا.",
};
