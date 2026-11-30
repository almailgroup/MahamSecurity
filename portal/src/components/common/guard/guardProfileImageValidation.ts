export const GUARD_PROFILE_IMAGE_MAX_BYTES = 5 * 1024 * 1024;

export const GUARD_PROFILE_IMAGE_ALLOWED_TYPES = [
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
] as const;

export const validateGuardProfileImageFile = (
    file: File,
    t: (key: string) => string
): string | null => {
    if (!GUARD_PROFILE_IMAGE_ALLOWED_TYPES.includes(file.type as (typeof GUARD_PROFILE_IMAGE_ALLOWED_TYPES)[number])) {
        return t("guard_module.profile_image_invalid_type");
    }
    if (file.size > GUARD_PROFILE_IMAGE_MAX_BYTES) {
        return t("common.image_too_large");
    }
    return null;
};
