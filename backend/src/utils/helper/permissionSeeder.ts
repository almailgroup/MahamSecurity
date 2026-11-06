import { Permission } from "../../models/permissionModel";
import { RolePermissionType } from "../enum";

type LocalizedName = { showName: string; moduleName: string };

type PermissionSeed = {
  permissionName: string;
  type: RolePermissionType;
  en: LocalizedName;
  ar: LocalizedName;
  hi: LocalizedName;
  ur: LocalizedName;
};

const SITE_SUPERVISOR_MODULE = {
  en: "Site Supervisor",
  ar: "مشرف الموقع",
  hi: "साइट सुपरवाइज़र",
  ur: "سائٹ سپروائزر",
};

const siteSupervisorPermission = (
  permissionName: string,
  showName: { en: string; ar: string; hi: string; ur: string }
): PermissionSeed => ({
  permissionName,
  type: RolePermissionType.COMPANY,
  en: { showName: showName.en, moduleName: SITE_SUPERVISOR_MODULE.en },
  ar: { showName: showName.ar, moduleName: SITE_SUPERVISOR_MODULE.ar },
  hi: { showName: showName.hi, moduleName: SITE_SUPERVISOR_MODULE.hi },
  ur: { showName: showName.ur, moduleName: SITE_SUPERVISOR_MODULE.ur },
});

const SETTINGS_MODULE = {
  en: "Settings",
  ar: "الإعدادات",
  hi: "सेटिंग्स",
  ur: "سیٹنگز",
};

const settingsPermission = (
  permissionName: string,
  showName: { en: string; ar: string; hi: string; ur: string }
): PermissionSeed => ({
  permissionName,
  type: RolePermissionType.COMPANY,
  en: { showName: showName.en, moduleName: SETTINGS_MODULE.en },
  ar: { showName: showName.ar, moduleName: SETTINGS_MODULE.ar },
  hi: { showName: showName.hi, moduleName: SETTINGS_MODULE.hi },
  ur: { showName: showName.ur, moduleName: SETTINGS_MODULE.ur },
});

const PEER_VERIFICATION_MODULE = {
  en: "Peer Verification",
  ar: "التحقق من الزميل",
  hi: "पीयर वेरिफिकेशन",
  ur: "پیئر تصدیق",
};

const peerVerificationPermission = (
  permissionName: string,
  showName: { en: string; ar: string; hi: string; ur: string }
): PermissionSeed => ({
  permissionName,
  type: RolePermissionType.COMPANY,
  en: { showName: showName.en, moduleName: PEER_VERIFICATION_MODULE.en },
  ar: { showName: showName.ar, moduleName: PEER_VERIFICATION_MODULE.ar },
  hi: { showName: showName.hi, moduleName: PEER_VERIFICATION_MODULE.hi },
  ur: { showName: showName.ur, moduleName: PEER_VERIFICATION_MODULE.ur },
});

const DELIVERY_MODULE = {
  en: "Delivery",
  ar: "التوصيل",
  hi: "डिलीवरी",
  ur: "ڈیلیوری",
};

const deliveryPermission = (
  permissionName: string,
  showName: { en: string; ar: string; hi: string; ur: string }
): PermissionSeed => ({
  permissionName,
  type: RolePermissionType.COMPANY,
  en: { showName: showName.en, moduleName: DELIVERY_MODULE.en },
  ar: { showName: showName.ar, moduleName: DELIVERY_MODULE.ar },
  hi: { showName: showName.hi, moduleName: DELIVERY_MODULE.hi },
  ur: { showName: showName.ur, moduleName: DELIVERY_MODULE.ur },
});

const MISSED_SELFIE_MODULE = {
  en: "Missed Selfie Actions",
  ar: "إجراءات السيلفي الفائتة",
  hi: "छूटी सेल्फी कार्रवाइयाँ",
  ur: "چھوٹی سیلفی کارروائیاں",
};

const missedSelfiePermission = (
  permissionName: string,
  showName: { en: string; ar: string; hi: string; ur: string }
): PermissionSeed => ({
  permissionName,
  type: RolePermissionType.COMPANY,
  en: { showName: showName.en, moduleName: MISSED_SELFIE_MODULE.en },
  ar: { showName: showName.ar, moduleName: MISSED_SELFIE_MODULE.ar },
  hi: { showName: showName.hi, moduleName: MISSED_SELFIE_MODULE.hi },
  ur: { showName: showName.ur, moduleName: MISSED_SELFIE_MODULE.ur },
});

