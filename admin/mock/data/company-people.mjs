/**
 * Practice data for people and sites at Al Bayan Security Services (batch C2): employee types,
 * more employees, sites, site supervisors, staff accounts and company roles, leave policies and
 * balances, countries for the address fields, and the company permission catalogue. Fictional
 * Kuwaiti data, created long ago so batch C1's rows stay first in the lists (newest first).
 *
 * Practice accounts (password Maham@12345): "People desk" staff Abeer (employees and site
 * supervisors: see only) and Al Waha's owner Bashayer (two-step on, code 123456) whose employee
 * Rashed can have his password changed.
 *
 * The people and sites of batch C1 are in company-shell.mjs (`67b…`); everything here is `67c2…`.
 */
const PASSWORD = "Maham@12345";
const DAY = 86_400_000;
const now = Date.now();
const oid = (prefix, n) => `${prefix}${n.toString(16).padStart(24 - prefix.length, "0")}`;
/** Older than every C1 row (theirs go back to 2024-01-15 minus 200 days). */
const longAgo = (days) => new Date(Date.UTC(2023, 0, 10) - days * DAY).toISOString();
const fromNow = (days) => new Date(now + days * DAY).toISOString();
const born = (year, month, day) => new Date(Date.UTC(year, month - 1, day)).toISOString();

const BAYAN = oid("67b0", 1);
const WAHA = oid("67b0", 2);
const SHARQ = oid("67b3", 1);
const c1Site = (n) => oid("67b3", n);

export const PEOPLE_DESK_ROLE = oid("67c21", 1);
export const PEOPLE_DESK = oid("67c22", 1);
export const RASHED_WAHA = oid("67c23", 900);

/* Countries, states and cities ---------------------------------------------------------------- */

const country = (n, name, nationality, ar) => ({ _id: oid("67c27", n), name, nationality, ar, isDeleted: 0 });
const countries = [
  country(1, "Kuwait", "Kuwaiti", { name: "الكويت", nationality: "كويتي" }),
  country(2, "India", "Indian", { name: "الهند", nationality: "هندي" }),
  country(3, "Nepal", "Nepalese", { name: "نيبال", nationality: "نيبالي" }),
  country(4, "Philippines", "Filipino", { name: "الفلبين", nationality: "فلبيني" }),
  country(5, "Bangladesh", "Bangladeshi", { name: "بنغلاديش", nationality: "بنغلاديشي" }),
  country(6, "Egypt", "Egyptian", { name: "مصر", nationality: "مصري" }),
  country(7, "Sri Lanka", "Sri Lankan", { name: "سريلانكا", nationality: "سريلانكي" }),
];
const KUWAIT = countries[0]._id;
const INDIA = countries[1]._id;
const NEPAL = countries[2]._id;

const stateRows = [
  [KUWAIT, "Capital Governorate", ["Sharq", "Kuwait City", "Dasman", "Mirqab"]],
  [KUWAIT, "Hawalli Governorate", ["Salmiya", "Hawalli", "Jabriya", "Rumaithiya"]],
  [KUWAIT, "Farwaniya Governorate", ["Farwaniya", "Khaitan", "Jleeb Al-Shuyoukh"]],
  [KUWAIT, "Ahmadi Governorate", ["Fintas", "Mangaf", "Fahaheel", "Abu Halifa"]],
  [KUWAIT, "Jahra Governorate", ["Jahra", "Saad Al Abdullah"]],
  [KUWAIT, "Mubarak Al-Kabeer Governorate", ["Sabah Al-Salem", "Qurain"]],
  [INDIA, "Kerala", ["Kochi", "Thiruvananthapuram", "Kozhikode"]],
  [INDIA, "Tamil Nadu", ["Chennai", "Madurai"]],
  [NEPAL, "Bagmati", ["Kathmandu", "Lalitpur"]],
];
const states = [];
const cities = [];
stateRows.forEach(([countryId, name, cityNames], index) => {
  const state = { _id: oid("67c28", index + 1), countryId, name, isDeleted: 0 };
  states.push(state);
  cityNames.forEach((cityName, cityIndex) => cities.push({ _id: oid("67c29", index * 10 + cityIndex + 1), stateId: state._id, name: cityName, isDeleted: 0 }));
});
const place = (stateIndex, cityIndex) => {
  const state = states[stateIndex];
  const city = cities.filter((entry) => entry.stateId === state._id)[cityIndex];
  const owner = countries.find((entry) => entry._id === state.countryId);
  return { countryId: owner._id, stateId: state._id, cityId: city._id, country: owner.name, state: state.name, city: city.name };
};

/* Leave policies ------------------------------------------------------------------------------ */

