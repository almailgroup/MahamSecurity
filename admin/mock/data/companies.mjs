/**
 * Fictional Kuwaiti security companies (COMPANY users, userType 3), their Company documents
 * (company name and attendance time zone), revenue rows (PackageSummary), employee types,
 * employees (GUARD, 5), sites (SITE_MANAGEMENT, 6) and site supervisors (8).
 * End dates are counted from the day the practice server starts, so "ends in 10 days" stays true.
 */
import { packageIds } from "./packages.mjs";

const DAY = 86_400_000;
const PASSWORD = "Secret@123";
const now = Date.now();

/** Midnight in Kuwait (UTC+3, no daylight saving) `offset` days from today, as the old portal sends it. */
function kuwaitDay(offset) {
  const kuwaitNow = new Date(now + 3 * 3_600_000);
  const midnightUtc = Date.UTC(kuwaitNow.getUTCFullYear(), kuwaitNow.getUTCMonth(), kuwaitNow.getUTCDate());
  return new Date(midnightUtc + offset * DAY - 3 * 3_600_000).toISOString();
}

const oid = (prefix, n) => `${prefix}${n.toString(16).padStart(24 - prefix.length, "0")}`;

const prices = {
  starter: 15,
  basic: 25.5,
  silver: 49.75,
  gold: 120,
  platinum: 249.5,
  enterprise: 1250,
  events: 7.125,
  retired: 10,
};
const limits = {
  starter: [10, 1],
  basic: [25, 3],
  silver: [50, 5],
  gold: [150, 15],
  platinum: [400, 40],
  enterprise: [99999, 99999],
  events: [5, 1],
  retired: [8, 1],
};

