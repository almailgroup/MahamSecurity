import type { Translator } from "@/i18n/translate";
import type { MessageKey } from "@/i18n/types";
import { ALL_ROLES, type Audience, type AudienceScope } from "@/lib/content/audience";

type T = Translator["t"];

/** "CEO, HR and Finance" in the page's language. */
export function listWords(words: string[], intlLocale: string): string {
  try {
    return new Intl.ListFormat(intlLocale, { style: "long", type: "conjunction" }).format(words);
  } catch {
    return words.join(", ");
  }
}

/** Short words for lists: "Companies · Owners and CEO, HR". */
export function audienceSummary(
  t: T,
  intlLocale: string,
  audience: Audience | null,
  owner: boolean,
  roles: string[],
  scope: AudienceScope = "admin",
): { kind: string; detail: string } {
  if (!audience) return { kind: "", detail: "" };
  // A company's own words: "Our staff", "Our sites" … (C6).
  const kind = scope === "company" ? t(`companyComms.audience.${audience}` as MessageKey) : t(`content.audience.${audience}`);
  if (audience !== "company") return { kind, detail: "" };
  const every = roles.some((role) => role.toLowerCase() === ALL_ROLES);
  const names = listWords(roles.filter((role) => role.toLowerCase() !== ALL_ROLES), intlLocale);
  let detail = "";
  if (every) detail = owner ? t("content.audience.summary.ownersAndEveryRole") : t("content.audience.summary.everyRole");
  else if (owner && names) detail = t("content.audience.summary.ownersAndRoles", { roles: names });
  else if (owner) detail = t("content.audience.summary.owners");
  else detail = names;
  return { kind, detail };
}

/** Who gets it, as part of a sentence: "the owners of every company and people with these roles: HR". */
export function audienceWho(
  t: T,
  intlLocale: string,
  audience: Audience,
  owner: boolean,
  roleNames: string[],
  scope: AudienceScope = "admin",
  /** A company's chosen sites, site supervisors or employees, by name (C6). */
  people: string[] = [],
): string {
  if (scope === "company") {
    if (audience !== "company") {
      return people.length > 0
        ? t(`companyComms.audience.who.${audience}` as MessageKey, { names: listWords(people, intlLocale), count: people.length })
        : t(`companyComms.audience.whoEvery.${audience}` as MessageKey);
    }
    const every = roleNames.some((role) => role.toLowerCase() === ALL_ROLES);
    return every ? t("companyComms.audience.who.everyRole" as MessageKey) : t("companyComms.audience.who.roles" as MessageKey, { roles: listWords(roleNames, intlLocale) });
  }
  if (audience !== "company") return t(`content.audience.who.${audience}`);
  const every = roleNames.some((role) => role.toLowerCase() === ALL_ROLES);
  if (every) return owner ? t("content.audience.who.ownersAndEveryRole") : t("content.audience.who.everyRole");
  const names = listWords(roleNames, intlLocale);
  if (owner && names) return t("content.audience.who.ownersAndRoles", { roles: names });
  if (owner) return t("content.audience.who.owners");
  return t("content.audience.who.roles", { roles: names });
}
