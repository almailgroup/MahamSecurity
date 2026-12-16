/**
 * News, announcements, policies, policy templates, company role templates, sent notifications and
 * emails, website pages and incident types (batch W4) for the practice server. Fictional Kuwait
 * content; long English and Arabic titles on purpose. Shapes follow the backend models.
 */

const FAHAD = "65f0a1b2c3d4e5f607182901";
const NOURA = "65f0a1b2c3d4e5f607182902";

const oid = (prefix, n) => `${prefix}${"0".repeat(20 - prefix.length)}${n.toString(16).padStart(4, "0")}`;
const at = (daysAgo, hour = 9) => new Date(Date.UTC(2026, 11, 15 - daysAgo, hour, 15)).toISOString();

/* ---------------------------------------------------------------------------------------------- */
/* Company role templates (GET /role/role-templates, GET /send-notification/roles)                */
/* ---------------------------------------------------------------------------------------------- */

const roleTemplates = [
  ["CEO", "CEO"],
  ["HR", "HR"],
  ["FINANCE", "Finance"],
  ["OPERATIONS_MANAGER", "Operations Manager"],
  ["GENERAL_MANAGER", "General Manager"],
  ["SUPERVISOR", "Supervisor"],
  ["TECHNICAL_TEAM", "Technical Team"],
  ["ENGINEERING_TEAM", "Engineering Team"],
  ["OTHERS", "Others"],
].map(([roleCode, defaultName], index) => ({ _id: oid("6b08", index + 1), roleCode, defaultName, status: 1 }));

/* ---------------------------------------------------------------------------------------------- */
/* News, announcements, policies                                                                  */
/* ---------------------------------------------------------------------------------------------- */

const topics = [
  {
    en: "New guard uniforms arrive at all Kuwait City sites before the National Day celebrations next month",
    ar: "وصول الزي الجديد للحراس إلى جميع مواقع مدينة الكويت قبل احتفالات العيد الوطني في الشهر القادم",
    hi: "नई वर्दी सभी साइटों पर पहुंची",
    ur: "نئی وردیاں تمام سائٹس پر پہنچ گئیں",
  },
  { en: "Ramadan working hours", ar: "ساعات العمل في رمضان", hi: "रमज़ान के कार्य घंटे", ur: "رمضان کے اوقات کار" },
  { en: "Fire drill at Salmiya towers", ar: "تمرين إخلاء في أبراج السالمية", hi: "सालमिया में फायर ड्रिल", ur: "سالمیہ میں فائر ڈرل" },
  { en: "Heat safety: water breaks every hour", ar: "السلامة من الحر: استراحة ماء كل ساعة", hi: "गर्मी से सुरक्षा", ur: "گرمی سے حفاظت" },
  { en: "App update: faster check-in", ar: "تحديث التطبيق: تسجيل حضور أسرع", hi: "ऐप अपडेट", ur: "ایپ اپ ڈیٹ" },
  { en: "First aid course in Hawalli", ar: "دورة إسعافات أولية في حولي", hi: "प्राथमिक चिकित्सा कोर्स", ur: "ابتدائی طبی امداد کا کورس" },
  { en: "Parking rules at The Avenues", ar: "قواعد المواقف في الأفنيوز", hi: "पार्किंग नियम", ur: "پارکنگ کے اصول" },
  { en: "Salary day moved to the 25th", ar: "نقل موعد صرف الرواتب إلى يوم 25", hi: "वेतन दिवस बदला", ur: "تنخواہ کا دن تبدیل" },
  { en: "Welcome to our new supervisors", ar: "مرحبًا بالمشرفين الجدد", hi: "नए पर्यवेक्षकों का स्वागत", ur: "نئے نگرانوں کا خیر مقدم" },
  { en: "Night shift radio check", ar: "فحص أجهزة الاتصال في الوردية الليلية", hi: "रात्रि शिफ्ट रेडियो जांच", ur: "رات کی شفٹ ریڈیو چیک" },
  { en: "Visitor badges at Kuwait Towers", ar: "بطاقات الزوار في أبراج الكويت", hi: "आगंतुक बैज", ur: "مہمان بیج" },
  { en: "Sandstorm warning for Thursday", ar: "تحذير من عاصفة رملية يوم الخميس", hi: "रेतीले तूफान की चेतावनी", ur: "ریتلے طوفان کی وارننگ" },
  { en: "Holiday schedule for Eid", ar: "جدول العطلات في العيد", hi: "ईद की छुट्टियां", ur: "عید کی چھٹیاں" },
];