// [company name, owner, email, mobile, on?, package, end in days, time zone]
const rows = [
  [
    "Al Noor Security Services",
    "Abdullah Salem Al Enezi",
    "owner@alnoor-security.example",
    "+965 50112233",
    true,
    "gold",
    75,
  ],
  [
    "شركة الدرع الخليجي للحراسات الأمنية والخدمات المتكاملة",
    "خالد ناصر الرشيدي",
    "info@gulf-shield-guards.example",
    "+965 51223344",
    true,
    "platinum",
    200,
  ],
  [
    "Kuwait Guardian Facility Protection & Event Security Company W.L.L.",
    "Mohammed Yousef Al Shammari",
    "contact@kuwait-guardian.example",
    "+965 52334455",
    true,
    "silver",
    10,
  ],
  ["Sahara Shield Security", "Faisal Al Azmi", "faisal@sahara-shield.example", "+965 53445566", false, "basic", -20],
  ["Falcon Eye Security", "Hamad Al Ajmi", "hamad@falcon-eye.example", "+965 54556677", true, "starter", 0],
  ["Al Ahmadi Protection Co.", "Saad Al Hajri", "saad@ahmadi-protection.example", "+965 55667788", true, "gold", 300],
  ["Bayan Safe Guard", "Nasser Al Dosari", "nasser@bayan-safeguard.example", "+965 56778899", true, "basic", -3],
  ["شركة الأمان الكويتية", "يوسف عبدالعزيز الكندري", "yousef@alaman-kw.example", "+965 57889900", true, "silver", 40],
  [
    "Gulf Pearl Security Services",
    "Ali Hussain Dashti",
    "ali@gulfpearl-security.example",
    "+965 58990011",
    true,
    "gold",
    120,
  ],
  ["Hawally Night Watch", "Bader Al Otaibi", "bader@hawally-watch.example", "+965 59001122", false, "starter", 30],
  ["Marina Coastal Security", "Talal Al Fadhli", "talal@marina-coastal.example", "+965 60112233", true, "events", 5],
  ["Jahra Desert Patrol", "Mubarak Al Mutairi", "mubarak@jahra-patrol.example", "+965 61223344", true, "basic", 60],
  ["Salmiya Secure Solutions", "Ahmad Behbehani", "ahmad@salmiya-secure.example", "+965 62334455", true, "silver", 90],
  [
    "Capital Tower Concierge & Security",
    "Reem Al Qattan",
    "reem@capital-tower.example",
    "+965 63445566",
    true,
    "platinum",
    365,
  ],
  ["Fintas Guard Services", "Omar Al Khaldi", "omar@fintas-guard.example", "+965 64556677", true, "starter", -45],
  ["شركة النخبة للحماية", "سارة محمد البناي", "sara@alnukhba-protection.example", "+965 65667788", true, "gold", 12],
  [
    "Shuwaikh Port Security",
    "Jassim Al Bahar",
    "jassim@shuwaikh-port.example",
    "+965 66778899",
    true,
    "enterprise",
    500,
  ],
  [
    "Mangaf Residential Watch",
    "Ibrahim Al Rashed",
    "ibrahim@mangaf-watch.example",
    "+965 67889900",
    false,
    "basic",
    -100,
  ],
  [
    "Al Kout Mall Security Team",
    "Waleed Al Ghanim",
    "waleed@alkout-security.example",
    "+965 90112233",
    true,
    "silver",
    25,
  ],
  [
    "Sabah Al-Salem Guards",
    "Hussain Ashkanani",
    "hussain@sabahalsalem-guards.example",
    "+965 91223344",
    true,
    "basic",
    150,
  ],
  ["Avenues District Patrol", "Noura Al Saleh", "noura@avenues-patrol.example", "+965 92334455", true, "gold", 8],
  ["Wafra Farms Protection", "Majed Al Harbi", "majed@wafra-farms.example", "+965 93445566", true, "starter", 200],
  [
    "Abdali Border Logistics Security",
    "Turki Al Shimmari",
    "turki@abdali-logistics.example",
    "+965 94556677",
    true,
    "silver",
    33,
  ],
  [
    "شركة السور الحصين للخدمات الأمنية",
    "منيرة عبدالله الهاجري",
    "munira@alsoor-security.example",
    "+965 95667788",
    true,
    "basic",
    70,
  ],
  ["Kuwait City Event Stewards", "Dalal Al Awadhi", "dalal@kc-stewards.example", "+965 96778899", true, "events", -1],
  ["Ras Salmiya Marine Guard", "Fawaz Al Zaabi", "fawaz@ras-marine.example", "+965 97889900", false, "silver", 15],
  ["Egaila Smart Security", "Hamoud Al Shatti", "hamoud@egaila-smart.example", "+965 98990011", true, "gold", 45],
  ["Khaitan Community Watch", "Raed Al Failakawi", "raed@khaitan-watch.example", "+965 99001122", true, "starter", 90],
  [
    "Al Rai Industrial Security",
    "Saleh Al Mulla",
    "saleh@alrai-industrial.example",
    "+965 50223311",
    true,
    "retired",
    20,
  ],
  [
    "Mishref Exhibition Security",
    "Yaqoub Marafie",
    "yaqoub@mishref-expo.example",
    "+965 51334422",
    true,
    "platinum",
    240,
  ],
];

export const companyIds = rows.map((_, index) => oid("66c0", index + 1));
/** The existing practice company account (mock/data/auth.mjs). */
const GULF_SHIELD = "65f0a1b2c3d4e5f607182907";

const companyUsers = rows.map(([, owner, email, mobile, on, plan, endIn], index) => ({
  _id: companyIds[index],
  name: owner,
  email,
  mobile,
  password: PASSWORD,
  userType: 3,
  isActive: on ? 1 : 2,
  isDeleted: 0,
  roleId: null,
  google2faStatus: 2,
  google2faSecret: "",
  language: "en",
  notificationCount: 0,
  profileImage: index % 4 === 0 ? `profile/company_${index + 1}.png` : "",
  packageId: packageIds[plan],
  guardLimit: limits[plan][0],
  siteLimit: limits[plan][1],
  expiryDate: kuwaitDay(endIn),
  // The first company joined an hour ago ("1 new today"); the rest about every 3 weeks before that.
  createdAt: new Date(index === 0 ? now - 3_600_000 : now - index * 23 * DAY).toISOString(),
}));

