/*
 * Arabic: the same keys as English (`../en/index.ts`); a unit test checks it.
 * Each area lives in its own file. A new area is one import and one line below.
 */
import type { Dictionary } from "../types";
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

export const ar: Dictionary = {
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
};
