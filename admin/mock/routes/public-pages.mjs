/**
 * Batch C8a routes: the endpoints that need no sign-in, as the backend has them.
 * - GET /cms/public-cms?type= (cmsController.getPublicCms): the Super Admin's page in the `lang`
 *   header's language, Arabic when the header is missing (the backend's default), every language
 *   when the header is another value; `{}` when the page is not written.
 * - GET /visitor/public/pass/:id (visitorController.getPublicVisitorPass): by record id when the id
 *   looks like one (mongoose ObjectId.isValid: 24 hex characters, or any 12 characters), else by
 *   pass number; 404 "visitor.visitor_not_found". Also finds the C5 practice visitors.
 * Practice-only: every language asked for is counted in `stats.publicCmsLangs`.
 */
import { seal } from "../lib/envelope.mjs";
import { allPeople, fail } from "../lib/helpers.mjs";

const CONTENT_LANGS = ["en", "ar", "hi", "ur"];
const PREFIX = "/visitor/public/pass/";

/** mongoose.Types.ObjectId.isValid: 24 hex characters, or any 12-character string. */
const looksLikeId = (value) => /^[a-f0-9]{24}$/i.test(value) || value.length === 12;

function publicCms(ctx) {
  const type = Number(ctx.query.type);
  if (!ctx.query.type) fail(422, ctx.t("cms.Missing_required_fields"));
  const header = ctx.headers.lang;
  ctx.state.stats.publicCmsLangs = [...(ctx.state.stats.publicCmsLangs ?? []), header ?? "(none)"];
  const lang = header || "ar";
  const page = (ctx.db.publicPages?.cms ?? []).find((entry) => entry.type === type);
  if (!page) return { message: "cms.not_found", data: {} };
  const user = ctx.db.publicPages?.cmsAuthor ?? null;
  if (CONTENT_LANGS.includes(String(lang))) {
    return { message: "cms.Cms_retrieved", data: { description: page[lang]?.description || "", type: page.type, user } };
  }
  return { message: "cms.Cms_retrieved", data: { ...page, userData: user } };
}

/** A C5 practice visitor in the backend's public shape (site populated, selected fields only). */
function fromCompanyOps(db, row) {
  const site = allPeople(db).find((entry) => entry._id === row.siteManagementId);
  return {
    _id: row._id,
    visitorPassId: row.visitorPassId,
    name: row.name,
    email: row.email,
    mobile: row.mobile,
    checkIn: row.checkIn,
    checkOut: row.checkOut,
    purpose: row.purpose,
    reason: row.reason,
    notes: row.notes,
    hasVehicle: row.hasVehicle,
    vehicles: row.vehicles,
    site: site ? { _id: site._id, name: site.name, email: site.email, mobile: site.mobile, profileImage: site.profileImage ?? null } : null,
  };
}

function findPass(db, id) {
  const byId = looksLikeId(id);
  const match = (row) => row.isDeleted === 0 && (byId ? row._id === id : row.visitorPassId === id);
  const own = (db.publicPages?.passes ?? []).find(match);
  if (own) {
    const visitor = { ...own };
    delete visitor.isDeleted;
    return visitor;
  }
  const ops = (db.companyOps?.visitors ?? []).find(match);
  return ops ? fromCompanyOps(db, ops) : null;
}

const messages = {
  en: { found: "Visitor history fetched successfully", missing: "Visitor not found" },
  ar: { found: "تم جلب سجل الزائر بنجاح", missing: "لم يتم العثور على الزائر" },
};

/** GET /visitor/public/pass/:id (a prefix route: the id is part of the path). */
async function publicPass({ req, res, url, method, state, env, sendJson }) {
  const lang = req.headers.lang === "ar" ? "ar" : "en";
  if (method !== "GET") return sendJson(res, 404, { error: `Route ${method} ${url.pathname} not found` });
  let id = "";
  try {
    id = decodeURIComponent(url.pathname.slice(PREFIX.length));
  } catch {
    id = "";
  }
  if (!id || id.includes("/")) return sendJson(res, 404, { error: `Route ${method} ${url.pathname} not found` });
  const visitor = findPass(state.db, id);
  if (!visitor) return sendJson(res, 404, { error: messages[lang].missing });
  const payload = { message: messages[lang].found, data: { visitor } };
  return sendJson(res, 200, req.headers.env === "test" ? payload : seal(payload, env.MAHAM_RESPONSE_KEY, env.MAHAM_RESPONSE_IV));
}

const routes = [
  { method: "GET", path: "/cms/public-cms", handler: publicCms },
  { prefix: PREFIX, handler: publicPass },
];

export default routes;