const paragraphs = {
  en: (title) =>
    `<h2>${title}</h2><p>All teams in <strong>Kuwait City</strong>, Salmiya and Jahra should read this note before their next shift.</p><ul><li>Check in on time with the app.</li><li>Ask your supervisor if anything is unclear.</li></ul><p>More details: <a href="https://example.com/notes">example.com/notes</a>.</p>`,
  ar: (title) =>
    `<h2>${title}</h2><p>على جميع الفرق في <strong>مدينة الكويت</strong> والسالمية والجهراء قراءة هذه الملاحظة قبل الوردية القادمة.</p><ul><li>سجّل حضورك في الوقت المحدد عبر التطبيق.</li><li>اسأل مشرفك إذا كان هناك ما هو غير واضح.</li></ul>`,
  hi: (title) => `<p>${title}: कृपया अगली शिफ्ट से पहले यह नोट पढ़ें।</p>`,
  ur: (title) => `<p>${title}: براہ کرم اگلی شفٹ سے پہلے یہ نوٹ پڑھیں۔</p>`,
};

const AUDIENCE_TYPES = [3, 5, 8, 6];
const ROLE_SETS = [["all"], ["CEO", "HR"], [], ["OPERATIONS_MANAGER"], ["SUPERVISOR", "FINANCE", "TECHNICAL_TEAM"]];

function post(prefix, index, extra = {}) {
  const topic = topics[index % topics.length];
  const round = Math.floor(index / topics.length);
  const suffix = round ? ` (${round + 1})` : "";
  const targetType = AUDIENCE_TYPES[index % AUDIENCE_TYPES.length];
  const company = targetType === 3;
  const roles = company ? ROLE_SETS[index % ROLE_SETS.length] : [];
  const title = {
    en: `${topic.en}${suffix}`,
    ar: `${topic.ar}${suffix}`,
    hi: index % 5 === 4 ? "" : topic.hi,
    ur: index % 5 === 4 ? "" : topic.ur,
  };
  return {
    _id: oid(prefix, index + 1),
    title,
    description: {
      en: paragraphs.en(title.en),
      ar: paragraphs.ar(title.ar),
      hi: title.hi ? paragraphs.hi(title.hi) : "",
      ur: title.ur ? paragraphs.ur(title.ur) : "",
    },
    targetType,
    targetOwner: company ? index % 2 === 0 || roles.length === 0 : false,
    roleCodes: roles,
    status: index % 6 === 5 ? 2 : 1,
    createdBy: index % 4 === 3 ? NOURA : FAHAD,
    document: [],
    isDeleted: 0,
    createdAt: at(index * 2 + 1, 8 + (index % 9)),
    updatedAt: at(index * 2, 10),
    ...extra,
  };
}

const sampleDocs = [
  { name: "Uniform-guide.pdf", fileUrl: "document/1765000000000_3b5d5c3712955042212316173ccf37be.pdf", fileType: "application/pdf", fileSize: 248_000, thumbnail: "" },
  {
    name: "Site-map-Salmiya.png",
    fileUrl: "document/1765000000001_8c7dd922ad47494fc02c388e12c00eac.png",
    fileType: "image/png",
    fileSize: 1_400_000,
    thumbnail: "document/thumbnail/1765000000001_8c7dd922ad47494fc02c388e12c00eac.webp",
  },
];

const news = Array.from({ length: 28 }, (_, index) => post("6b10", index, index % 7 === 0 ? { document: sampleDocs } : {}));
const announcements = Array.from({ length: 26 }, (_, index) =>
  post("6b20", index + 3, index % 9 === 0 ? { document: [sampleDocs[0]] } : {}),
);