const policy = (n, policyName, usableFor, leaveTypes, companyId = BAYAN) => ({
  _id: oid("67c26", n),
  companyId,
  policyName,
  usableFor,
  isActive: 1,
  isDeleted: 0,
  leaveTypes: leaveTypes.map(([leaveCode, leaveName, days]) => ({ leaveCode, leaveName, days })),
});
const leavePolicies = [
  policy(1, "Standard annual leave", 1, [["AL", "Annual leave", 30], ["SL", "Sick leave", 15], ["EL", "Emergency leave", 5]]),
  policy(2, "Night shift leave", 1, [["AL", "Annual leave", 35], ["SL", "Sick leave", 15], ["CL", "Compensatory leave", 10]]),
  policy(3, "First year leave", 1, [["AL", "Annual leave", 21], ["SL", "Sick leave", 10]]),
  policy(4, "Supervisor leave", 2, [["AL", "Annual leave", 35], ["SL", "Sick leave", 15], ["EL", "Emergency leave", 7]]),
  policy(5, "Waha standard leave", 1, [["AL", "Annual leave", 30], ["SL", "Sick leave", 15]], WAHA),
];
const policyRef = (index) => ({ _id: leavePolicies[index]._id, policyName: leavePolicies[index].policyName });

/* Employee types ------------------------------------------------------------------------------ */

const typeTitles = [
  "Security guard",
  "Patrol officer",
  "Reception guard",
  "Driver security",
  "CCTV operator",
  "Female searcher",
  "Gate controller",
  "Event steward",
  "حارس أمن المنشآت الحيوية والمرافق العامة",
  "Night watchman",
  "Fire watch officer",
  "Car park marshal",
  "Mall security",
  "Hospital security",
  "School crossing guard",
  "Bank cash escort",
  "Access control officer",
  "Lifeguard security",
  "Hotel lobby guard",
  "Construction site guard",
  "VIP close protection",
  "Warehouse watchman",
  "Marina patrol",
  "Control room operator",
  "Relief guard",
  "Trainee guard",
];
const guardTypes = typeTitles.map((title, index) => ({
  _id: oid("67c20", index + 1),
  title,
  companyId: BAYAN,
  isActive: [6, 15, 24].includes(index) ? 2 : 1,
  isDeleted: 0,
  createdAt: longAgo(400 - index),
}));
guardTypes.push({ _id: oid("67c20", 99), title: "Security guard", companyId: WAHA, isActive: 1, isDeleted: 0, createdAt: longAgo(300) });
const typeRef = (index) => ({ _id: guardTypes[index]._id, title: guardTypes[index].title });

/* More sites ---------------------------------------------------------------------------------- */

const siteRows = [
  ["Kuwait Towers Visitor Gate", 0, 0, 0.15],
  ["Mubarakiya Market East Entrance", 0, 1, 0.2],
  ["مجمع الراية التجاري - البوابة الشمالية للمواقف", 0, 1, 0.25],
  ["Dasman Palace Road Offices", 0, 2, 0.1],
  ["Mirqab Business Tower", 0, 3, 0.05],
  ["Salmiya Scientific Centre Car Park", 1, 0, 0.5],
  ["Hawalli Central Clinic", 1, 1, 0.08],
  ["Rumaithiya Co-op Warehouse", 1, 3, 0.3],
  ["Jabriya Medical Stores", 1, 2, 0.12],
  ["Khaitan Labour Housing Block 4", 2, 1, 0.4],
  ["Farwaniya Hospital Staff Gate", 2, 0, 0.2],
  ["Jleeb Logistics Yard", 2, 2, 0.6],
  ["Mangaf Beach Residences", 3, 1, 0.35],
  ["Fahaheel Waterfront Mall", 3, 2, 0.45],
  ["Abu Halifa Marina Club", 3, 3, 0.2],
  ["Fintas Primary School", 3, 0, 0.1],
  ["Jahra Industrial Depot", 4, 0, 1],
  ["Saad Al Abdullah Community Centre", 4, 1, 0.15],
  ["Sabah Al-Salem Co-op Society", 5, 0, 0.25],
  ["Qurain Housing Project Phase 2", 5, 1, 0.8],
  ["Al Hamra Tower Loading Bay", 0, 1, 0.07],
  ["Shuwaikh Port Gate 3", 0, 1, 2],
];
const sites = siteRows.map(([name, stateIndex, cityIndex, radiusKm], index) => {
  const where = place(stateIndex, cityIndex);
  return {
    _id: oid("67c24", index + 1),
    name,
    email: `site${index + 5}@albayan-security.example`,
    mobile: `+965 5521${String(1000 + index).padStart(4, "0")}`,
    profileImage: "",
    userType: 6,
    companyId: BAYAN,
    isActive: index % 7 === 6 ? 2 : 1,
    isDeleted: 0,
    google2faStatus: 2,
    language: "en",
    notificationCount: 0,
    attendanceTimezone: "Asia/Kuwait",
    address: { fullAddress: `Block ${index + 2}, Street ${30 + index}, ${where.city}, Kuwait`, country: where.country, state: where.state, city: where.city },
    countryId: where.countryId,
    stateId: where.stateId,
    cityId: where.cityId,
    location: { type: "Point", coordinates: [Number((47.9 + (index % 6) * 0.03).toFixed(4)), Number((29.08 + (index % 9) * 0.03).toFixed(4))] },
    allowedRadius: radiusKm,
    selfieReminderCount: null,
    selfieActionTimeoutMinutes: null,
    qrKey: `practice-qr-site-${index + 5}-not-for-browsers`,
    qrGeneratedAt: longAgo(30 + index),
    createdAt: longAgo(60 + index * 3),
  };
});
const siteRef = (site) => ({ _id: site._id, name: site.name, email: site.email });
/** C1's four sites, by number (1 = Sharq Pearl Residence). */
const c1SiteRef = (n) => ({ _id: c1Site(n), name: ["Sharq Pearl Residence", "Salmiya Gate Offices", "Jabriya Clinic Block C", "Fintas Marina Walk"][n - 1] });

