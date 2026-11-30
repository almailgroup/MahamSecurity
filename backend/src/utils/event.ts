import { EventEmitter } from "events";
import mailController, {
  SendCustomEmail,
  SendEmailOtp,
  SendEmailPwdUserData,
  SendPayslip,
} from "../email/mailController";

const eventEmitter = new EventEmitter();

eventEmitter.on("send_email_otp", async (data: SendEmailOtp) => {
  try {
    if (data?.email && data?.otp) {
      const emailOptData = {
        email: data.email,
        name: data.name,
        otp: data.otp,
        userType: data.userType,
        tokenVerificationType: data.tokenVerificationType,
        cmpEmail: data.cmpEmail,
        cmpName: data.cmpName,
      };
      await mailController.sendEmailOtp(emailOptData);
    } else {
      console.warn("Missing email, otp, or type in send_email_otp event");
    }
  } catch (err) {
    console.error(`Error sending OTP email for ${data?.email}:`, err);
  }
});

eventEmitter.on("send_payslip", async (data: SendPayslip) => {
  try {
    if (data?.email) {
      const payslipData = {
        email: data.email,
        name: data.name,
        month: data.month,
        year: data.year,
        from: data.from,
        to: data.to,
        filename: data.filename,
        uploadFilePath: data.uploadFilePath,
        salaryId: data.salaryId,
      };
      await mailController.sendPayslip(payslipData);
    } else {
      console.warn("Missing email in send_payslip event");
    }
  } catch (err) {
    console.error(`Error sending OTP email for ${data?.email}:`, err);
  }
});

eventEmitter.on("send_email_pwd_user", async (data: SendEmailPwdUserData) => {
  try {
    if (data?.email && data?.password && data?.userType !== undefined) {
      const emailPwdData = {
        email: data.email,
        password: data.password,
        name: data.name,
        cmpName: data.cmpName,
        cmpEmail: data?.cmpEmail,
        userType: data.userType,
      };
      await mailController.sendEmailPwdUsers(emailPwdData);
    } else {
      console.warn("Missing email, password, or type in send_email_pwd_user event");
    }
  } catch (err) {
    console.error(`Error sending OTP email for ${data?.email}:`, err);
  }
});

eventEmitter.on("send_custom_email", async (data: SendCustomEmail) => {
  try {
    if (data?.to && data?.subject && data?.description) {
      await mailController.sendCustomEmail(data);
    } else {
      console.warn("Missing to, subject, or description in send_custom_email event");
    }
  } catch (err) {
    console.error(`Error sending custom email for ${data?.to}:`, err);
  }
});

export default eventEmitter;