/** Company documents (models/companyModel.ts): company name and attendance time zone, by company user id. */
const companyDetails = Object.fromEntries(
  rows.map(([name], index) => [
    companyIds[index],
    {
      companyName: name,
      attendanceTimezone: index === 12 ? "Asia/Riyadh" : index === 22 ? "Asia/Dubai" : "Asia/Kuwait",
    },
  ]),
);
companyDetails[GULF_SHIELD] = { companyName: "Gulf Shield Security Co.", attendanceTimezone: "Asia/Kuwait" };

/** Fields the practice company account in auth.mjs does not have yet. */
const companyPatches = {
  [GULF_SHIELD]: {
    packageId: packageIds.basic,
    guardLimit: 25,
    siteLimit: 3,
    expiryDate: kuwaitDay(60),
    createdAt: "2025-03-02T08:15:00.000Z",
  },
};

/** Revenue rows: one per company when it got its package, plus a few renewals. */
const packageSummaries = [
  ...companyUsers.map((company, index) => {
    const plan = rows[index][5];
    return {
      _id: oid("66d0", index + 1),
      company: company._id,
      package: company.packageId,
      amount: prices[plan],
      createdAt: company.createdAt,
    };
  }),
  {
    _id: oid("66d0", 101),
    company: GULF_SHIELD,
    package: packageIds.basic,
    amount: 25.5,
    createdAt: "2025-03-02T08:15:00.000Z",
  },
  {
    _id: oid("66d0", 102),
    company: companyIds[5],
    package: packageIds.gold,
    amount: 120,
    createdAt: new Date(now - 40 * DAY).toISOString(),
  },
  {
    _id: oid("66d0", 103),
    company: companyIds[13],
    package: packageIds.platinum,
    amount: 249.5,
    createdAt: new Date(now - 70 * DAY).toISOString(),
  },
];

/* ---------------------------------------------------------------------------------------------- */
/* Employees, employee types, sites and supervisors of the first three companies                  */
/* ---------------------------------------------------------------------------------------------- */

const typeNames = ["Security guard", "Shift supervisor", "Patrol driver", "Reception officer"];
const guardTypes = [];
const sites = [];
const guards = [];
const siteSupervisors = [];

const siteNames = [
  "Salmiya Corniche Tower A",
  "Hawally Business Centre",
  "Shuwaikh Industrial Warehouse 12",
  "Kuwait City Financial Plaza – North Gate",
  "Mishref Residential Compound",
  "Fahaheel Waterfront Mall",
  "برج الحمراء التجاري – المدخل الرئيسي",
  "Jabriya Medical Clinic",
  "Egaila Beach Chalets",
  "Ahmadi Oil Services Yard",
  "Mangaf Family Housing",
  "Sharq Marina Offices",
];
const areas = [
  "Salmiya",
  "Hawally",
  "Shuwaikh",
  "Kuwait City",
  "Mishref",
  "Fahaheel",
  "Sharq",
  "Jabriya",
  "Egaila",
  "Ahmadi",
  "Mangaf",
  "Sharq",
];