/* More employees ------------------------------------------------------------------------------ */

const employeeRows = [
  ["عبدالرحمن محمد عبدالله الفهد العتيبي", "male", KUWAIT, 0, c1SiteRef(1)],
  ["Mohammed Abdulrahman Abdullah Al-Fahad Al-Otaibi", "male", KUWAIT, 1, c1SiteRef(1)],
  ["Ram Bahadur Thapa Magar", "male", NEPAL, 0, c1SiteRef(1)],
  ["Maria Lourdes Santos Reyes", "female", countries[3]._id, 5, c1SiteRef(2)],
  ["Abdul Karim Hossain", "male", countries[4]._id, 0, siteRef(sites[0])],
  ["Ahmed Samir Abdel Fattah", "male", countries[5]._id, 1, siteRef(sites[1])],
  ["Suresh Kumar Pillai", "male", INDIA, 4, siteRef(sites[2])],
  ["Nimal Perera Jayasuriya", "male", countries[6]._id, 0, siteRef(sites[3])],
  ["Fatma Ali Al Hajeri", "female", KUWAIT, 5, siteRef(sites[5])],
  ["Bishnu Prasad Adhikari", "male", NEPAL, 9, siteRef(sites[5])],
  ["Joel Dela Cruz Mendoza", "male", countries[3]._id, 3, siteRef(sites[6])],
  ["Saleh Mubarak Al Azmi", "male", KUWAIT, 7, siteRef(sites[9])],
  ["Vinod Raghavan Menon", "male", INDIA, 2, siteRef(sites[12])],
  ["Kamal Uddin Chowdhury", "male", countries[4]._id, 0, siteRef(sites[13])],
  ["Tariq Mahmoud El Sayed", "male", countries[5]._id, 10, null],
  ["Hari Krishna Shrestha", "male", NEPAL, 11, siteRef(sites[16])],
  ["Noura Khalid Al Enezi", "female", KUWAIT, 2, c1SiteRef(3)],
  ["Pradeep Kumar Nair", "male", INDIA, 0, c1SiteRef(1)],
];
const guards = employeeRows.map(([name, gender, nationality, typeIndex, site], index) => {
  const permanent = nationality === KUWAIT ? place(1, index % 4) : nationality === INDIA ? place(6, index % 3) : nationality === NEPAL ? place(8, index % 2) : place(1, 0);
  const present = place(index % 6, 0);
  const expired = index % 5 === 3;
  const policyIndex = index % 4 === 1 ? 1 : index % 7 === 5 ? 2 : 0;
  const email = index === 0 ? "abdulrahman.alotaibi@albayan-security.example" : `${name.toLowerCase().replace(/[^a-z]+/g, ".").replace(/^\.|\.$/g, "")}@albayan-security.example`;
  return {
    _id: oid("67c23", index + 1),
    name,
    email,
    mobile: `+965 6612${String(2000 + index).padStart(4, "0")}`,
    profileImage: "",
    userType: 5,
    companyId: BAYAN,
    isActive: index % 9 === 8 ? 2 : 1,
    isDeleted: 0,
    google2faStatus: 2,
    language: "en",
    notificationCount: 0,
    attendanceTimezone: "Asia/Kuwait",
    createdAt: longAgo(10 + index * 4),
    address: { fullAddress: `House ${index + 7}, Street ${index + 2}, ${permanent.city}`, country: permanent.country, state: permanent.state, city: permanent.city },
    countryId: permanent.countryId,
    stateId: permanent.stateId,
    cityId: permanent.cityId,
    permanentAddressLocation: { country: permanent.country, state: permanent.state, city: permanent.city },
    presentAddressLocation: { country: present.country, state: present.state, city: present.city },
    presentAddressCountryId: present.countryId,
    presentAddressStateId: present.stateId,
    presentAddressCityId: present.cityId,
    nationalityDisplay: countries.find((entry) => entry._id === nationality).nationality,
    isDocumentExpired: expired,
    guard: {
      guardNumber: `ABS-${3001 + index}`,
      gender,
      dateOfBirth: born(1975 + (index % 22), (index % 12) + 1, (index % 27) + 1),
      height: String(160 + (index % 25)),
      weight: String(60 + (index % 30)),
      nationality,
      joinDate: longAgo(5 + index * 3),
      notes: index % 4 === 0 ? "Prefers night shifts. First-aid certificate renewed this year." : "",
      civilId: `2${String(85010100000 + index * 1234567).slice(0, 11)}`,
      civilIdExpiryDate: fromNow(expired ? -20 : 220 + index * 7),
      passportNumber: `P${4100000 + index * 7919}`,
      passportExpiryDate: fromNow(500 + index * 11),
      drivingLicence: index % 5 === 0 ? `DL-${78000 + index}` : "",
      drivingLicenceExpiryDate: index % 5 === 0 ? fromNow(index === 10 ? -3 : 380) : null,
      isPresentSameAsPermanent: false,
      presentAddress: { fullAddress: `Flat ${index + 3}, Building ${index + 11}, ${present.city}`, street: `Street ${index + 4}`, zipCode: String(20000 + index * 7) },
      qualification: ["High school", "Diploma in security", "Bachelor of Arts", ""][index % 4],
      experience: index % 12,
      weekOffDays: index % 3 === 0 ? [5] : [5, 6],
      leavePolicyId: leavePolicies[policyIndex]._id,
      siteManagementId: site?._id ?? null,
      assetReturnEnabled: index % 6 === 0 ? true : undefined,
    },
    guardType: typeRef(typeIndex),
    siteDetails: site,
    leavePolicyDetails: policyRef(policyIndex),
    guardDocuments:
      index % 4 === 1
        ? [
            { _id: oid("67c2b", index * 2 + 1), fileUrl: `document/civil_id_${index + 1}.png`, name: "Civil ID (front)" },
            { _id: oid("67c2b", index * 2 + 2), fileUrl: `document/contract_${index + 1}.pdf`, name: "Work contract" },
          ]
        : [],
  };
});
// An Al Waha employee: the two-step owner changes his password in the tests.
guards.push({
  ...guards[2],
  _id: RASHED_WAHA,
  name: "Rashed Hamad Al Ajmi",
  email: "rashed.guard@alwaha-guarding.example",
  mobile: "+965 66129001",
  companyId: WAHA,
  isActive: 1,
  isDocumentExpired: false,
  guard: { ...guards[2].guard, guardNumber: "AWG-1001", leavePolicyId: leavePolicies[4]._id, siteManagementId: null },
  guardType: { _id: oid("67c20", 99), title: "Security guard" },
  siteDetails: null,
  leavePolicyDetails: policyRef(4),
  guardDocuments: [],
});

