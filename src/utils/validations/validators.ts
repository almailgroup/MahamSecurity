import authValidator from "./user/authValidator";
import guardTypeValidator from "./user/guardTypeValidator";

export default {
  // User auth validator
  loginValidator: authValidator.loginValidator,
  generateGoogle2faValidator: authValidator.generateGoogle2faValidator,
  google2faCheckValidator: authValidator.google2faCheckValidator,
  forgotPasswordValidator: authValidator.forgotPasswordValidator,


  // Guard type validator
  guardTypeValidator: guardTypeValidator.guardTypeValidator,
  guardValidator: guardTypeValidator.guardValidator,
  guardupdateValidator: guardTypeValidator.guardupdateValidator
};
