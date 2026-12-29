/**
 * Public pages on the practice server (batch C8a): the Admin's legal texts as GET /cms/public-cms
 * reads them (four languages; the English privacy text carries a script, event handlers, a
 * `javascript:` link and a frame to prove the cleaning; the Hindi licence is empty), and visitor
 * passes for GET /visitor/public/pass/:id (an active pass, an expired pass, a pass with two
 * vehicles). Fictional Kuwait data. The passes hold a mobile number and an email, like the
 * backend's reply, so the tests can prove the page never shows them.
 */
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const now = Date.now();
const at = (offset) => new Date(now + offset).toISOString();

const SITE = { _id: "67c8a0000000000000000a01", name: "The Avenues Mall, Phase 4 – North Gate", email: "avenues.site@example.com", mobile: "96522001100", profileImage: null };
const SITE_AR = { _id: "67c8a0000000000000000a02", name: "مجمع الحمراء التجاري", email: "hamra.site@example.com", mobile: "96522001200", profileImage: null };

const privacyEn = [
  "<h2>How we look after your information</h2>",
  '<p onclick="steal()">Maham Security keeps only what a security company needs to run its sites: who works where, when they checked in and out, and the reports they file.</p>',
  "<script>window.__maham_pwned = 1</script>",
  '<iframe src="https://evil.example/frame"></iframe>',
  "<h3>What we keep</h3>",
  "<ul><li>Your name, mobile number and email.</li><li>Your attendance and the selfies taken when you check in.</li><li>The reports, notes and photos you send from the app.</li></ul>",
  '<p>We never sell your information. <a href="javascript:alert(1)">Read more</a> or <a href="https://maham.example/help">visit the help pages</a>.</p>',
  '<img src="x" onerror="steal()">',
  "<h3>Your choices</h3>",
  "<p>You can ask your company to correct your details, or to delete your account, at any time.</p>",
].join("");

const privacyAr = [
  "<h2>كيف نحافظ على معلوماتك</h2>",
  "<p>لا تحتفظ مهام الأمنية إلا بما تحتاجه شركة الأمن لإدارة مواقعها: من يعمل وأين، ومتى سجّل حضوره وانصرافه، والبلاغات التي يرفعها.</p>",
  "<h3>ما نحتفظ به</h3>",
  "<ul><li>اسمك ورقم هاتفك وبريدك الإلكتروني.</li><li>سجل حضورك والصور الذاتية التي تُلتقط عند تسجيل الحضور.</li><li>البلاغات والملاحظات والصور التي ترسلها من التطبيق.</li></ul>",
  "<p>لا نبيع معلوماتك أبدًا، ويمكنك أن تطلب من شركتك تصحيح بياناتك أو حذف حسابك في أي وقت.</p>",
].join("");

const privacyHi = [
  "<h2>गोपनीयता नीति</h2>",
  "<p>महाम सिक्योरिटी आपकी जानकारी की सुरक्षा करता है। हम केवल वही जानकारी रखते हैं जो उपस्थिति, शिफ्ट और साइट की सुरक्षा के लिए ज़रूरी है।</p>",
  "<ul><li>हम आपकी जानकारी नहीं बेचते।</li><li>आप किसी भी समय अपनी जानकारी देखने या हटाने का अनुरोध कर सकते हैं।</li></ul>",
].join("");

const privacyUr = [
  "<h2>رازداری کی پالیسی</h2>",
  "<p>مہام سیکیورٹی آپ کی معلومات کی حفاظت کرتی ہے۔ ہم صرف وہی معلومات رکھتے ہیں جو حاضری، شفٹوں اور سائٹ کی حفاظت کے لیے ضروری ہیں۔</p>",
  "<ul><li>ہم آپ کی معلومات فروخت نہیں کرتے۔</li><li>آپ کسی بھی وقت اپنی معلومات دیکھنے یا حذف کرنے کی درخواست کر سکتے ہیں۔</li></ul>",
].join("");

const SUPER_ADMIN = { _id: "67a000000000000000000001", name: "Maham Super Admin", email: "super.admin@example.com", mobile: "96550000001", userType: 1 };