/** Leave days already taken this year, by employee and leave code (the rest is computed). */
const leaveTaken = Object.fromEntries(guards.map((guard, index) => [guard._id, { AL: (index * 3) % 17, SL: index % 4, EL: index % 2, CL: index % 3 }]));

/* More site supervisors ----------------------------------------------------------------------- */

const supervisorNames = [
  ["Rajesh Kumar Menon", "male", INDIA],
  ["Fahad Saud Al Mutairi", "male", KUWAIT],
  ["Lakshmi Narayanan Iyer", "female", INDIA],
  ["محمد سالم عبدالله الرشيدي", "male", KUWAIT],
  ["Prem Bahadur Gurung", "male", NEPAL],
  ["Hessa Fahad Al Sabah Al Khaldi", "female", KUWAIT],
  ["Ronaldo Garcia Villanueva", "male", countries[3]._id],
  ["Ashraf Mahmoud Hassan", "male", countries[5]._id],
  ["Shafiqul Islam Mia", "male", countries[4]._id],
  ["Thomas Varghese Kurian", "male", INDIA],
  ["Ali Hussain Al Kandari", "male", KUWAIT],
  ["Dinesh Raj Bhandari", "male", NEPAL],
  ["Mariam Yousef Al Shatti", "female", KUWAIT],
  ["Chandana Kumara Silva", "male", countries[6]._id],
  ["Mostafa Adel Ibrahim", "male", countries[5]._id],
  ["Sanjay Gopal Krishnan", "male", INDIA],
  ["Mubarak Faleh Al Hajri", "male", KUWAIT],
  ["Edwin Ramos Aquino", "male", countries[3]._id],
  ["Bikash Tamang Lama", "male", NEPAL],
  ["Abdullah Nasser Al Sabti", "male", KUWAIT],
  ["Ruksana Begum Akter", "female", countries[4]._id],
  ["George Mathew Abraham", "male", INDIA],
  ["Hamad Jaber Al Ali", "male", KUWAIT],
  ["Kiran Thapa Chhetri", "male", NEPAL],
];
const supervisorSites = (index) => {
  const own = [sites[index % sites.length]._id];
  if (index % 3 === 0) own.push(SHARQ);
  if (index % 4 === 1) own.push(sites[(index + 5) % sites.length]._id);
  return own;
};
const siteSupervisors = supervisorNames.map(([name, gender, nationality], index) => {
  const where = place(index % 6, 0);
  return {
    _id: oid("67c25", index + 1),
    name,
    email: `supervisor${index + 3}@albayan-security.example`,
    mobile: `+965 6713${String(3000 + index).padStart(4, "0")}`,
    profileImage: "",
    userType: 8,
    companyId: BAYAN,
    isActive: index % 8 === 7 ? 2 : 1,
    isDeleted: 0,
    google2faStatus: 2,
    language: "en",
    notificationCount: 0,
    attendanceTimezone: "Asia/Kuwait",
    createdAt: longAgo(20 + index * 5),
    address: { fullAddress: `House ${index + 30}, ${where.city}`, country: where.country, state: where.state, city: where.city },
    countryId: where.countryId,
    stateId: where.stateId,
    cityId: where.cityId,
    nationalityDisplay: countries.find((entry) => entry._id === nationality).nationality,
    supervisor: {
      supervisorNumber: `SUP-${401 + index}`,
      gender,
      dateOfBirth: born(1970 + (index % 20), (index % 12) + 1, (index % 26) + 2),
      nationality,
      joinDate: longAgo(index * 6),
      qualification: index % 2 === 0 ? "Diploma in security management" : "",
      experience: 4 + (index % 15),
      weekOffDays: [5],
      leavePolicyId: leavePolicies[3]._id,
      siteManagementIds: supervisorSites(index),
      civilId: `2${String(79020200000 + index * 7654321).slice(0, 11)}`,
      civilIdExpiryDate: fromNow(index % 6 === 4 ? -10 : 300 + index * 5),
      passportNumber: `S${5200000 + index * 6151}`,
      passportExpiryDate: fromNow(700 + index * 3),
      presentAddress: { fullAddress: `Flat ${index + 1}, ${where.city}`, street: "", zipCode: "" },
      isPresentSameAsPermanent: false,
    },
    leavePolicy: policyRef(3),
    documents: [],
  };
});

