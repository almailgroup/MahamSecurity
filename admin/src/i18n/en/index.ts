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
} as const;
