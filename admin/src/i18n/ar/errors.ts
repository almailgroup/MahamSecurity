import type { Dictionary } from "../types";

export const errors: Dictionary["errors"] = {
  permission: "ليست لديك صلاحية للقيام بذلك.",
  sessionEnded: "انتهت جلستك. يرجى تسجيل الدخول مرة أخرى.",
  network: "تعذّر الوصول إلى خادم مهام الآن. تحقّق من اتصالك وحاول مرة أخرى.",
  checkFields: "راجع الحقول المحددة وحاول مرة أخرى.",
  needsUpdate: "يحتاج هذا إلى آخر تحديث لخادم مهام، وسيعمل بعد تحديث الخادم.",
};