/* Company roles ------------------------------------------------------------------------------- */

const role = (n, name, permissions, extra = {}) => ({
  _id: oid("67c21", n),
  name,
  status: 1,
  companyId: BAYAN,
  permissions,
  createdAt: longAgo(500 - n),
  ...extra,
});
const DEFAULT_ROLES = ["CEO", "HR", "Finance", "Operations Manager", "General Manager", "Supervisor", "Technical Team", "Engineering Team", "Others"];
const roles = [
  role(1, "People desk", ["company_dashboard", "employee_list", "employee_view", "site_supervisor_list", "site_supervisor_view", "company_profile_view"]),
  ...DEFAULT_ROLES.map((name, index) => role(index + 2, name, ["company_dashboard"], { isDefault: true })),
  role(20, "Site coordinators", ["company_dashboard", "site_list", "site_view", "site_add", "site_update", "site_qr", "employee_list"]),
  role(21, "Night operations", ["company_dashboard", "attendance_list", "employee_list", "sos_list"]),
  role(22, "Payroll office", ["company_dashboard", "payroll_setting_list", "payroll_setting_history_list", "employee_list"]),
  role(23, "مسؤول شؤون الموظفين والمواقع في المنطقة الجنوبية", ["company_dashboard", "employee_list", "employee_view", "employee_add", "employee_update", "site_list"]),
  role(24, "Recruitment", ["company_dashboard", "employee_list", "employee_add", "employee_type_list", "employee_type_add"]),
  role(25, "Staff administrators", ["company_dashboard", "supervisor_list", "supervisor_add", "supervisor_update", "supervisor_role_list"]),
  role(26, "Visitor desk", ["company_dashboard", "visitor_list"]),
  role(27, "Incident response", ["company_dashboard", "incident_report_list", "incident_report_edit"], { status: 2 }),
  role(28, "Asset store", ["company_dashboard", "asset_list", "asset_view", "asset_add"]),
  role(29, "Training team", ["company_dashboard", "employee_list"], { status: 2 }),
  role(30, "Quality audits", ["company_dashboard", "attendance_list", "penalty_list"]),
  role(31, "Customer care", ["company_dashboard", "supervisor_support_ticket_list"]),
];