const data = {
  publicPages: {
    /** The backend's answer also names the Admin account that wrote the page (backend issue). */
    cmsAuthor: SUPER_ADMIN,
    cms: [
      {
        type: 1,
        en: { description: privacyEn },
        ar: { description: privacyAr },
        hi: { description: privacyHi },
        ur: { description: privacyUr },
      },
      {
        type: 2,
        en: { description: "<h2>Using Maham</h2><p>By using the Maham apps and website you agree to these terms. Keep your password to yourself, and tell your company at once if you think someone else knows it.</p><ol><li>Use the apps only for your work.</li><li>Report only what really happened.</li></ol>" },
        ar: { description: "<h2>استخدام مهام</h2><p>باستخدامك تطبيقات مهام وموقعها فإنك توافق على هذه الشروط. احتفظ بكلمة المرور لنفسك، وأبلغ شركتك فورًا إذا ظننت أن غيرك يعرفها.</p><ol><li>استخدم التطبيقات لعملك فقط.</li><li>أبلغ عمّا حدث فعلًا فقط.</li></ol>" },
        hi: { description: "<h2>नियम और शर्तें</h2><p>इस ऐप का उपयोग करके आप इन शर्तों को स्वीकार करते हैं। अपना पासवर्ड किसी के साथ साझा न करें।</p>" },
        ur: { description: "<h2>شرائط و ضوابط</h2><p>اس ایپ کو استعمال کر کے آپ ان شرائط کو قبول کرتے ہیں۔ اپنا پاس ورڈ کسی کے ساتھ شیئر نہ کریں۔</p>" },
      },
      {
        type: 3,
        en: { description: "<h2>Your licence</h2><p>Maham Security gives you a personal licence to use the Maham apps for your work at a security company that uses Maham. You may not copy, change or sell the apps.</p>" },
        ar: { description: "<h2>ترخيصك</h2><p>تمنحك مهام الأمنية ترخيصًا شخصيًا لاستخدام تطبيقات مهام في عملك لدى شركة أمن تستخدم مهام. لا يجوز لك نسخ التطبيقات أو تعديلها أو بيعها.</p>" },
        // Not written yet in Hindi: the page says "This page is not available yet".
        hi: { description: "<p><br></p>" },
        ur: { description: "<h2>اینڈ یوزر لائسنس معاہدہ</h2><p>مہام سیکیورٹی آپ کو مہام ایپس صرف اپنے کام کے لیے استعمال کرنے کا ذاتی لائسنس دیتی ہے۔</p>" },
      },
    ],
    passes: [
      {
        _id: "67c8a0000000000000000001",
        visitorPassId: "VS-261229-A1B2C3",
        name: "Abdulrahman Mohammed Al-Qahtani Al-Mutairi",
        mobile: "96550001111",
        email: "abdulrahman.visitor@example.com",
        purpose: 2,
        reason: "",
        notes: "Meeting with the operations manager on the third floor.",
        checkIn: at(-1 * HOUR),
        checkOut: at(6 * HOUR),
        hasVehicle: true,
        vehicles: [{ vehicleNo: "12/34567", vehicleImage: { _id: "67c8a0000000000000000f01", fileUrl: "practice/vehicle_1.png", fileType: "image/png", fileSize: 120400 } }],
        site: SITE,
        isDeleted: 0,
      },
      {
        _id: "67c8a0000000000000000002",
        visitorPassId: "VS-261228-9F8E7D",
        name: "نورة سالم العجمي",
        mobile: "96550002222",
        email: "noura.visitor@example.com",
        purpose: 6,
        reason: "استلام وثائق من مكتب الاستقبال",
        notes: "",
        checkIn: at(-2 * DAY),
        checkOut: at(-2 * DAY + 3 * HOUR),
        hasVehicle: false,
        vehicles: [],
        site: SITE_AR,
        isDeleted: 0,
      },
      {
        _id: "67c8a0000000000000000003",
        visitorPassId: "VS-261229-C4D5E6",
        name: "Fahad Al-Shammari",
        mobile: "96550003333",
        email: "fahad.visitor@example.com",
        purpose: 3,
        reason: "",
        notes: "",
        checkIn: at(-30 * 60_000),
        checkOut: null,
        hasVehicle: true,
        vehicles: [
          { vehicleNo: "45/11223", vehicleImage: { _id: "67c8a0000000000000000f02", fileUrl: "practice/vehicle_2.png", fileType: "image/png", fileSize: 98000 } },
          { vehicleNo: "7/90876", vehicleImage: { _id: "67c8a0000000000000000f03", fileUrl: "practice/vehicle_3.png", fileType: "image/png", fileSize: 101000 } },
        ],
        site: SITE,
        isDeleted: 0,
      },
      {
        // A deleted visitor: the backend answers "not found".
        _id: "67c8a0000000000000000004",
        visitorPassId: "VS-261201-DE1E7E",
        name: "Deleted Visitor",
        mobile: "96550004444",
        email: "",
        purpose: 1,
        checkIn: at(-30 * DAY),
        checkOut: at(-30 * DAY + HOUR),
        hasVehicle: false,
        vehicles: [],
        site: SITE,
        isDeleted: 1,
      },
    ],
  },
  messages: {
    en: {
      "cms.not_found": "Cms not found.",
      "cms.Missing_required_fields": "Missing required fields.",
      "visitor.visitor_not_found": "Visitor not found",
      "visitor.visitor_history_fetched": "Visitor history fetched successfully",
    },
    ar: {
      "cms.not_found": "لم يتم العثور على الصفحة.",
      "cms.Missing_required_fields": "بعض الحقول المطلوبة مفقودة.",
      "visitor.visitor_not_found": "لم يتم العثور على الزائر",
      "visitor.visitor_history_fetched": "تم جلب سجل الزائر بنجاح",
    },
  },
};

export default data;