const people = [
  ["Ravi Kumar Nair", "male", "Indian"],
  ["Mohammed Abdul Rahman", "male", "Egyptian"],
  ["Suresh Bahadur Thapa", "male", "Nepalese"],
  ["Joel Santos Reyes", "male", "Filipino"],
  ["أحمد حسن العلي", "male", "Kuwaiti"],
  ["Fatima Zahra Benali", "female", "Moroccan"],
  ["Imran Khan Yousafzai", "male", "Pakistani"],
  ["Anil Kumar Sharma", "male", "Indian"],
  ["Maria Lourdes Dela Cruz", "female", "Filipino"],
  ["Bishnu Prasad Gurung", "male", "Nepalese"],
  ["Khaled Mahmoud Saeed", "male", "Jordanian"],
  ["Rajesh Pillai", "male", "Indian"],
  ["عبدالرحمن يوسف الصباغ", "male", "Syrian"],
  ["Sunita Devi Rai", "female", "Nepalese"],
  ["Tariq Mehmood", "male", "Pakistani"],
  ["Hassan Ali Abdi", "male", "Somali"],
  ["Prakash Shrestha", "male", "Nepalese"],
  ["Nabil Fawzi Haddad", "male", "Lebanese"],
  ["Ramesh Babu Reddy", "male", "Indian"],
  ["Jun Mark Villanueva", "male", "Filipino"],
  ["Samir Ahmed Mostafa", "male", "Egyptian"],
  ["Dinesh Tamang", "male", "Nepalese"],
  ["Ayesha Siddiqa", "female", "Bangladeshi"],
  ["Vijay Anand Menon", "male", "Indian"],
  ["Mostafa Kamal Hossain", "male", "Bangladeshi"],
  ["Noel Garcia Bautista", "male", "Filipino"],
  ["يوسف محمد القحطاني", "male", "Saudi"],
  ["Karim Abdel Aziz", "male", "Egyptian"],
  ["Gopal Krishna Iyer", "male", "Indian"],
  ["Hari Bahadur Magar", "male", "Nepalese"],
];