/* Staff accounts ------------------------------------------------------------------------------ */

const staffRows = [
  ["Abeer Salem Al Fadhli", PEOPLE_DESK_ROLE, "people.desk@albayan-security.example"],
  ["Dalal Ahmad Al Rumaihi", oid("67c21", 3)],
  ["Khalid Yousef Al Bahar", oid("67c21", 2)],
  ["Reem Abdullah Al Ghanim", oid("67c21", 4)],
  ["Jassim Mohammed Al Kharafi", oid("67c21", 5)],
  ["Sara Nabeel Al Ibrahim", oid("67c21", 20)],
  ["Anwar Fawzi Al Nouri", oid("67c21", 21)],
  ["Latifa Saad Al Mudhaf", oid("67c21", 22)],
  ["عبدالله فيصل حمد الصقر المطيري", oid("67c21", 23)],
  ["Bader Waleed Al Sayer", oid("67c21", 24)],
  ["Mona Khaled Al Wazzan", oid("67c21", 25)],
  ["Talal Ibrahim Al Hamad", oid("67c21", 26)],
  ["Huda Sami Al Qattan", oid("67c21", 6)],
  ["Yaqoub Hamad Al Duwaisan", oid("67c21", 7)],
  ["Nadia Fahad Al Roumi", oid("67c21", 8)],
  ["Omar Adel Al Shaya", oid("67c21", 9)],
  ["Ghadeer Mishari Al Asousi", oid("67c21", 10)],
  ["Faisal Jamal Al Marzouq", oid("67c21", 28)],
  ["Shaikha Nawaf Al Sabah", oid("67c21", 30)],
  ["Mishari Bader Al Ateeqi", oid("67c21", 31)],
  ["Wafa Hussain Al Saleh", oid("67c21", 29)],
  ["Hamad Turki Al Enezi", oid("67c21", 27)],
  ["Ebtisam Ali Al Mulla", oid("67c21", 20)],
  ["Naser Qais Al Muhanna", oid("67c21", 21)],
];
const staff = staffRows.map(([name, roleId, email], index) => ({
  _id: oid("67c22", index + 1),
  name,
  email: email ?? `staff${index + 3}@albayan-security.example`,
  mobile: `+965 5614${String(4000 + index).padStart(4, "0")}`,
  userType: 4,
  roleId,
  companyId: BAYAN,
  createdBy: BAYAN,
  password: index === 0 ? PASSWORD : undefined,
  profileImage: "",
  isActive: index % 10 === 9 ? 2 : 1,
  isDeleted: 0,
  google2faStatus: 2,
  google2faSecret: "",
  language: "en",
  notificationCount: 0,
  attendanceTimezone: "Asia/Kuwait",
  createdAt: longAgo(15 + index * 4),
}));

/* The company permission catalogue (type 2), as GET /permission/list groups it ---------------- */

