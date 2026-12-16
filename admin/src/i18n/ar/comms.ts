import type { Dictionary } from "../types";

export const comms: Dictionary["comms"] = {
  live: {
    off: "التحديثات المباشرة متوقفة. تظهر الرسائل الجديدة عند التحديث.",
    refresh: "تحديث",
  },
  export: {
    excel: "تنزيل ملف Excel",
    pdf: "تنزيل ملف PDF",
    done: "جارٍ تنزيل {name}.",
  },
  files: {
    attach: "إضافة ملفات",
    picked: "الملفات المراد إرسالها",
    uploading: "جارٍ الرفع…",
    ready: "جاهز للإرسال",
    failed: "تعذّر الرفع. احذف الملف وأضفه مرة أخرى.",
    remove: "حذف {name}",
    tooMany: "يمكنك إضافة {count} ملفات كحد أقصى.",
    wrongType: "لا يمكن إرسال {name}. استخدم صورة أو فيديو أو رسالة صوتية أو ملف PDF أو Word.",
    tooBig: "حجم {name} كبير جدًا. الحد لهذا النوع من الملفات {size} ميغابايت.",
    waitForUpload: "انتظر حتى ينتهي رفع الملفات.",
    removeFailed: "احذف الملفات التي تعذّر رفعها، ثم أرسل.",
    supportLimits: "حتى 5 ملفات: صور (JPG وPNG وWebP) حتى 5 ميغابايت، وفيديو وملفات PDF وWord حتى 30 ميغابايت.",
    chatLimits: "حتى 5 ملفات: صور حتى 5 ميغابايت، ورسائل صوتية حتى 15 ميغابايت، وفيديو وملفات PDF وWord حتى 30 ميغابايت.",
    notesLimits: "حتى 5 ملفات: صور (JPG وPNG وWebP) أو PDF، بحد أقصى 5 ميغابايت لكل ملف.",
  },
  media: {
    openImage: "فتح الصورة {name}",
    downloadImage: "تنزيل الصورة",
    download: "تنزيل {name}",
    voice: "رسالة صوتية",
    play: "تشغيل {name}",
  },
  map: {
    place: "الموقع",
    google: "فتح في خرائط Google",
    osm: "فتح في OpenStreetMap",
  },
  emoji: {
    button: "رموز تعبيرية",
    label: "اختر رمزًا تعبيريًا",
  },
};