const templateRows = [
  ["PRIVACY", "Privacy policy", "سياسة الخصوصية"],
  ["CODE_OF_CONDUCT", "Code of conduct for guards on duty at client sites", "قواعد السلوك للحراس أثناء العمل في مواقع العملاء"],
  ["LEAVE", "Leave and holidays", "الإجازات والعطلات"],
  ["UNIFORM", "Uniform policy", "سياسة الزي الرسمي"],
  ["HEALTH_SAFETY", "Health and safety", "الصحة والسلامة"],
  ["ATTENDANCE", "Attendance and lateness", "الحضور والتأخير"],
  ["PHONE_USE", "Phone use on shift", "استخدام الهاتف أثناء الوردية"],
  ["VISITORS", "Visitor handling", "التعامل مع الزوار"],
  ["DATA", "Data protection", "حماية البيانات"],
  ["OVERTIME", "Overtime", "العمل الإضافي"],
  ["TRAINING", "Training", "التدريب"],
  ["COMPLAINTS", "Complaints", "الشكاوى"],
  ["EQUIPMENT", "Equipment care", "العناية بالمعدات"],
  ["VEHICLES", "Company vehicles", "مركبات الشركة"],
];
const policyTemplates = templateRows.map(([policyCode, en, ar], index) => ({
  _id: oid("6b40", index + 1),
  policyCode,
  title: { en, ar, hi: en, ur: en },
  isDeleted: 0,
  createdAt: at(200 - index),
}));

const policies = Array.from({ length: 25 }, (_, index) => {
  const template = policyTemplates[index % policyTemplates.length];
  const base = post("6b30", index, { document: [] });
  return {
    ...base,
    title: {
      en: `${template.title.en}${index >= policyTemplates.length ? " (2026)" : ""}`,
      ar: `${template.title.ar}${index >= policyTemplates.length ? " (2026)" : ""}`,
      hi: `${template.title.en} (हिंदी)`,
      ur: `${template.title.en} (اردو)`,
    },
    policyTemplate: index % 3 === 2 ? null : template._id,
  };
});

/* ---------------------------------------------------------------------------------------------- */
/* Sent notifications and emails                                                                   */
/* ---------------------------------------------------------------------------------------------- */

const targets = [
  { targetType: "company", targetOwner: true, selectedTargets: [{ id: "__company_owner__", name: "Company Owner" }, { id: "HR", name: "HR" }] },
  { targetType: "guard", targetOwner: false, selectedTargets: [{ id: "__all_guards__", name: "Employee" }] },
  { targetType: "site_supervisor", targetOwner: false, selectedTargets: [{ id: "__all_sites__", name: "All Site Supervisors" }] },
  { targetType: "site_management", targetOwner: false, selectedTargets: [] },
  { targetType: "site", targetOwner: false, selectedTargets: [] },
  { targetType: "company", targetOwner: false, selectedTargets: [{ id: "CEO", name: "CEO" }, { id: "FINANCE", name: "Finance" }] },
];

const sentNotifications = Array.from({ length: 27 }, (_, index) => {
  const topic = topics[(index + 5) % topics.length];
  const target = targets[index % targets.length];
  return {
    _id: oid("6b50", index + 1),
    senderId: index === 26 ? NOURA : FAHAD,
    notificationType: "SEND_NOTIFICATION",
    contents: {
      en: { title: `${topic.en}`, description: `Please read: ${topic.en}. Thank you for keeping our sites safe.` },
      ar: { title: topic.ar, description: `يرجى القراءة: ${topic.ar}. شكرًا لحفاظكم على سلامة مواقعنا.` },
      hi: { title: topic.hi, description: `कृपया पढ़ें: ${topic.hi}। धन्यवाद।` },
      ur: { title: topic.ur, description: `براہ کرم پڑھیں: ${topic.ur}۔ شکریہ۔` },
    },
    ...target,
    recipientIds: Array.from({ length: 3 + ((index * 7) % 40) }, (_, n) => `6c00000000000000000${(n + 1).toString(16).padStart(5, "0")}`),
    createdAt: at(index, 7 + (index % 12)),
  };
});

