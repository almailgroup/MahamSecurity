/** The welcome page with the one sign-in for every panel, and the app message for guards and site supervisors. */
export const welcome = {
  brand: "Maham Security",
  tagline: "Guards, sites and attendance for security companies in Kuwait, in one place.",
  intro: "Sign in with the email address or mobile number of your account.",
  hero: {
    heading: "Your security team, in one place",
    point1: "SOS alerts arrive the moment they are sent",
    point2: "Attendance and selfie checks from every site",
    point3: "Guards, sites, leave and salaries together",
  },
  identity: "Email or mobile number",
  identityHelp: "Kuwait mobile numbers need no country code.",
  countryHelp: "For a number from another country, choose its code or type it with + in front.",
  app: {
    heading: "Guards and site supervisors: use the Maham app",
    googlePlay: "Get it on Google Play",
    appStore: "Download on the App Store",
    appStoreSearch: "On iPhone, search for Maham Security in the App Store.",
  },
  useApp: {
    heading: "Please use the Maham app",
    body: "Guards and site supervisors sign in on the Maham app on their phone, with the same email or mobile number and password.",
    back: "Back to sign-in",
  },
  handoff: {
    heading: "Opening your panel",
    body: "One moment. If nothing happens, press Continue.",
    continue: "Continue",
  },
  legal: {
    label: "Legal",
    privacy: "Privacy policy",
    terms: "Terms and conditions",
  },
  messages: {
    handoff: "We could not open your panel. Please sign in again.",
  },
  forced: {
    account: "You were signed out because your account was turned off.",
    role: "You were signed out because your role was turned off.",
    company: "You were signed out because your company's account was turned off.",
    credentials: "You were signed out because your sign-in details were changed. Sign in with the new details.",
    password: "You were signed out because your password was changed. Sign in with the new password.",
    deleted: "You were signed out because your account was deleted.",
  },
  errors: {
    identityRequired: "Enter your email address or mobile number.",
    identityInvalid: "Enter an email address like name@example.com or a mobile number like 50001234.",
    mobileInvalid: "Enter the mobile number with 6 to 15 digits, like 50001234 or +965 5000 1234.",
    countryUnknown: "We don't know this country code. Choose the country, or put a space after the code, like +44 7911123456.",
  },
} as const;
