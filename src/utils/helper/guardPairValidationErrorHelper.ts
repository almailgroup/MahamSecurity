import { Request } from "express";

const isEitherOrEmailMobileMessage = (message: string): boolean => {
  const normalized = message.toLowerCase();
  return normalized.includes("email or mobile") || normalized.includes("email_or_mobile");
};

const isEitherOrCivilPassportMessage = (message: string): boolean => {
  const normalized = message.toLowerCase();
  return normalized.includes("civil id or passport") || normalized.includes("civil_id_or_passport");
};

const isLegacyEmailOrMobileRequiredMessage = (message: string): boolean => {
  if (isEitherOrEmailMobileMessage(message)) {
    return false;
  }
  const normalized = message.toLowerCase();
  return (
    normalized.includes("email_required") ||
    (normalized.includes("email") && normalized.includes("required")) ||
    ((normalized.includes("mobile") || normalized.includes("phone")) && normalized.includes("required"))
  );
};

const isLegacyCivilOrPassportRequiredMessage = (message: string): boolean => {
  if (isEitherOrCivilPassportMessage(message)) {
    return false;
  }
  const normalized = message.toLowerCase();
  return (
    normalized.includes("civil_id_required") ||
    normalized.includes("passport_number_required") ||
    (normalized.includes("civil") && normalized.includes("required")) ||
    (normalized.includes("passport") && normalized.includes("required"))
  );
};

/** Map legacy per-field required messages to either-or pair messages for guard forms. */
export const normalizeGuardPairApiValidationErrors = (
  req: Request,
  errors: Record<string, string>
): Record<string, string> => {
  const next = { ...errors };

  const emailMessage = next.email;
  const mobileMessage = next.mobile;
  if (
    (emailMessage && mobileMessage) ||
    (emailMessage && isLegacyEmailOrMobileRequiredMessage(emailMessage)) ||
    (mobileMessage && isLegacyEmailOrMobileRequiredMessage(mobileMessage))
  ) {
    const message = req.t("validation.email_or_mobile_required");
    if (emailMessage) {
      next.email = message;
    }
    if (mobileMessage) {
      next.mobile = message;
    }
  }

  const civilIdMessage = next.civilId;
  const passportMessage = next.passportNumber;
  if (
    (civilIdMessage && passportMessage) ||
    (civilIdMessage && isLegacyCivilOrPassportRequiredMessage(civilIdMessage)) ||
    (passportMessage && isLegacyCivilOrPassportRequiredMessage(passportMessage))
  ) {
    const message = req.t("validation.civil_id_or_passport_required");
    if (civilIdMessage) {
      next.civilId = message;
    }
    if (passportMessage) {
      next.passportNumber = message;
    }
  }

  return next;
};
