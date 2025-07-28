import path from "path";
import ejs from 'ejs';
import { ENV } from "../utils/config/envConfig";
import { tokenVerificationType, UserType } from "../utils/enum";
const url = ENV.MAIL_URL;
const token = ENV.MAIL_TOKEN;
const webName = ENV.WEB_NAME;
const zeptomail = require("zeptomail");
const { SendMailClient } = zeptomail;
let client = new SendMailClient({ url, token });
const imgePath = `/logo/logo.png`;
const webUrl = ENV.WEB_URL;
const androidAppLink = ENV.PLAYSTORE_URL;
const iosAppLink = ENV.APPSTORE_URL;

const sendEmailOtp = async (email: string, name: string, otp: string, userType: number, verificationType: tokenVerificationType) => {
  let location_file;
  if (verificationType === tokenVerificationType.FORGOT_PASSWORD) {
    location_file = path.join(__dirname, "/sendForgotPwdOtpMail.ejs");
  } else {
    location_file = path.join(__dirname, "/sendChangeCreadMail.ejs");
  }
  const webOrgName = webName;
  ejs.renderFile(location_file, { email, name, otp, userType, webOrgName, verificationType }, async function (err: any, htmlBody: any) {
    if (err) {
      console.log(err);
    } else {
      client
        .sendMail({
          from: {
            address: "noreply@modenatechnology.net",
            name: "Maham",
          },
          to: [
            {
              email_address: {
                address: email,
              },
            },
          ],
          subject: `Your Account Credentials - Maham`,
          htmlbody: htmlBody,
        })
        .then((resp: any) => {
          console.log("Email sent:", resp?.request_id);
        })
        .catch((err: any) => {
          console.log("Email_err --->:", err.error.details);
        });
    }
  }
  );
};

const sendPayslip = async (email: string, name: string, otp: string, userType: number, verificationType: tokenVerificationType) => {
  let location_file = path.join(__dirname, "/sendPayslipMail.ejs");
  const webOrgName = webName;
  ejs.renderFile(location_file, { email, name, otp, userType, webOrgName, verificationType }, async function (err: any, htmlBody: any) {
    if (err) {
      console.log(err);
    } else {
      client
        .sendMail({
          from: {
            address: "noreply@modenatechnology.net",
            name: "Maham",
          },
          to: [
            {
              email_address: {
                address: email,
              },
            },
          ],
          subject: `Your Account Credentials - Maham`,
          htmlbody: htmlBody,
        })
        .then((resp: any) => {
          console.log("Email sent:", resp?.request_id);
        })
        .catch((err: any) => {
          console.log("Email_err --->:", err.error.details);
        });
    }
  }
  );
};

const sendEmailPwdUsers = async (email: string, password: string, name: string, cmpName: string, userType: number) => {
  const webOrgName = webName;
  // const webOrgName = userType == UserType.COMPANY ? webName : cmpName;
  const webOrgLink = userType == UserType.SITES ? `${webUrl}/site` : `${webUrl}/company`;
  let location_file = path.join(__dirname, "/sendUserCreadMail.ejs");
  ejs.renderFile(location_file, { email, password, name, cmpName, userType: String(userType), webOrgLink, webOrgName, iosAppLink, androidAppLink }, async function (err: any, htmlBody: any) {
    if (err) {
      console.log(err);
    } else {
      client
        .sendMail({
          from: {
            address: "noreply@modenatechnology.net",
            name: "Maham",
          },
          to: [
            {
              email_address: {
                address: email,
              },
            },
          ],
          subject: `Your Account Credentials - Maham`,
          htmlbody: htmlBody,
        })
        .then((resp: any) => {
          console.log("Email sent:", resp?.request_id);
        })
        .catch((err: any) => {
          console.log("Email_err --->:", err.error.details);
        });
    }
  }
  );
};

export default {
  sendEmailOtp,
  sendPayslip,
  sendEmailPwdUsers
}