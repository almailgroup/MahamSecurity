export const textSizeVariant = {
    h1: "text-3xl xl:text-4xl font-bold lg:text-5xl",
    h2: "text-2xl xl:text-3xl font-bold first:mt-0",
    h3: "text-2xl font-semibold",
    h4: "text-xl font-semibold",
    h5: "text-lg font-semibold",
    h6: "text-base font-semibold",
} as const;

export type TextSizeVariantKeys = keyof typeof textSizeVariant;
