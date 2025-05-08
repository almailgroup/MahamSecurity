import authValidator from "./user/authValidator";
import guardTypeValidator from "./guard/guardTypeValidator";
import companyValidator from "./company/companyValidator";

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
  guardValidator: guardTypeValidator.guardValidator,
  guardupdateValidator: guardTypeValidator.guardupdateValidator,

  //company validator
  companyValidator: companyValidator.companyValidator,
  companyUpdateValidator: companyValidator.companyUpdateValidator,

};
