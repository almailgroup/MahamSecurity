/**
 * Packages (models/packageModel.ts). Fictional prices in Kuwaiti dinars. `isDeleted: 1` rows are
 * soft-deleted like the backend's and never listed, but companies can still point at them.
 */
export const packageIds = {
  starter: "66b0a0000000000000000001",
  basic: "66b0a0000000000000000002",
  silver: "66b0a0000000000000000003",
  gold: "66b0a0000000000000000004",
  platinum: "66b0a0000000000000000005",
  enterprise: "66b0a0000000000000000006",
  events: "66b0a0000000000000000007",
  retired: "66b0a0000000000000000008",
};

const pkg = (fields) => ({
  interval: null,
  showUserLoggedHistory: false,
  couponApplicable: false,
  isDeleted: 0,
  createdAt: "2025-01-05T08:00:00.000Z",
  ...fields,
});

const data = {
  packages: [
    pkg({ _id: packageIds.starter, title: "Starter", amount: 15, guardLimit: 10, siteLimit: 1 }),
    pkg({ _id: packageIds.basic, title: "Basic", amount: 25.5, guardLimit: 25, siteLimit: 3 }),
    pkg({ _id: packageIds.silver, title: "Silver", amount: 49.75, guardLimit: 50, siteLimit: 5, interval: 1 }),
    pkg({ _id: packageIds.gold, title: "Gold", amount: 120, guardLimit: 150, siteLimit: 15, interval: 2 }),
    pkg({ _id: packageIds.platinum, title: "Platinum", amount: 249.5, guardLimit: 400, siteLimit: 40, interval: 3 }),
    pkg({
      _id: packageIds.enterprise,
      title: "Enterprise Unlimited Plus (Kuwait)",
      amount: 1250,
      guardLimit: 99999,
      siteLimit: 99999,
      interval: 3,
    }),
    pkg({ _id: packageIds.events, title: "Seasonal events", amount: 7.125, guardLimit: 5, siteLimit: 1 }),
    pkg({ _id: packageIds.retired, title: "Legacy 2024", amount: 10, guardLimit: 8, siteLimit: 1, isDeleted: 1 }),
  ],
  messages: {
    en: {
      "package.Package_title_already_exists": "Package title already exists.",
      "package.Package_created": "Package created successfully.",
      "package.Package_not_found": "Package not found.",
      "package.Package_updated": "Package updated successfully.",
      "package.Package_deleted": "Package deleted successfully.",
      "package.Package_revenue_graph": "Package revenue graph fetched successfully.",
      "package.package_id_invalid": "Invalid package id.",
      "package.package_id_not_exist": "Package not exist.",
      "validation.title_required": "Title is required.",
      "validation.title_min": "Title must be at least 5 characters long",
      "validation.title_max": "Title must not exceed 100 characters",
      "validation.amount_required": "Amount is required.",
      "validation.amount_invalid": "Invalid amount.",
      "validation.amount_gt_zero": "Amount must be greater than 0.",
      "validation.guard_limit_required": "Employee Limit is required.",
      "validation.guard_limit_invalid": "Invalid employee limit.",
      "validation.guard_limit_gt_zero": "Employee limit must be greater than 0.",
      "validation.site_limit_required": "Site Limit is required.",
      "validation.site_limit_invalid": "Invalid site limit.",
      "validation.site_limit_gt_zero": "Site limit must be greater than 0.",
    },
    ar: {
      "package.Package_title_already_exists": "عنوان الباقة موجود مسبقاً",
      "package.Package_created": "تم إنشاء الباقة بنجاح",
      "package.Package_not_found": "الباقة غير موجودة",
      "package.Package_updated": "تم تحديث الباقة بنجاح",
      "package.Package_deleted": "تم حذف الباقة بنجاح",
      "package.Package_revenue_graph": "تم جلب رسم إيرادات الباقة بنجاح",
      "package.package_id_invalid": "معرّف الباقة غير صالح",
      "package.package_id_not_exist": "الباقة غير موجودة",
      "validation.title_required": "العنوان مطلوب.",
      "validation.title_min": "العنوان يجب ألا يقل عن حرفين",
      "validation.title_max": "يجب ألا يتجاوز العنوان 100 حرف",
      "validation.amount_required": "المبلغ مطلوب",
      "validation.amount_invalid": "مبلغ غير صالح",
      "validation.amount_gt_zero": "المبلغ لازم يكون أكبر من صفر",
      "validation.guard_limit_required": "حد الموظفين مطلوب",
      "validation.guard_limit_invalid": "حد الموظفين غير صالح",
      "validation.guard_limit_gt_zero": "حد الموظفين لازم يكون أكبر من صفر",
      "validation.site_limit_required": "حد المواقع مطلوب",
      "validation.site_limit_invalid": "حد المواقع غير صالح",
      "validation.site_limit_gt_zero": "حد المواقع لازم يكون أكبر من صفر",
    },
  },
};

export default data;
