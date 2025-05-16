import authValidator from "./user/authValidator";
import guardTypeValidator from "./guard/guardTypeValidator";
import companyValidator from "./company/companyValidator";
import emailSmtpValidator from "./company/emailSmtpValidator";
import userValidator from "./user/userValidator";
import siteValidator from "./site/siteValidator";
import instructionValidator from "./instruction/instructionValidator";
import visitorValidator from "./visitor/visitorValidator";
import packageValidator from "./package/packageValidator";
import shiftingValidator from "./shifting/shiftingValidator";

export default {
  // User auth validator
  loginValidator: authValidator.loginValidator,
  google2faCheckValidator: authValidator.google2faCheckValidator,
  google2faCheckLoginTimeValidator: authValidator.google2faCheckLoginTimeValidator,
  forgotPasswordValidator: authValidator.forgotPasswordValidator,
  verifyOtpValidator: authValidator.verifyOtpValidator,
  resendOtpValidator: authValidator.resendOtpValidator,
  resetPasswordValidator: authValidator.resetPasswordValidator,
  changePasswordValidator: authValidator.changePasswordValidator,

  // user validator
  sendOtpToOldCredentialValidator: userValidator.sendOtpToOldCredentialValidator,
  changeCredentialValidator: userValidator.changeCredentialValidator,

  // Guard type validator
  guardTypeValidator: guardTypeValidator.guardTypeValidator,
  updateGuardTypeValidator: guardTypeValidator.updateGuardTypeValidator,
  guardValidator: guardTypeValidator.guardValidator,
  guardupdateValidator: guardTypeValidator.guardupdateValidator,
  // guardStatusValidator: guardTypeValidator.guardStatusValidator,

  //company validator
  companyValidator: companyValidator.companyValidator,
  updatedcompanyValidator: companyValidator.updatedcompanyValidator,
  companySettingsValidator: companyValidator.companySettingsValidator,
  emailSmtpValidator: emailSmtpValidator.emailSmtpValidator,
  generalSettingValidator: companyValidator.generalSettingValidator,

  // Shifting validator
  shiftingValidator: shiftingValidator.shiftingValidator,
  updateShiftingValidator: shiftingValidator.updateShiftingValidator,
  // shiftingStatusValidator: shiftingValidator.shiftingStatusValidator,

  // Site validator
  siteValidator: siteValidator.siteValidator,
  siteUpdateValidator: siteValidator.siteUpdateValidator,
  // siteStatusValidator: siteValidator.siteStatusValidator,

  //instructor validator
  instructionValidator: instructionValidator.instructionValidator,
  updateInstructionValidator: instructionValidator.updateInstructionValidator,

  //visitor validator
  visitorValidator: visitorValidator.visitorValidator,
  visitorUpdateValidator: visitorValidator.visitorUpdateValidator,

  //package validator
  packageValidator: packageValidator.packageValidator,
};