const sentEmails = Array.from({ length: 26 }, (_, index) => {
  const topic = topics[(index + 2) % topics.length];
  const target = targets[(index + 1) % targets.length];
  const count = 4 + ((index * 5) % 30);
  const failed = index % 8 === 3 ? 1 : 0;
  const skipped = index % 5 === 1 ? 2 : 0;
  return {
    _id: oid("6b60", index + 1),
    senderId: FAHAD,
    contents: {
      en: { subject: topic.en, description: paragraphs.en(topic.en) },
      ar: { subject: topic.ar, description: paragraphs.ar(topic.ar) },
      hi: { subject: topic.hi, description: paragraphs.hi(topic.hi) },
      ur: { subject: topic.ur, description: paragraphs.ur(topic.ur) },
    },
    ...target,
    attachments: index % 6 === 0 ? [{ path: sampleDocs[0].fileUrl, fileName: sampleDocs[0].name, mimeType: "application/pdf", size: 248_000 }] : [],
    recipientIds: Array.from({ length: count }, (_, n) => `6c00000000000000000${(n + 1).toString(16).padStart(5, "0")}`),
    sentCount: count - failed - skipped,
    skippedCount: skipped,
    failedCount: failed,
    createdAt: at(index, 11 + (index % 8)),
  };
});

/* ---------------------------------------------------------------------------------------------- */
/* Website pages (one admin record per type)                                                      */
/* ---------------------------------------------------------------------------------------------- */

const cmsText = (en, ar) => ({
  en: { description: `<h2>${en}</h2><p>This page explains how Maham Security handles your information and your use of the apps.</p><ol><li>We keep data in Kuwait.</li><li>We never sell it.</li></ol>` },
  ar: { description: `<h2>${ar}</h2><p>توضح هذه الصفحة كيف تتعامل مهام للأمن مع معلوماتك واستخدامك للتطبيقات.</p><ol><li>نحفظ البيانات داخل الكويت.</li><li>لا نبيعها أبدًا.</li></ol>` },
  hi: { description: `<p>${en} (हिंदी)</p>` },
  ur: { description: `<p>${en} (اردو)</p>` },
});

const cmsPages = [
  { type: 1, userId: FAHAD, descriptions: cmsText("Privacy policy", "سياسة الخصوصية") },
  { type: 2, userId: FAHAD, descriptions: { ...cmsText("Terms and conditions", "الشروط والأحكام"), hi: { description: "" }, ur: { description: "" } } },
];

/* ---------------------------------------------------------------------------------------------- */
/* Incident types                                                                                 */
/* ---------------------------------------------------------------------------------------------- */

const incidentNames = [
  ["Theft", "سرقة", "चोरी", "چوری"],
  ["Injury", "إصابة", "चोट", "چوٹ"],
  ["Fire", "حريق", "आग", "آگ"],
  ["Other", "أخرى", "अन्य", "دیگر"],
  ["Trespassing", "تعدٍّ على الممتلكات", "अतिक्रमण", "تجاوز"],
  ["Vandalism", "تخريب", "तोड़फोड़", "توڑ پھوڑ"],
  ["Suspicious vehicle", "مركبة مشبوهة", "संदिग्ध वाहन", "مشکوک گاڑی"],
  ["Medical emergency", "حالة طبية طارئة", "चिकित्सा आपात", "طبی ایمرجنسی"],
  ["Water leak", "تسرب مياه", "पानी का रिसाव", "پانی کا رساؤ"],
  ["Power cut", "انقطاع الكهرباء", "बिजली कटौती", "بجلی کی بندش"],
  ["Lost property", "مفقودات", "खोई संपत्ति", "گمشدہ سامان"],
  ["Alarm activation", "انطلاق جهاز الإنذار", "अलार्म", "الارم"],
  ["Gate damage", "تلف البوابة", "गेट क्षति", "گیٹ کو نقصان"],
  ["Verbal abuse", "إساءة لفظية", "मौखिक दुर्व्यवहार", "زبانی بدسلوکی"],
  ["Traffic accident in the site parking area near the main entrance", "حادث مروري في موقف سيارات الموقع قرب المدخل الرئيسي", "पार्किंग दुर्घटना", "پارکنگ حادثہ"],
  ["CCTV fault", "عطل كاميرات المراقبة", "सीसीटीवी खराबी", "سی سی ٹی وی خرابی"],
  ["Unattended bag", "حقيبة متروكة", "लावारिस बैग", "لاوارث بیگ"],
  ["Gas smell", "رائحة غاز", "गैस की गंध", "گیس کی بو"],
  ["Lift stuck", "تعطل المصعد", "लिफ्ट फंसी", "لفٹ پھنس گئی"],
  ["Animal on site", "حيوان في الموقع", "साइट पर जानवर", "سائٹ پر جانور"],
  ["Flooding", "فيضان", "बाढ़", "سیلاب"],
  ["Broken window", "نافذة مكسورة", "टूटी खिड़की", "ٹوٹی کھڑکی"],
  ["Fight", "شجار", "लड़ाई", "لڑائی"],
  ["Drone sighting", "رصد طائرة مسيّرة", "ड्रोन देखा", "ڈرون دیکھا گیا"],
  ["Key missing", "مفتاح مفقود", "चाबी गुम", "چابی گم"],
  ["Smoke", "دخان", "धुआं", "دھواں"],
];

