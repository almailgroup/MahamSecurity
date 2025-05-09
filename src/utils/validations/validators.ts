import authValidator from "./user/authValidator";
import guardTypeValidator from "./guard/guardTypeValidator";
import companyValidator from "./company/companyValidator";
import emailSmtpController from "../../controllers/company/emailSmtpController";
import emailSmtpValidator from "./company/emailSmtpValidator";

export default {
  // User auth validator
  loginValidator: authValidator.loginValidator,
  google2faCheckValidator: authValidator.google2faCheckValidator,
  forgotPasswordValidator: authValidator.forgotPasswordValidator,
  verifyOtpValidator: authValidator.verifyOtpValidator,
  resendOtpValidator: authValidator.resendOtpValidator,
  resetPasswordValidator: authValidator.resetPasswordValidator,
  changePasswordValidator: authValidator.changePasswordValidator,

  // Guard type validator
  guardTypeValidator: guardTypeValidator.guardTypeValidator,
  updateGuardTypeValidator: guardTypeValidator.updateGuardTypeValidator,
  guardValidator: guardTypeValidator.guardValidator,
  guardupdateValidator: guardTypeValidator.guardupdateValidator,

  //company validator
  companyValidator: companyValidator.companyValidator,
  companyUpdateValidator: companyValidator.companyUpdateValidator,
  companyDeleteValidator: companyValidator.companyDeleteValidator,
  generalSettingsValidator: companyValidator.generalSettingsValidator,
  updateGeneralSettingsValidator: companyValidator.updateGeneralSettingsValidator,
  companySettingsValidator: companyValidator.companySettingsValidator,
  getCompanySettingsValidator: companyValidator.getCompanySettingsValidator,
  updateCompanySettingsValidator: companyValidator.updateCompanySettingsValidator,
  emailSmtpValidator: emailSmtpValidator.emailSmtpValidator,

};
