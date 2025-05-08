import phone from "phone";

export function checkValidPhoneNumber(phoneNum: string) {
    const phoneCheck = phone(phoneNum);
    if (phoneCheck.isValid === false) {
      return false;
    } else {
      return true;
    }
  }