import path from "path";
import ejs from 'ejs';
import { ENV } from "../utils/config/envConfig";
const url = ENV.MAIL_URL;
const token = ENV.MAIL_TOKEN;
const zeptomail = require("zeptomail");
const { SendMailClient } = zeptomail;
let client = new SendMailClient({ url, token });
const imgePath = `/logo/logo.png`;
const webDomain = `WEB_DOMAIN`;

const sendMailOtp = (email: string, otp: string, type: number) => {
  let location_file = "";
  if (type == 1) {
    location_file = path.join(__dirname + "/sendMailRegOtpFile.ejs");
  } else {
    location_file = path.join(__dirname + "/sendMailChangeEmailOtpFile.ejs");
  }
  ejs.renderFile(location_file, { otp, logo: imgePath, webDomain, type }, async function (err: any, htmlBody: any) {
    if (err) {
      console.log(err);
    } else {
      client
        .sendMail({
          from: {
            address: "noreply@modenatechnology.net",
            name: "iMedica",
          },
          to: [
            {
              email_address: {
                address: email,
              },
            },
          ],
          subject: `Your Verification Code for iMedica - ${otp}`,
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
  sendMailOtp,
}