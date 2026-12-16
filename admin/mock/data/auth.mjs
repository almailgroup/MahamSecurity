/**
 * Fictional people for the practice server. Every password is the fake test password Secret@123.
 * The two-step account accepts the fixed test code 123456 (practice server only).
 * Ids are 24 hex characters like the backend's Mongo ids.
 */
const PASSWORD = "Secret@123";
const created = "2025-03-02T08:15:00.000Z";

const person = (fields) => ({
  password: PASSWORD,
  profileImage: "",
  roleId: null,
  isActive: 1,
  isDeleted: 0,
  google2faStatus: 2,
  google2faSecret: "",
  language: "en",
  notificationCount: 0,
  createdAt: created,
  ...fields,
});

const data = {
  roles: [
    {
      _id: "66a1b2c3d4e5f60718293a01",
      name: "Operations desk",
      status: 1,
      permissions: [
        "company_list",
        "admin_sos_list",
        "admin_support_ticket_list",
        "admin_profile_view",
        "admin_profile_update",
        "admin_changes_password",
      ],
    },
    { _id: "66a1b2c3d4e5f60718293a02", name: "New starter", status: 1, permissions: [] },
    { _id: "66a1b2c3d4e5f60718293a03", name: "Paused team", status: 2, permissions: ["company_list"] },
  ],
  users: [
    person({
      _id: "65f0a1b2c3d4e5f607182901",
      name: "Fahad Al-Mutairi",
      email: "fahad.admin@example.com",
      mobile: "+965 50001234",
      userType: 1,
      notificationCount: 5,
    }),
    person({
      _id: "65f0a1b2c3d4e5f607182902",
      name: "Noura Al-Sabah",
      email: "noura.subadmin@example.com",
      mobile: "+965 60004321",
      userType: 2,
      roleId: "66a1b2c3d4e5f60718293a01",
      notificationCount: 2,
    }),
    person({
      _id: "65f0a1b2c3d4e5f607182903",
      name: "Yousef Al-Rashidi",
      email: "yousef.2fa@example.com",
      mobile: "+965 55007788",
      userType: 1,
      google2faStatus: 1,
      google2faSecret: "FAKEMOCKTOTPKEY2FA7Q",
    }),
    person({
      _id: "65f0a1b2c3d4e5f607182904",
      name: "Mariam Al-Enezi",
      email: "mariam.noaccess@example.com",
      mobile: "+965 66001122",
      userType: 2,
      roleId: "66a1b2c3d4e5f60718293a02",
    }),
    person({
      _id: "65f0a1b2c3d4e5f607182905",
      name: "Khalid Al-Azmi",
      email: "khalid.inactive@example.com",
      mobile: "+965 99002233",
      userType: 2,
      roleId: "66a1b2c3d4e5f60718293a01",
      isActive: 2,
    }),
    person({
      _id: "65f0a1b2c3d4e5f607182906",
      name: "Dana Al-Fadhli",
      email: "dana.roleoff@example.com",
      mobile: "+965 51003344",
      userType: 2,
      roleId: "66a1b2c3d4e5f60718293a03",
    }),
    // The sample person of the "Change this person's password" dialog on /design.
    person({
      _id: "64b7f0c2a1d3e4f5a6b7c8d9",
      name: "Fatima Al-Kandari",
      email: "fatima.subadmin@example.com",
      mobile: "+965 94005566",
      userType: 2,
      roleId: "66a1b2c3d4e5f60718293a01",
    }),
    person({
      _id: "65f0a1b2c3d4e5f607182907",
      name: "Gulf Shield Security Co.",
      email: "gulfshield.company@example.com",
      mobile: "+965 22004455",
      userType: 3,
    }),
  ],
  /** Account delete requests waiting for a decision (userId list). */
  pendingDeleteRequests: [],
};

export default data;