function addCompanyStaff(companyIndex, { employees, siteCount, supervisors }) {
  const companyId = companyIds[companyIndex];
  const n = companyIndex + 1;
  const types = typeNames.map((title, index) => {
    const type = { _id: oid(`66e${n}`, index + 1), title, companyId, isActive: 1, isDeleted: 0 };
    guardTypes.push(type);
    return type;
  });
  const companySites = siteNames.slice(0, siteCount).map((name, index) => {
    const site = {
      _id: oid(`66f${n}`, index + 1),
      name,
      email: `site${index + 1}@company${n}.example`,
      mobile: `+965 2${n}${String(400000 + index * 1111).slice(0, 6)}`,
      profileImage: "",
      userType: 6,
      companyId,
      isActive: index === siteCount - 1 ? 2 : 1,
      isDeleted: 0,
      address: {
        fullAddress: `Block ${index + 2}, Street ${10 + index}, ${areas[index]}, Kuwait`,
        country: "Kuwait",
        state: index % 2 === 0 ? "Hawalli Governorate" : "Capital Governorate",
        city: areas[index],
      },
      location: { type: "Point", coordinates: [47.95 + index * 0.012, 29.3 + index * 0.008] },
      allowedRadius: [0.2, 0.5, 1, 0.3][index % 4],
      selfieReminderCount: index % 3 === 0 ? 3 : null,
      selfieActionTimeoutMinutes: index % 3 === 0 ? 10 : null,
      qrKey: "practice-qr-secret-not-for-browsers",
      createdAt: new Date(now - (300 - index * 9) * DAY).toISOString(),
    };
    sites.push(site);
    return site;
  });
  for (let index = 0; index < supervisors; index += 1) {
    siteSupervisors.push({
      _id: oid(`66a${n}`, index + 1),
      companyId,
      userType: 8,
      isActive: 1,
      isDeleted: 0,
      createdAt: new Date(now - index * 50 * DAY).toISOString(),
    });
  }
  for (let index = 0; index < employees; index += 1) {
    const [name, gender, nationality] = people[index % people.length];
    const site = companySites.length > 0 ? companySites[index % companySites.length] : null;
    const type = types[index % 7 === 0 ? 1 : index % 5 === 0 ? 2 : index % 9 === 0 ? 3 : 0];
    const expired = index % 6 === 2;
    guards.push({
      _id: oid(`66g${n}`.replace("g", "9"), index + 1),
      name,
      email: `${
        name
          .toLowerCase()
          .replace(/[^a-z]+/g, ".")
          .replace(/^\.|\.$/g, "") || `employee${index + 1}`
      }${index + 1}@company${n}.example`,
      mobile: `+965 6${n}${String(100000 + index * 731).slice(0, 6)}`,
      profileImage: "",
      userType: 5,
      companyId,
      isActive: index % 8 === 7 ? 2 : 1,
      isDeleted: 0,
      createdAt: new Date(now - (index * 11 + 1) * DAY).toISOString(),
      address: {
        fullAddress: `Building ${12 + index}, ${areas[index % areas.length]}, Kuwait`,
        country: "Kuwait",
        state: "Hawalli",
        city: areas[index % areas.length],
      },
      permanentAddressLocation: {
        country: nationality === "Kuwaiti" ? "Kuwait" : "India",
        state: "Kerala",
        city: "Kochi",
      },
      presentAddressLocation: { country: "Kuwait", state: "Hawalli", city: areas[index % areas.length] },
      nationalityDisplay: nationality,
      isDocumentExpired: expired,
      guard: {
        guardNumber: `${["ANS", "DKH", "KGF"][companyIndex] ?? "EMP"}-${1001 + index}`,
        gender,
        dateOfBirth: new Date(Date.UTC(1975 + (index % 25), index % 12, 1 + (index % 27))).toISOString(),
        height: `${165 + (index % 20)} cm`,
        weight: `${62 + (index % 25)} kg`,
        joinDate: new Date(now - (index * 37 + 20) * DAY).toISOString(),
        notes: index % 4 === 0 ? "Prefers night shifts. First-aid certificate renewed this year." : "",
        language: ["English", "Arabic", "Hindi", "Nepali"][index % 4],
        civilId: `2${String(85010100000 + index * 1234567).slice(0, 11)}`,
        civilIdExpiryDate: new Date(now + (expired ? -30 : 200 + index * 5) * DAY).toISOString(),
        passportNumber: `P${String(4000000 + index * 7919)}`,
        passportExpiryDate: new Date(now + (600 + index * 9) * DAY).toISOString(),
        drivingLicence: index % 5 === 0 ? `DL-${77000 + index}` : "",
        drivingLicenceExpiryDate: index % 5 === 0 ? new Date(now + 400 * DAY).toISOString() : null,
        presentAddress: { fullAddress: `Flat ${index + 3}, ${areas[index % areas.length]}, Kuwait` },
        qualification: ["High school", "Diploma in security", "Bachelor of Arts", ""][index % 4],
        experience: index % 12,
        weekOffDays: index % 3 === 0 ? [5] : [5, 6],
      },
      guardType: { _id: type._id, title: type.title },
      siteDetails: site ? { _id: site._id, name: site.name, email: site.email } : null,
      leavePolicyDetails: index % 3 === 0 ? { _id: oid("66b5", 1), policyName: "Standard annual leave" } : null,
      guardDocuments:
        index % 4 === 1
          ? [
              { fileUrl: `documents/civil_id_${index + 1}.png`, name: "Civil ID (front)" },
              { fileUrl: `documents/contract_${index + 1}.pdf`, name: "Work contract" },
            ]
          : [],
    });
  }
}

addCompanyStaff(0, { employees: 28, siteCount: 12, supervisors: 4 });
addCompanyStaff(1, { employees: 6, siteCount: 3, supervisors: 1 });
addCompanyStaff(2, { employees: 3, siteCount: 2, supervisors: 1 });