const incidentTypes = incidentNames.map(([en, ar, hi, ur], index) => ({
  _id: oid("6b70", index + 1),
  title: { en, ar, hi, ur },
  isActive: index % 9 === 8 ? 2 : 1,
  createdAt: at(300 - index),
}));

/** Incident types that reports use (they cannot be turned off): Theft and Injury. */
const incidentTypesInUse = [incidentTypes[0]._id, incidentTypes[1]._id];

/* ---------------------------------------------------------------------------------------------- */
/* Permission catalogue: the action keys of these areas (inventory §1–§3, §5, §9, §10)             */
/* ---------------------------------------------------------------------------------------------- */

const extraKeys = [
  ["admin_add_news", "News", "الأخبار", "Add news", "إضافة خبر"],
  ["admin_edit_news", "News", "الأخبار", "Edit news", "تعديل خبر"],
  ["admin_delete_news", "News", "الأخبار", "Delete news", "حذف خبر"],
  ["admin_status_news", "News", "الأخبار", "Show or hide news", "إظهار الخبر أو إخفاؤه"],
  ["admin_add_announcement", "Announcement", "الإعلانات", "Add announcement", "إضافة إعلان"],
  ["admin_edit_announcement", "Announcement", "الإعلانات", "Edit announcement", "تعديل إعلان"],
  ["admin_delete_announcement", "Announcement", "الإعلانات", "Delete announcement", "حذف إعلان"],
  ["admin_status_announcement", "Announcement", "الإعلانات", "Show or hide announcement", "إظهار الإعلان أو إخفاؤه"],
  ["admin_policy_List", "Policy", "السياسات", "Policy list (server)", "قائمة السياسات (الخادم)"],
  ["admin_add_policy", "Policy", "السياسات", "Add policy", "إضافة سياسة"],
  ["admin_edit_policy", "Policy", "السياسات", "Edit policy", "تعديل سياسة"],
  ["admin_delete_policy", "Policy", "السياسات", "Delete policy", "حذف سياسة"],
  ["admin_policy_status", "Policy", "السياسات", "Show or hide policy", "إظهار السياسة أو إخفاؤها"],
  ["admin_send_notification_add", "Notification", "الإشعارات", "Send a notification", "إرسال إشعار"],
  ["admin_send_email_add", "Email", "البريد", "Send an email", "إرسال بريد إلكتروني"],
  ["admin_cms_update", "CMS", "الصفحات", "Edit website pages", "تعديل صفحات الموقع"],
  ["admin_incident_type_add", "Incident Type", "أنواع الحوادث", "Add incident type", "إضافة نوع حادث"],
  ["admin_incident_type_update", "Incident Type", "أنواع الحوادث", "Edit incident type", "تعديل نوع حادث"],
];

