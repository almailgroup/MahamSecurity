import path from "path";
import fs from "fs";
import ejs from "ejs";
import nodemailer from "nodemailer";
import { ENV } from "../utils/config/envConfig";
import { tokenVerificationType, UserType } from "../utils/enum";
import { Salary } from "../models/salaryModel";
import twilioEmailController, { parseEmailAddress } from "./twilioEmailController";

const {
  MAIL_URL: url,
  MAIL_TOKEN: token,
  WEB_NAME: webName,
  SMTP_FROM_EMAIL: smtpFromEmail,
  EMAIL_CLIENT: mailClient = "smtp",
  SMTP_HOST,
  SMTP_PORT,
  SMTP_USER,
  SMTP_PASS,
  WEB_URL: webUrl,
  PLAYSTORE_URL: androidAppLink,
  APPSTORE_URL: iosAppLink,
  TWILIO_REPLY_TO: twilioReplyTo,
} = ENV;

const zeptomail = require("zeptomail");
const { SendMailClient } = zeptomail;
const client = new SendMailClient({ url, token });

const transporter = nodemailer.createTransport({
  host: SMTP_HOST,
  port: Number(SMTP_PORT),
  secure: false,
  auth: {
    user: SMTP_USER,
    pass: SMTP_PASS,
  },
  tls: {
    rejectUnauthorized: false,
  },
});

// === SEND OTP EMAIL ===
export interface SendEmailOtp {
  email?: string;
  name?: string;
  otp?: string;
  userType: number;
  tokenVerificationType?: tokenVerificationType;
  cmpEmail?: string;
  cmpName?: string;
}

