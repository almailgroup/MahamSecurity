import authValidator from "./user/authValidator";
import guardTypeValidator from "./guard/guardTypeValidator";
import companyValidator from "./company/companyValidator";
import emailSmtpController from "../../controllers/company/emailSmtpController";
import emailSmtpValidator from "./company/emailSmtpValidator";
import userValidator from "./user/userValidator";

export default {
  // User auth validator
  loginValidator: authValidator.loginValidator,
  google2faCheckValidator: authValidator.google2faCheckValidator,
  forgotPasswordValidator: authValidator.forgotPasswordValidator,
  verifyOtpValidator: authValidator.verifyOtpValidator,
  resendOtpValidator: authValidator.resendOtpValidator,
  resetPasswordValidator: authValidator.resetPasswordValidator,
  changePasswordValidator: authValidator.changePasswordValidator,

  // user validator
  createUserValidator: userValidator.createUserValidator,
  sendOtpToOldCredentialValidator: userValidator.sendOtpToOldCredentialValidator,
  changeCredentialValidator: userValidator.changeCredentialValidator,

  // Guard type validator
  guardTypeValidator: guardTypeValidator.guardTypeValidator,
  updateGuardTypeValidator: guardTypeValidator.updateGuardTypeValidator,
  guardValidator: guardTypeValidator.guardValidator,
  guardupdateValidator: guardTypeValidator.guardupdateValidator,

  //company validator
  companyValidator: companyValidator.companyValidator,
  generalSettingsValidator: companyValidator.generalSettingsValidator,
  companySettingsValidator: companyValidator.companySettingsValidator,
  emailSmtpValidator: emailSmtpValidator.emailSmtpValidator,

};