const MODULES = [
  [/^(company_dashboard|sos_list|employee_availability_list)$/, "Dashboard", "لوحة التحكم"],
  [/^employee_type_/, "Employee Type", "نوع الموظف"],
  [/^(employee_list_notes|add_notes|edit_notes|delete_notes)$/, "Notes", "الملاحظات"],
  [/^(employee_|expire_document_notification$|supervisor_employee_changes_password$)/, "Guard", "الحارس"],
  [/^site_supervisor_/, "Site Supervisor", "مشرف الموقع"],
  [/^(site_|supervisor_site_changes_password$)/, "Site Management", "إدارة الموقع"],
  [/^supervisor_support_ticket_/, "Support", "الدعم"],
  [/^(supervisor_role_|supervisor_list|supervisor_add|supervisor_update|supervisor_delete|supervisor_supervisor_changes_password)/, "Member", "العضو"],
  [/^(shifting_|instruction_|scheduling_)/, "Scheduling", "الجدولة"],
  [/^(attendance_|manual_entry_|missed_selfie_|peer_verification_)/, "Attendance", "الحضور"],
  [/^leave_/, "Leave", "الإجازات"],
  [/^payroll_/, "Payroll", "الرواتب"],
  [/^task_/, "Task", "المهام"],
  [/^visitor_/, "Visitor", "الزوار"],
  [/^penalty_/, "Penalty", "الجزاءات"],
  [/^incident_report_/, "Incident Report", "تقارير الحوادث"],
  [/^asset_/, "Asset", "الأصول"],
  [/^delivery_/, "Delivery", "التوصيل"],
  [/^(complaint_|view_request_profile_list|request_profile_status_action|account_delete_req_)/, "Requests", "الطلبات"],
  [/(news|announcement)/, "News", "الأخبار"],
  [/(policy|policies)/i, "Policy", "السياسات"],
  [/^company_send_/, "Send", "الإرسال"],
  [/^company_cms_/, "CMS", "الصفحات"],
  [/./, "Company", "الشركة"],
];
const ACTIONS = [
  [/_(list|List)$|^.*_create_list$/, "عرض"],
  [/_view(_details)?$/, "عرض التفاصيل"],
  [/_add$|^add_/, "إضافة"],
  [/_(update|upsert|edit)$|^edit_/, "تعديل"],
  [/_delete$|^delete_/, "حذف"],
  [/status/, "تفعيل أو إيقاف"],
  [/password/, "تغيير كلمة المرور"],
];
const permissionNames = `company_dashboard company_profile_view company_profile_update company_changes_password company_setting_view company_setting_update employee_type_list employee_type_add employee_type_update employee_type_delete employee_list employee_view employee_add employee_update employee_change_password employee_delete site_list site_view site_add site_update site_delete site_qr shifting_list shifting_add shifting_update shifting_delete instruction_list instruction_add instruction_update instruction_delete scheduling_list scheduling_add scheduling_update scheduling_delete leave_policy_list leave_policy_upsert policy_create_list policy_list policy_List add_policy edit_policy delete_policy policy_status status_policy leave_list leave_view leave_add leave_update leave_status_update payroll_setting_list payroll_setting_add payroll_setting_update payroll_setting_history_list payroll_summary payroll_release task_main_list task_main_add task_main_update task_main_delete task_scheduled_list task_scheduled_delete availability_setting_view availability_setting_update holiday_setting_view holiday_setting_update common_setting_view common_setting_update grace_setting_view grace_setting_update selfie_reminder_setting_view selfie_reminder_setting_update leave_setting_view leave_setting_update visitor_list visitor_delete attendance_list attendance_delete attendance_upsert_manual attendance_approval_list attendance_approval_add manual_entry_list manual_entry_add complaint_list complaint_view_details complaint_reply complaint_delete supervisor_role_list supervisor_role_add supervisor_role_update supervisor_role_delete supervisor_list supervisor_add supervisor_update supervisor_delete supervisor_support_ticket_list supervisor_support_ticket_send_message supervisor_support_ticket_view_chat supervisor_support_ticket_close supervisor_support_ticket_add company_cms_page_view company_cms_update sos_list supervisor_employee_changes_password supervisor_site_changes_password supervisor_supervisor_changes_password employee_availability_list supervisor_company_changes_password admin_changes_password employee_list_notes add_notes edit_notes delete_notes penalty_list penalty_view penalty_review penalty_add penalty_option_list penalty_option_add penalty_option_update incident_report_list incident_report_edit incident_report_delete incident_report_assign incident_report_history incident_report_add_edit_responce account_delete_req_list account_delete_req_approve_reject view_request_profile_list request_profile_status_action news_create_list edit_news delete_news add_news status_news announcement_create_list add_announcement edit_announcement delete_announcement status_announcement company_send_email_list company_send_email_add company_send_notification_list company_send_notification_add asset_list asset_view asset_add asset_update asset_delete asset_assign asset_category_list asset_category_add asset_category_update delivery_list delivery_view delivery_type_list delivery_type_add delivery_type_update site_supervisor_list site_supervisor_view site_supervisor_add site_supervisor_update site_supervisor_delete site_supervisor_changes_password peer_verification_list peer_verification_view peer_verification_add peer_verification_update peer_verification_close expire_document_notification missed_selfie_list missed_selfie_send`.split(" ");
const permissions = permissionNames.map((permissionName, index) => {
  const [, moduleEn, moduleAr] = MODULES.find(([pattern]) => pattern.test(permissionName));
  const action = ACTIONS.find(([pattern]) => pattern.test(permissionName));
  const subject = permissionName.replace(/_/g, " ");
  return {
    _id: oid("67c2a", index + 1),
    permissionName,
    type: 2,
    status: 1,
    isDeleted: 0,
    en: { moduleName: moduleEn, showName: subject.charAt(0).toUpperCase() + subject.slice(1) },
    ar: { moduleName: moduleAr, showName: action ? `${action[1]} (${subject})` : subject },
  };
});

