import type { Dictionary } from "../types";

export const auth: Dictionary["auth"] = {
  heading: "تسجيل الدخول",
  intro: "استخدم البريد الإلكتروني وكلمة المرور الخاصين بحساب الإدارة.",
  email: "البريد الإلكتروني",
  password: "كلمة المرور",
  signIn: "تسجيل الدخول",
  forgotPassword: "نسيت كلمة المرور؟",
  notConnected: "بياناتك تبدو صحيحة. سيعمل تسجيل الدخول بعد التحديث القادم.",
  language: "اللغة",
  errors: {
    emailRequired: "أدخل بريدك الإلكتروني.",
    emailInvalid: "أدخل بريدًا إلكترونيًا صحيحًا، مثل name@example.com.",
    passwordRequired: "أدخل كلمة المرور.",
  },
};
