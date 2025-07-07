import path from "path";
import ejs from 'ejs';
import { ENV } from "../utils/config/envConfig";
import { UserType } from "../utils/enum";
const url = ENV.MAIL_URL;
const token = ENV.MAIL_TOKEN;
const zeptomail = require("zeptomail");
const { SendMailClient } = zeptomail;
let client = new SendMailClient({ url, token });
const imgePath = `/logo/logo.png`;
const webDomain = `WEB_DOMAIN`;

const sendMailOtp = (email: string, password: string, userType: keyof typeof UserType) => {
  let location_file = path.join(__dirname, "/sendMailRegOtpFile.ejs");
  ejs.renderFile(location_file, { email,password, logo: imgePath, webDomain, userType}, async function (err: any, htmlBody: any) {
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
  sendMailOtp,
}