const data = {
  guards,
  sites,
  roles,
  permissions,
  companyPatches: { [BAYAN]: { siteLimit: 40, guardLimit: 150 } },
  // Staff sit next to C1's site supervisors, outside `users`, so the Admin "All accounts" practice
  // list keeps its own rows (mock/lib/helpers.mjs allPeople still signs them in).
  companyShell: { siteSupervisors, staff },
  guardTypes,
  companyPeople: { leavePolicies, leaveTaken, countries, states, cities },
  messages: {
    en: {
      "guard.Guard_list": "Guard list.",
      "guard.Guard_added": "The employee was added.",
      "guard.Guard_updated": "The employee was saved.",
      "guard.Guard_activated": "The employee was turned on.",
      "guard.Guard_deactivated": "The employee was turned off.",
      "guard.Guard_deleted": "The employee was deleted.",
      "guard.guard_limit_reached": "Your package allows no more employees. Turn one off or upgrade the package.",
      "guard.Guard_not_found": "Employee not found.",
      "guard.email_already_exists": "This email is already used by another account.",
      "guard.mobile_already_exists": "This mobile number is already used by another account.",
      "guard.guard_number_exists": "This employee number is already used.",
      "guard.notification_sent": "The reminder was sent.",
      "guardType.added": "The employee type was added.",
      "guardType.updated": "The employee type was saved.",
      "guardType.activated": "The employee type was turned on.",
      "guardType.deactivated": "The employee type was turned off.",
      "guardType.deleted": "The employee type was deleted.",
      "guardType.already_exists": "An employee type with this name already exists.",
      "guardType.not_found": "Employee type not found.",
      "site.Site_added": "The site was added.",
      "site.Site_updated": "The site was saved.",
      "site.Site_activated": "The site was turned on.",
      "site.Site_deactivated": "The site was turned off.",
      "site.Site_deleted": "The site was deleted.",
      "site.site_limit_reached": "Your package allows no more sites.",
      "site.qr_regenerated": "A new QR code was made.",
      "siteSupervisor.added": "The site supervisor was added.",
      "siteSupervisor.updated": "The site supervisor was saved.",
      "siteSupervisor.activated": "The site supervisor was turned on.",
      "siteSupervisor.deactivated": "The site supervisor was turned off.",
      "siteSupervisor.deleted": "The site supervisor was deleted.",
      "siteSupervisor.not_found": "Site supervisor not found.",
      "leave.policy_changed": "The leave policy was changed.",
      "leave.policy_not_found": "Leave policy not found.",
      "validation.field_required": "This field is required.",
      "validation.invalid_value": "This value is not valid.",
    },
    ar: {
      "guard.Guard_list": "قائمة الحراس.",
      "guard.Guard_added": "أُضيف الموظف.",
      "guard.Guard_updated": "حُفظ الموظف.",
      "guard.Guard_activated": "فُعّل الموظف.",
      "guard.Guard_deactivated": "أُوقف الموظف.",
      "guard.Guard_deleted": "حُذف الموظف.",
      "guard.guard_limit_reached": "لا تسمح باقتك بمزيد من الموظفين. أوقف أحدهم أو رقِّ الباقة.",
      "guard.Guard_not_found": "الموظف غير موجود.",
      "guard.email_already_exists": "هذا البريد الإلكتروني مستخدم في حساب آخر.",
      "guard.mobile_already_exists": "رقم الجوال هذا مستخدم في حساب آخر.",
      "guard.guard_number_exists": "رقم الموظف هذا مستخدم.",
      "guard.notification_sent": "أُرسل التذكير.",
      "guardType.added": "أُضيف نوع الموظف.",
      "guardType.updated": "حُفظ نوع الموظف.",
      "guardType.activated": "فُعّل نوع الموظف.",
      "guardType.deactivated": "أُوقف نوع الموظف.",
      "guardType.deleted": "حُذف نوع الموظف.",
      "guardType.already_exists": "يوجد نوع موظف بهذا الاسم.",
      "guardType.not_found": "نوع الموظف غير موجود.",
      "site.Site_added": "أُضيف الموقع.",
      "site.Site_updated": "حُفظ الموقع.",
      "site.Site_activated": "فُعّل الموقع.",
      "site.Site_deactivated": "أُوقف الموقع.",
      "site.Site_deleted": "حُذف الموقع.",
      "site.site_limit_reached": "لا تسمح باقتك بمزيد من المواقع.",
      "site.qr_regenerated": "أُنشئ رمز QR جديد.",
      "siteSupervisor.added": "أُضيف مشرف الموقع.",
      "siteSupervisor.updated": "حُفظ مشرف الموقع.",
      "siteSupervisor.activated": "فُعّل مشرف الموقع.",
      "siteSupervisor.deactivated": "أُوقف مشرف الموقع.",
      "siteSupervisor.deleted": "حُذف مشرف الموقع.",
      "siteSupervisor.not_found": "مشرف الموقع غير موجود.",
      "leave.policy_changed": "تغيّرت سياسة الإجازات.",
      "leave.policy_not_found": "سياسة الإجازات غير موجودة.",
      "validation.field_required": "هذا الحقل مطلوب.",
      "validation.invalid_value": "هذه القيمة غير صحيحة.",
    },
  },
};

export default data;
