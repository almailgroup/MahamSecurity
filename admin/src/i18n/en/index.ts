/*
 * English: the source of truth for every text in the Admin panel.
 * Each area lives in its own file. A new area is one import and one line below.
 *
 * Rules: nested keys; `{name}` placeholders (numbers are formatted for the language); a plural
 * text is an object with `one` and `other` (Arabic adds zero, two, few and many) and only plural
 * objects may have a key named `other`; sentence case (buttons capitalise their first letter).
 * `../ar/` must have exactly the same keys (a unit test checks it).
 */
import { a11y } from "./a11y";
import { access } from "./access";
import { account } from "./account";
import { app } from "./app";
import { auth } from "./auth";
import { common } from "./common";
import { companies } from "./companies";
import { dashboard } from "./dashboard";
import { packages } from "./packages";
import { deleteRequests } from "./deleteRequests";
import { roles } from "./roles";
import { settings } from "./settings";
import { subAdmins } from "./subAdmins";
import { design } from "./design";
import { errors } from "./errors";
import { home } from "./home";
import { nav } from "./nav";
import { pages } from "./pages";
import { password } from "./password";
import { shell } from "./shell";
import { status } from "./status";
import { userPassword } from "./userPassword";
import { comms } from "./comms";
import { support } from "./support";
import { sos } from "./sos";
import { notes } from "./notes";
import { feedback } from "./feedback";
import { notifications } from "./notifications";
import { chat } from "./chat";
import { content } from "./content";
import { sends } from "./sends";
import { cms } from "./cms";
import { incidentTypes } from "./incidentTypes";
import { accounts } from "./accounts";
import { welcome } from "./welcome";
import { panel } from "./panel";
import { time } from "./time";
import { companyPeople } from "./companyPeople";
import { pay } from "./pay";
import { ops } from "./ops";
import { setup } from "./setup";
import { companyComms } from "./companyComms";
import { companyPolicies } from "./companyPolicies";
import { publicPages } from "./publicPages";

export const en = {
  app,
  common,
  a11y,
  shell,
  nav,
  pages,
  auth,
  status,
  design,
  errors,
  access,
  password,
  account,
  userPassword,
  home,
  dashboard,
  companies,
  packages,
  deleteRequests,
  subAdmins,
  roles,
  settings,
  comms,
  support,
  sos,
  notes,
  feedback,
  notifications,
  chat,
  content,
  sends,
  cms,
  incidentTypes,
  accounts,
  welcome,
  panel,
  time,
  companyPeople,
  pay,
  ops,
  setup,
  companyComms,
  companyPolicies,
  publicPages,
} as const;