const data = {
  users: companyUsers,
  companyDetails,
  companyPatches,
  packageSummaries,
  guardTypes,
  guards,
  sites,
  siteSupervisors,
  messages: {
    en: {
      "company.Company_created": "Company created successfully.",
      "company.Company_not_found": "Company not found.",
      "company.Company_updated": "Company updated successfully.",
      "company.Company_deleted": "Company deleted successfully.",
      "company.Invalid_user_id": "Invalid user id.",
      "company.Company_activated_successfully": "Company activated successfully.",
      "company.Company_deactivated_successfully": "Company deactivated successfully.",
      "company.package_not_found": "Package not found.",
      "company.expiry_date_required_for_package_change": "Expiry date is required to change the package.",
      "error.package_not_found": "Package not found.",
      "error.expiry_date_must_be_future": "Expiry date must be in the future.",
      "error.internal_server_error": "Internal server error.",
      "dashboard.Data_fetched_successfully": "Admin Dashboard data fetched successfully",
      "validation.name_required": "Name is required.",
      "validation.name_min": "Name must be at least 2 characters long",
      "validation.name_max": "Name cannot exceed 50 characters",
      "validation.name_no_special_characters": "Digits and special characters are not allowed.",
      "validation.companyName_required": "Company name is required.",
      "validation.companyName_min_length": "Company name must be at least 2 characters long.",
      "validation.companyName_max_length": "Company name cannot exceed 100 characters.",
      "validation.companyName_invalid":
        "Company name must include letters and may contain numbers, spaces, and . & ' - ( ).",
      "validation.email_required": "Email is required!",
      "validation.email_max": "Email cannot exceed 100 characters",
      "validation.password_required": "Password is required.",
      "validation.phone_required": "Phone is required.",
      "validation.phone_min": "Phone must be at least 8 characters long",
      "validation.phone_max": "Phone cannot exceed 20 characters",
      "validation.expiry_date_required": "Expiry date is required.",
      "validation.timezone_invalid": "validation.timezone_invalid",
      "guard.Guard_not_found": "Employee not found.",
      "site.Site_not_found": "Site not found.",
    },
    ar: {
      "company.Company_created": "تم إنشاء الشركة بنجاح",
      "company.Company_not_found": "الشركة غير موجودة",
      "company.Company_updated": "تم تحديث الشركة بنجاح",
      "company.Company_deleted": "تم حذف الشركة بنجاح",
      "company.Invalid_user_id": "معرّف المستخدم غير صالح",
      "company.Company_activated_successfully": "تم تفعيل الشركة بنجاح",
      "company.Company_deactivated_successfully": "تم إيقاف الشركة بنجاح",
      "company.package_not_found": "الباقة غير موجودة",
      "company.expiry_date_required_for_package_change": "تاريخ الانتهاء مطلوب لتغيير الباقة",
      "error.package_not_found": "الباقة غير موجودة.",
      "error.expiry_date_must_be_future": "يجب أن يكون تاريخ الانتهاء في المستقبل.",
      "error.internal_server_error": "خطأ داخلي في السيرفر.",
      "dashboard.Data_fetched_successfully": "تم جلب بيانات لوحة تحكم الأدمن بنجاح",
      "validation.name_required": "الاسم مطلوب.",
      "validation.name_min": "الاسم يجب ألا يقل عن حرفين",
      "validation.name_max": "الاسم لا يمكن أن يتجاوز 50 حرفاً",
      "validation.name_no_special_characters": "الأرقام والرموز الخاصة غير مسموح بها.",
      "validation.companyName_required": "اسم الشركة مطلوب",
      "validation.companyName_min_length": "اسم الشركة يجب أن يكون حرفين على الأقل.",
      "validation.companyName_max_length": "اسم الشركة ما يتجاوز 100 حرف",
      "validation.companyName_invalid":
        "يجب أن يتضمن اسم الشركة حروفًا، ويمكن أن يحتوي على أرقام ومسافات و . & ' - ( ).",
      "validation.email_required": "البريد الإلكتروني مطلوب!",
      "validation.email_max": "البريد الإلكتروني لا يمكن أن يتجاوز 100 حرف",
      "validation.password_required": "كلمة المرور مطلوبة.",
      "validation.phone_required": "رقم الهاتف مطلوب.",
      "validation.phone_min": "رقم الهاتف يجب ألا يقل عن 8 أحرف",
      "validation.phone_max": "رقم الهاتف لا يمكن أن يتجاوز 20 حرفاً",
      "validation.expiry_date_required": "تاريخ الانتهاء مطلوب",
      "validation.timezone_invalid": "validation.timezone_invalid",
      "guard.Guard_not_found": "الموظف غير موجود",
      "site.Site_not_found": "الموقع غير موجود",
    },
  },
};

export default data;
