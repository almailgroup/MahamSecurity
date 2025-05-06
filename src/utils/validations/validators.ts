import guardTypeValidator from "./user/guardTypeValidator";
import userValidator from "./user/userValidator";

export default {
  // Common
  registerValidator: userValidator.registerValidator,
  guardTypeValidator:guardTypeValidator.guardTypeValidator
};
