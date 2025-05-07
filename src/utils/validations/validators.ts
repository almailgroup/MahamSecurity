import authValidator from "./user/authValidator";
import guardTypeValidator from "./user/guardTypeValidator";
import userValidator from "./user/userValidator";

export default {
  // User auth validator
  loginValidator: authValidator.loginValidator,

  // Guard type validator
  guardTypeValidator: guardTypeValidator.guardTypeValidator,
};