const sendEmailOtp = async (data: SendEmailOtp) => {
  try {
    const webOrgName = webName;
    const webOrgMail = `"${data.userType === UserType.COMPANY ? webOrgName : data.cmpName || webOrgName
      }" <${data.userType === UserType.COMPANY ? smtpFromEmail : data.cmpEmail || smtpFromEmail}>`;
    const fromName =
      data.userType === UserType.COMPANY ? webOrgName : data.cmpName || webOrgName;

    // Set template path and subject
    const location_file = path.join(
      __dirname,
      data.tokenVerificationType === tokenVerificationType.FORGOT_PASSWORD
        ? "/sendForgotPwdOtpMail.ejs"
        : "/sendChangeCreadMail.ejs"
    );

    const subject =
      data.tokenVerificationType === tokenVerificationType.FORGOT_PASSWORD
        ? "Forgot Password OTP"
        : "Verify Your Identity";

    // Render HTML body
    const htmlBody = await ejs.renderFile(location_file, {
      email: data.email,
      name: data.name,
      otp: data.otp,
      userType: data.userType,
      webOrgName,
      verificationType: data.tokenVerificationType,
    });

    switch (mailClient.toLowerCase()) {
      case "client":
        ejs.renderFile(
          location_file,
          {
            email: data.email,
            name: data.name,
            otp: data.otp,
            userType: data.userType,
            webOrgName,
            verificationType: data.tokenVerificationType,
          },
          async function (err: any, clientHtmlBody: any) {
            if (err) {
              console.log(err);
            } else {
              client
                .sendMail({
                  from: {
                    address: webOrgMail,
                    name: webOrgName,
                  },
                  to: [
                    {
                      email_address: {
                        address: data.email,
                      },
                    },
                  ],
                  subject: subject,
                  htmlbody: clientHtmlBody,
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
        break;

      case "twilio":
        await twilioEmailController.sendEmail({
          to: data.email!,
          fromName,
          replyTo : twilioReplyTo,
          subject,
          html: htmlBody,
        });
        console.log("Email sent via Twilio SendGrid.");
        break;

      case "smtp":
      default:
        await transporter.sendMail({
          from: webOrgMail,
          to: data.email,
          subject: subject,
          html: htmlBody,
        });
        console.log("Email sent via SMTP.");
        break;
    }
  } catch (err: any) {
    console.error("sendEmailOtp error:", err?.response?.body || err?.error?.details || err);
  }
};

// === SEND PAYSLIP EMAIL ===
export interface SendPayslip {
  email?: string;
  name?: string;
  month?: string;
  year?: number;
  from?: string;
  to?: string;
  filename?: string;
  uploadFilePath?: string;
  salaryId?: string;
}

const sendPayslip = async (data: SendPayslip) => {
  let location_file = path.join(__dirname, "/sendPayslipMail.ejs");
  const webOrgName = webName;
  const subject = `Payslip for ${data.month} ${data.year}`;
  switch (mailClient.toLowerCase()) {
    case "client":
      try {
        ejs.renderFile(
          location_file,
          {
            email: data.email,
            name: data.name,
            month: data.month,
            year: data.year,
            webOrgName,
          },
          async function (err: any, htmlBody: any) {
            if (err) {
              console.log(err);
            } else {
              client
                .sendMail({
                  from: {
                    address: data.from,
                    name: webOrgName,
                  },
                  to: [
                    {
                      email_address: {
                        address: data.to,
                      },
                    },
                  ],
                  subject: subject,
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
      } catch (error: any) {
        console.log("Client Email error:", error?.error?.details || error);
      }
      break;

    case "twilio":
      try {
        const htmlBody = await ejs.renderFile(location_file, {
          month: data.month,
          year: data.year,
          webOrgName: webOrgName,
          name: data?.name,
        });

        const response = await twilioEmailController.sendEmail({
          to: data.to!,
          fromName: webOrgName,
          replyTo: twilioReplyTo,
          subject,
          html: htmlBody,
          attachments:
            data.filename && data.uploadFilePath
              ? [
                  {
                    filename: data.filename,
                    path: data.uploadFilePath,
                    contentType: "application/pdf",
                  },
                ]
              : [],
        });

        if (response.statusCode === 202 && data.uploadFilePath) {
          fs.unlink(data.uploadFilePath, (err) => {
            if (err) {
              console.error(`Error deleting file ${data.uploadFilePath}: ${err}`);
              return false;
            } else {
              console.log("Image deleted successfully.");
              return true;
            }
          });
          if (data.salaryId) {
            await Salary.updateOne({ _id: data.salaryId }, { isEmailSent: true });
          }
        }
      } catch (error) {
        console.log("Twilio Email error:", error);
      }
      break;

    case "smtp":
    default:
      try {
        const htmlBody = await ejs.renderFile(location_file, {
          month: data.month,
          year: data.year,
          webOrgName: webOrgName,
          name: data?.name,
        });
        const info = await transporter.sendMail({
          from: data.from,
          to: data.to,
          subject: subject,
          html: htmlBody,
          attachments:
            data.filename && data.uploadFilePath
              ? [
                {
                  filename: data.filename,
                  path: data.uploadFilePath,
                  contentType: "application/pdf",
                },
              ]
              : [],
        });
        if (info.messageId) {
          fs.unlink(data.uploadFilePath, (err) => {
            if (err) {
              console.error(`Error deleting file ${data.uploadFilePath}: ${err}`);
              return false;
            } else {
              console.log("Image deleted successfully.");
              return true;
            }
          });
          if (data.salaryId) {
            await Salary.updateOne({ _id: data.salaryId }, { isEmailSent: true });
          }
        }
      } catch (error) {
        console.log("SMTP Email error:", error);
      }
  }
};

// === SEND USER CREDENTIALS EMAIL ===
export interface SendEmailPwdUserData {
  email: string;
  password: string;
  name: string;
  cmpName: string;
  cmpEmail: string;
  userType: number;
}

const sendEmailPwdUsers = async (data: SendEmailPwdUserData) => {
  const webOrgName = webName;
  const webOrgLink = data.userType == UserType.SITES ? `${webUrl}/site` : `${webUrl}/company`;
  const webOrgMail = `"${data.userType === UserType.COMPANY ? webOrgName : data.cmpName || webOrgName
    }" <${data.userType === UserType.COMPANY ? smtpFromEmail : data.cmpEmail || smtpFromEmail}>`;
  const fromName =
    data.userType === UserType.COMPANY ? webOrgName : data.cmpName || webOrgName;

  let location_file = path.join(__dirname, "/sendUserCreadMail.ejs");
  const subject = `Login Credentials`;
  switch (mailClient.toLowerCase()) {
    case "client":
      ejs.renderFile(
        location_file,
        {
          email: data.email,
          password: data.password,
          name: data.name,
          cmpName: data.cmpName,
          userType: String(data.userType),
          webOrgLink,
          webOrgName,
          iosAppLink,
          androidAppLink,
        },
        async function (err: any, htmlBody: any) {
          if (err) {
            console.log(err);
          } else {
            client
              .sendMail({
                from: {
                  address: webOrgMail,
                  name: webOrgName,
                },
                to: [
                  {
                    email_address: {
                      address: data.email,
                    },
                  },
                ],
                subject: subject,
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
      break;

    case "twilio":
      {
        const htmlBody = await ejs.renderFile(location_file, {
          email: data.email,
          password: data.password,
          name: data.name,
          cmpName: data.cmpName,
          userType: String(data.userType),
          webOrgLink,
          webOrgName,
          iosAppLink,
          androidAppLink,
        });
        await twilioEmailController.sendEmail({
          to: data.email,
          fromName,
          replyTo : twilioReplyTo,
          subject,
          html: htmlBody,
        });
      }
      break;

    case "smtp":
    default:
      {
        const htmlBody = await ejs.renderFile(location_file, {
          email: data.email,
          password: data.password,
          name: data.name,
          cmpName: data.cmpName,
          userType: String(data.userType),
          webOrgLink,
          webOrgName,
          iosAppLink,
          androidAppLink,
        });
        await transporter.sendMail({
          from: webOrgMail,
          to: data.email,
          subject: subject,
          html: htmlBody,
        });
      }
  }
};

export default {
  sendEmailOtp,
  sendPayslip,
  sendEmailPwdUsers,
};