const PERMISSION_SEEDS: PermissionSeed[] = [
  settingsPermission("grace_setting_view", {
    en: "View Grace Settings",
    ar: "عرض إعدادات سماح الحضور",
    hi: "ग्रेस सेटिंग्स देखें",
    ur: "گریس سیٹنگز دیکھیں",
  }),
  settingsPermission("grace_setting_update", {
    en: "Update Grace Settings",
    ar: "تحديث إعدادات سماح الحضور",
    hi: "ग्रेस सेटिंग्स अपडेट करें",
    ur: "گریس سیٹنگز اپڈیٹ کریں",
  }),
  siteSupervisorPermission("site_supervisor_list", {
    en: "Site Supervisor List",
    ar: "قائمة مشرفي المواقع",
    hi: "साइट सुपरवाइज़र सूची",
    ur: "سائٹ سپروائزر فہرست",
  }),
  siteSupervisorPermission("site_supervisor_view", {
    en: "Site Supervisor View Details",
    ar: "عرض تفاصيل مشرف الموقع",
    hi: "साइट सुपरवाइज़र विवरण देखें",
    ur: "سائٹ سپروائزر کی تفصیلات دیکھیں",
  }),
  siteSupervisorPermission("site_supervisor_add", {
    en: "Site Supervisor Add",
    ar: "إضافة مشرف موقع",
    hi: "साइट सुपरवाइज़र जोड़ें",
    ur: "سائٹ سپروائزر شامل کریں",
  }),
  siteSupervisorPermission("site_supervisor_update", {
    en: "Site Supervisor Update",
    ar: "تحديث مشرف الموقع",
    hi: "साइट सुपरवाइज़र अपडेट",
    ur: "سائٹ سپروائزر اپڈیٹ",
  }),
  siteSupervisorPermission("site_supervisor_delete", {
    en: "Site Supervisor Delete",
    ar: "حذف مشرف الموقع",
    hi: "साइट सुपरवाइज़र हटाएँ",
    ur: "سائٹ سپروائزر حذف کریں",
  }),
  peerVerificationPermission("peer_verification_list", {
    en: "Peer Verification List",
    ar: "قائمة التحقق من الزميل",
    hi: "पीयर वेरिफिकेशन सूची",
    ur: "پیئر تصدیق فہرست",
  }),
  peerVerificationPermission("peer_verification_view", {
    en: "View Peer Verification Photo",
    ar: "عرض صورة التحقق من الزميل",
    hi: "पीयर वेरिफिकेशन फोटो देखें",
    ur: "پیئر تصدیق کی تصویر دیکھیں",
  }),
  peerVerificationPermission("peer_verification_add", {
    en: "Assign Peer Verification",
    ar: "تعيين التحقق من الزميل",
    hi: "पीयर वेरिफिकेशन असाइन करें",
    ur: "پیئر تصدیق تفویض کریں",
  }),
  peerVerificationPermission("peer_verification_update", {
    en: "Assign Peer Verification Again",
    ar: "إعادة تعيين التحقق من الزميل",
    hi: "पीयर वेरिफिकेशन फिर से असाइन करें",
    ur: "پیئر تصدیق دوبارہ تفویض کریں",
  }),
  peerVerificationPermission("peer_verification_close", {
    en: "Close Peer Verification",
    ar: "إغلاق التحقق من الزميل",
    hi: "पीयर वेरिफिकेशन बंद करें",
    ur: "پیئر تصدیق بند کریں",
  }),
  missedSelfiePermission("missed_selfie_list", {
    en: "Missed Selfie Actions List",
    ar: "قائمة إجراءات السيلفي الفائتة",
    hi: "छूटी सेल्फी कार्रवाइयाँ सूची",
    ur: "چھوٹی سیلفی کارروائیوں کی فہرست",
  }),
  missedSelfiePermission("missed_selfie_send", {
    en: "Send Selfie Reminder",
    ar: "إرسال تذكير السيلفي",
    hi: "सेल्फी अनुस्मारक भेजें",
    ur: "سیلفی یاد دہانی بھیجیں",
  }),
  deliveryPermission("delivery_list", {
    en: "Delivery List",
    ar: "قائمة التوصيل",
    hi: "डिलीवरी सूची",
    ur: "ڈیلیوری فہرست",
  }),
  deliveryPermission("delivery_view", {
    en: "View Delivery Details",
    ar: "عرض تفاصيل التوصيل",
    hi: "डिलीवरी विवरण देखें",
    ur: "ڈیلیوری کی تفصیلات دیکھیں",
  }),
  deliveryPermission("delivery_type_list", {
    en: "Delivery Type List",
    ar: "قائمة أنواع التوصيل",
    hi: "डिलीवरी प्रकार सूची",
    ur: "ڈیلیوری کی اقسام کی فہرست",
  }),
  deliveryPermission("delivery_type_add", {
    en: "Add Delivery Type",
    ar: "إضافة نوع التوصيل",
    hi: "डिलीवरी प्रकार जोड़ें",
    ur: "ڈیلیوری کی قسم شامل کریں",
  }),
  deliveryPermission("delivery_type_update", {
    en: "Update Delivery Type",
    ar: "تحديث نوع التوصيل",
    hi: "डिलीवरी प्रकार अपडेट करें",
    ur: "ڈیلیوری کی قسم اپڈیٹ کریں",
  }),
  siteSupervisorPermission("site_supervisor_changes_password", {
    en: "Change Site Supervisor Password",
    ar: "تغيير كلمة مرور مشرف الموقع",
    hi: "साइट सुपरवाइज़र पासवर्ड बदलें",
    ur: "سائٹ سپروائزر پاس ورڈ تبدیل کریں",
  }),
];

/**
 * Inserts missing permissions only; existing rows (including admin-edited names) are left untouched.
 * Peer verification names are updated so an older Attendance-module row moves into its own module.
 */
export async function ensureSystemPermissions() {
  await Permission.bulkWrite(
    PERMISSION_SEEDS.map((seed) => ({
      updateOne: {
        filter: { permissionName: seed.permissionName, type: seed.type, isDeleted: 0 },
        update: { $setOnInsert: { ...seed, status: 1, isDeleted: 0 } },
        upsert: true,
      },
    }))
  );

  const peerVerificationSeeds = PERMISSION_SEEDS.filter((seed) =>
    seed.permissionName.startsWith("peer_verification_")
  );
  await Permission.bulkWrite(
    peerVerificationSeeds.map((seed) => ({
      updateOne: {
        filter: { permissionName: seed.permissionName, type: seed.type, isDeleted: 0 },
        update: {
          $set: {
            en: seed.en,
            ar: seed.ar,
            hi: seed.hi,
            ur: seed.ur,
          },
        },
      },
    }))
  );
}
