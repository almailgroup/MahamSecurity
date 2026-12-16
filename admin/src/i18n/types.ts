import type { en } from "./en/index";

export type PluralCategory = Intl.LDMLPluralRule;

/** A text with plural forms. `other` is required; Arabic also uses zero, two, few and many. */
export type PluralMessage = { readonly other: string } & {
  readonly [K in Exclude<PluralCategory, "other">]?: string;
};

type Widen<T> = {
  readonly [K in keyof T]: T[K] extends string
    ? string
    : T[K] extends { readonly other: string }
      ? PluralMessage
      : Widen<T[K]>;
};

/** The shape every language file must have: the same keys as `en.ts`. */
export type Dictionary = Widen<typeof en>;

type Join<P extends string, K extends string> = P extends "" ? K : `${P}.${K}`;

/** Every dotted key that points at a text or a plural text, for example `nav.companies`. */
export type MessageKey<T = typeof en, P extends string = ""> = {
  [K in keyof T & string]: T[K] extends string
    ? Join<P, K>
    : T[K] extends { readonly other: string }
      ? Join<P, K>
      : MessageKey<T[K], Join<P, K>>;
}[keyof T & string];

/** Values put into `{name}` placeholders. `count` also picks the plural form. */
export type MessageValues = Record<string, string | number>;