const permissions = extraKeys.map(([permissionName, moduleEn, moduleAr, nameEn, nameAr], index) => ({
  _id: `67c1a2b3c4d5e6f7a8ba${(index + 1).toString(16).padStart(4, "0")}`,
  permissionName,
  type: 1,
  status: 1,
  isDeleted: 0,
  en: { showName: nameEn, moduleName: moduleEn },
  ar: { showName: nameAr, moduleName: moduleAr },
}));

/* ---------------------------------------------------------------------------------------------- */
/* Messages (backend translation.json, en and ar)                                                 */
/* ---------------------------------------------------------------------------------------------- */

const messages = {
  en: {
    "news.News_created": "News created successfully.",
    "news.News_updated": "News updated successfully.",
    "news.News_deleted": "News deleted successfully.",
    "news.News_retrieved": "News retrieved successfully.",
    "news.News_not_found": "News not found.",
    "news.Invalid_news_id": "Invalid news id.",
    "news.News_activated": "News activated successfully.",
    "news.News_deactivated": "News deactivated successfully.",
    "news.Title_and_description_are_required": "Title and description (English) are required.",
    "announcement.Announcement_created": "Announcement created successfully.",
    "announcement.Announcement_updated": "Announcement updated successfully.",
    "announcement.Announcement_deleted": "Announcement deleted successfully.",
    "announcement.Announcement_not_found": "Announcement not found.",
    "announcement.Invalid_announcement_id": "Invalid announcement id.",
    "announcement.Announcement_activated": "Announcement activated successfully.",
    "announcement.Announcement_deactivated": "Announcement deactivated successfully.",
    "announcement.Title_and_description_are_required": "Title and description (English) are required.",
    "send_notification.Notification_sent": "Notification sent successfully.",
    "send_notification.No_recipients": "No recipients found for the selected target.",
    "send_notification.Roles_fetched": "Roles fetched successfully.",
    "send_notification.List_fetched": "Sent notifications fetched successfully.",
    "send_notification.Notification_resent": "Notification resent successfully.",
    "send_notification.Notification_not_found": "Sent notification not found.",
    "send_email.Email_sent": "Email sent successfully.",
    "send_email.No_recipients": "No recipients found for the selected target.",
    "send_email.Invalid_attachment": "Invalid attachment path.",
    "send_email.List_fetched": "Sent emails fetched successfully.",
    "incident_type.title_required": "Incident type name is required.",
    "incident_type.title_min": "Incident type name must be at least 2 characters.",
    "incident_type.title_max": "Incident type name cannot exceed 50 characters.",
    "incident_type.title_format": "Incident type name may only contain letters, numbers, spaces, and . - _",
    "incident_type.already_exists": "This incident type already exists.",
    "incident_type.id_invalid": "Invalid incident type ID.",
    "incident_type.created": "Incident type created successfully.",
    "incident_type.updated": "Incident type updated successfully.",
    "incident_type.not_found": "Incident type not found.",
    "incident_type.in_use": "Cannot deactivate this type because it is used by an incident report.",
    "incident_type.activated": "Incident type activated successfully.",
    "incident_type.deactivated": "Incident type deactivated successfully.",
    "incident_type.list_retrieved": "Incident types retrieved successfully.",
    "cms.Term_and_condition_updated": "Cms updated successfully.",
    "cms.Cms_retrieved": "Cms retrieved successfully.",
    "validation.company_target_audience_required": "Please select the company owner and/or at least one company role.",
    "validation.description_required": "Description is required.",
    "validation.cms_description_max": "Description must not exceed 5000 characters.",
    "validation.type_invalid": "Invalid type.",
    "validation.description_min_length": "Description must be at least 10 characters long.",
    "validation.target_type_required": "Send to target is required.",
  },
  ar: {
    "news.News_created": "تم إنشاء الخبر بنجاح.",
    "news.News_updated": "تم تحديث الخبر بنجاح.",
    "news.News_deleted": "تم حذف الخبر بنجاح.",
    "news.News_retrieved": "تم استرداد الأخبار بنجاح.",
    "news.News_not_found": "الخبر غير موجود.",
    "news.Invalid_news_id": "معرّف الخبر غير صالح.",
    "news.News_activated": "تم تفعيل الخبر بنجاح.",
    "news.News_deactivated": "تم تعطيل الخبر بنجاح.",
    "news.Title_and_description_are_required": "العنوان والوصف (بالإنجليزية) مطلوبان.",
    "announcement.Announcement_created": "تم إنشاء الإعلان بنجاح.",
    "announcement.Announcement_updated": "تم تحديث الإعلان بنجاح.",
    "announcement.Announcement_deleted": "تم حذف الإعلان بنجاح.",
    "announcement.Announcement_not_found": "الإعلان غير موجود.",
    "announcement.Invalid_announcement_id": "معرّف الإعلان غير صالح.",
    "announcement.Announcement_activated": "تم تفعيل الإعلان بنجاح.",
    "announcement.Announcement_deactivated": "تم تعطيل الإعلان بنجاح.",
    "announcement.Title_and_description_are_required": "العنوان والوصف (بالإنجليزية) مطلوبان.",
    "send_notification.Notification_sent": "تم إرسال الإشعار بنجاح.",
    "send_notification.No_recipients": "لم يتم العثور على مستلمين للهدف المحدد.",
    "send_notification.Roles_fetched": "تم جلب الأدوار بنجاح.",
    "send_notification.List_fetched": "تم جلب الإشعارات المرسلة بنجاح.",
    "send_notification.Notification_resent": "تم إعادة إرسال الإشعار بنجاح.",
    "send_notification.Notification_not_found": "الإشعار المرسل غير موجود.",
    "send_email.Email_sent": "تم إرسال البريد الإلكتروني بنجاح.",
    "send_email.No_recipients": "لم يتم العثور على مستلمين للهدف المحدد.",
    "send_email.Invalid_attachment": "مسار المرفق غير صالح.",
    "send_email.List_fetched": "تم جلب الرسائل المرسلة بنجاح.",
    "incident_type.title_required": "اسم نوع الحادث مطلوب.",
    "incident_type.title_min": "يجب أن يكون اسم نوع الحادث حرفين على الأقل.",
    "incident_type.title_max": "لا يمكن أن يتجاوز اسم نوع الحادث 50 حرفًا.",
    "incident_type.title_format": "قد يحتوي اسم نوع الحادث على أحرف وأرقام ومسافات و . - _ فقط",
    "incident_type.already_exists": "نوع الحادث هذا موجود بالفعل.",
    "incident_type.id_invalid": "معرّف نوع الحادث غير صالح.",
    "incident_type.created": "تم إنشاء نوع الحادث بنجاح.",
    "incident_type.updated": "تم تحديث نوع الحادث بنجاح.",
    "incident_type.not_found": "نوع الحادث غير موجود.",
    "incident_type.in_use": "لا يمكن إلغاء تنشيط هذا النوع لأنه مستخدم في تقرير حادث.",
    "incident_type.activated": "تم تنشيط نوع الحادث بنجاح.",
    "incident_type.deactivated": "تم إلغاء تنشيط نوع الحادث بنجاح.",
    "incident_type.list_retrieved": "تم جلب أنواع الحوادث بنجاح.",
    "cms.Term_and_condition_updated": "تم تحديث CMS بنجاح",
    "cms.Cms_retrieved": "تم استرداد Cms بنجاح.",
    "validation.company_target_audience_required": "يرجى تحديد مالك الشركة و/أو دور شركة واحد على الأقل.",
    "validation.description_required": "الوصف مطلوب",
    "validation.cms_description_max": "يجب ألا يتجاوز الوصف 5000 حرف.",
    "validation.type_invalid": "نوع غير صالح.",
    "validation.description_min_length": "الوصف لازم يكون 10 أحرف على الأقل",
    "validation.target_type_required": "جهة الإرسال مطلوبة.",
  },
};

const data = {
  roleTemplates,
  news,
  announcements,
  policies,
  policyTemplates,
  sentNotifications,
  sentEmails,
  cmsPages,
  incidentTypes,
  incidentTypesInUse,
  contentSampleFiles: sampleDocs.flatMap((doc) => [doc.fileUrl, doc.thumbnail].filter(Boolean)),
  permissions,
  messages,
};

export default data;
