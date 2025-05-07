import authValidator from "./user/authValidator";
import guardTypeValidator from "./user/guardTypeValidator";

export default {
  // User auth validator
  loginValidator: authValidator.loginValidator,
  google2faCheckValidator: authValidator.google2faCheckValidator,
  forgotPasswordValidator: authValidator.forgotPasswordValidator,
  resetPatientPasswordValidator: authValidator.resetPatientPasswordValidator,
  changePatientPasswordValidator: authValidator.changePasswordValidator,

  // Guard type validator
  guardTypeValidator: guardTypeValidator.guardTypeValidator,
  guardValidator: guardTypeValidator.guardValidator,
  guardupdateValidator: guardTypeValidator.guardupdateValidator
};
