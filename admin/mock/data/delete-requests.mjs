/**
 * Account delete requests (inventory §7) for the practice server: companies and sub admins who
 * asked for their account to be deleted, some waiting, some decided. Fictional Kuwait names.
 * The company accounts here are only names on the requests (`requesterName`); approving one marks
 * any matching account as deleted.
 */
const OWNER = { _id: "65f0a1b2c3d4e5f607182901", name: "Fahad Al-Mutairi", userType: 1 };
const NOURA = { _id: "65f0a1b2c3d4e5f607182902", name: "Noura Al-Sabah", userType: 2 };

const at = (dayOfNovember, hour, minute = 0) => new Date(Date.UTC(2026, 10, dayOfNovember, hour - 3, minute)).toISOString();

const companies = [
  ["Gulf Shield Security Co.", "We are closing the business at the end of the year."],
  ["Al Noor Guarding Services", "We moved all our sites to another system."],
  ["شركة الخليج للحراسات الأمنية والخدمات المتكاملة ذات المسؤولية المحدودة", "تم دمج الشركة مع شركة أخرى ولم نعد بحاجة إلى الحساب."],
  ["Kuwait Falcon Protection", ""],
  ["Burgan Safety and Patrol Services Company W.L.L. for Commercial Complexes", "The contract with our only client ended."],
  ["Sabah Al Ahmad Security Group", "Duplicate account. Please keep the other one."],
  ["Ahmadi Night Watch", "We no longer offer guarding."],
  ["Jahra Guard Solutions", "Too expensive for our size."],
  ["مؤسسة الفروانية للأمن", "سنغلق المؤسسة نهاية الشهر."],
  ["Hawalli Secure Services", "We opened the account by mistake."],
  ["Salmiya Watchmen", "Moving to Saudi Arabia."],
  ["Mubarak Al Kabeer Patrols", "Merged with Ahmadi Night Watch."],
  ["Capital Event Security", "Seasonal business, closed for good."],
  ["Failaka Island Guards", ""],
  ["Desert Star Protection", "The owner retired."],
  ["Marina Tower Security", "The building management took over security."],
  ["Kuwait Bay Guarding", "We use paper rosters again."],
  ["Pearl Coast Security", "Company license not renewed."],
  ["Al Kout Safety Services", "Testing account, not needed any more."],
  ["Liberation Tower Watch", "Contract finished."],
  ["Green Island Patrols", "We closed our Kuwait branch."],
  ["Shuwaikh Port Security", "The port contract moved to a government company."],
  ["Al Hamra Tower Guards", "Duplicate of Marina Tower Security."],
  ["Wafra Farm Watch", "Farm sold."],
  ["Khiran Resort Security", "The resort closed for renovation for two years."],
  ["Mishref Fairground Security", "Events stopped."],
  ["Doha Village Guards", "Not satisfied with the service."],
];

/** [adminStatus, decided by, reject reason] for each company request, in the same order. */
const decisions = [
  [1], [1], [1], [1], [1], [1],
  [2, OWNER], [3, OWNER, "Please clear the unpaid invoices first, then ask again."], [2, NOURA], [3, NOURA, "The company still has active sites."],
  [2, OWNER], [2, OWNER], [3, OWNER, "We need a letter from the company owner."], [2, NOURA], [2, OWNER],
  [3, OWNER, "Active guards are still assigned to sites."], [2, OWNER], [2, NOURA], [2, OWNER], [2, OWNER],
  [3, NOURA, "Asked by mistake according to the company."], [2, OWNER], [2, OWNER], [2, OWNER], [3, OWNER, "Ask again after the renovation is confirmed."],
  [2, OWNER], [2, OWNER],
];

const companyRequests = companies.map(([name, reason], index) => {
  const [adminStatus, by, rejectReason] = decisions[index];
  const n = index + 1;
  return {
    _id: `68d0de1e7e0000000000a${n.toString(16).padStart(3, "0")}`,
    userId: n === 1 ? "65f0a1b2c3d4e5f607182907" : `68d0c0ffee000000000000${n.toString(16).padStart(2, "0")}`,
    requesterName: name,
    requesterUserType: 3,
    status: adminStatus,
    companyStatus: null,
    siteStatus: null,
    adminStatus,
    adminActionBy: by ?? null,
    adminRejectReason: rejectReason ?? null,
    accountDeleteReason: reason || null,
    createdAt: at(Math.max(1, 28 - index), 9 + (index % 10), (index * 7) % 60),
    isDeleted: 0,
  };
});

const subAdminRequests = [
  ["65f1c0de000000000000000c", "Reem Al Bloushi", 1, null, null, "I am leaving the company next month.", at(27, 11, 15)],
  ["65f1c0de000000000000000d", "Talal Al Hamad", 1, null, null, "", at(26, 16, 40)],
  ["65f1c0de0000000000000014", "نوف الهاجري", 3, OWNER, "Please finish the handover of your support tickets first.", "انتقلت إلى قسم آخر.", at(20, 10, 5)],
].map(([userId, name, adminStatus, by, rejectReason, reason, createdAt], index) => ({
  _id: `68d0de1e7e0000000000b${(index + 1).toString(16).padStart(3, "0")}`,
  userId,
  requesterName: name,
  requesterUserType: 2,
  status: adminStatus,
  companyStatus: null,
  siteStatus: null,
  adminStatus,
  adminActionBy: by,
  adminRejectReason: rejectReason,
  accountDeleteReason: reason || null,
  createdAt,
  isDeleted: 0,
}));

const deleteRequests = [...companyRequests, ...subAdminRequests];
const waiting = (type) => deleteRequests.filter((row) => row.requesterUserType === type && row.adminStatus === 1).length;

const data = {
  deleteRequests,
  // The menu badges start with the numbers waiting here.
  summary: {
    pendingAccountDeleteRequestsCompany: waiting(3),
    pendingAccountDeleteRequestsSubAdmin: waiting(2),
  },
  messages: {
    en: {
      "user.account_delete_request_updated_successfully": "Account delete request updated successfully.",
      "error.account_delete_request_not_found": "Account delete request not found",
      "error.reject_reason_required": "Reject reason is required",
      "error.you_are_not_authorized": "You are not authorized",
      "error.company_already_acted_cannot_change": "Company has already taken action on this request. You cannot change it now.",
    },
    ar: {
      "user.account_delete_request_updated_successfully": "تم تحديث طلب حذف الحساب بنجاح.",
      "error.account_delete_request_not_found": "لم يتم العثور على طلب حذف الحساب",
      "error.reject_reason_required": "سبب الرفض مطلوب",
      "error.you_are_not_authorized": "أنت غير مخول",
      "error.company_already_acted_cannot_change": "اتخذت الشركة إجراءً بالفعل على هذا الطلب. لا يمكنك تغييره الآن.",
    },
  },
};

export default data;
