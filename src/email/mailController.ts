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
  const webOrgLink =
    Number(data.userType) === UserType.SITE_MANAGEMENT
      ? `${webUrl}/site/auth/login`
      : `${webUrl}/company/auth/login`;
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

export interface SendCustomEmailAttachment {
  filename: string;
  path?: string;
  content?: Buffer;
  contentType?: string;
}

export interface SendCustomEmail {
  to: string;
  from?: string;
  fromName?: string;
  name?: string;
  subject: string;
  description: string;
  attachments?: SendCustomEmailAttachment[];
}

const sendCustomEmail = async (data: SendCustomEmail) => {
  const location_file = path.join(__dirname, "/sendCustomMail.ejs");
  const webOrgName = data.fromName || webName;
  const fromAddress = data.from || smtpFromEmail;
  const subject = data.subject;
  const recipientName = String(data.name || "").trim();
  const templateData = {
    subject,
    description: data.description,
    webOrgName,
    name: recipientName,
  };
  const mailAttachments = (data.attachments || []).map((att) => ({
    filename: att.filename,
    path: att.path,
    content: att.content,
    contentType: att.contentType || "application/octet-stream",
  }));

  switch (mailClient.toLowerCase()) {
    case "client":
      try {
        const htmlBody = await ejs.renderFile(location_file, templateData);
        await client.sendMail({
          from: {
            address: fromAddress,
            name: webOrgName,
          },
          to: [
            {
              email_address: {
                address: data.to,
              },
            },
          ],
          subject,
          htmlbody: htmlBody,
        });
      } catch (error: any) {
        console.log("Client custom email error:", error?.error?.details || error);
        throw error;
      }
      break;

    case "twilio":
      try {
        const htmlBody = await ejs.renderFile(location_file, templateData);

        // Twilio/SendGrid needs local path or we write buffer to temp — prefer path when present
        const twilioAttachments = await Promise.all(
          mailAttachments.map(async (att) => {
            if (att.path && fs.existsSync(att.path)) {
              return {
                filename: att.filename,
                path: att.path,
                contentType: att.contentType,
              };
            }
            if (att.content) {
              const tmpPath = path.join(
                process.cwd(),
                "uploads",
                `tmp-mail-${Date.now()}-${att.filename}`
              );
              fs.mkdirSync(path.dirname(tmpPath), { recursive: true });
              fs.writeFileSync(tmpPath, att.content);
              return {
                filename: att.filename,
                path: tmpPath,
                contentType: att.contentType,
                _tmpPath: tmpPath,
              };
            }
            return null;
          })
        );

        const usable = twilioAttachments.filter(Boolean) as Array<{
          filename: string;
          path: string;
          contentType?: string;
          _tmpPath?: string;
        }>;

        try {
          await twilioEmailController.sendEmail({
            to: data.to,
            fromName: webOrgName,
            replyTo: twilioReplyTo,
            subject,
            html: htmlBody,
            attachments: usable.map((a) => ({
              filename: a.filename,
              path: a.path,
              contentType: a.contentType,
            })),
          });
        } finally {
          usable.forEach((a) => {
            if (a._tmpPath) {
              fs.unlink(a._tmpPath, () => undefined);
            }
          });
        }
      } catch (error) {
        console.log("Twilio custom email error:", error);
        throw error;
      }
      break;

    case "smtp":
    default:
      try {
        const htmlBody = await ejs.renderFile(location_file, templateData);
        await transporter.sendMail({
          from: fromAddress,
          to: data.to,
          subject,
          html: htmlBody,
          attachments: mailAttachments.map((att) => {
            if (att.content) {
              return {
                filename: att.filename,
                content: att.content,
                contentType: att.contentType,
              };
            }
            return {
              filename: att.filename,
              path: att.path,
              contentType: att.contentType,
            };
          }),
        });
      } catch (error) {
        console.log("SMTP custom email error:", error);
        throw error;
      }
  }
};

export default {
  sendEmailOtp,
  sendPayslip,
  sendEmailPwdUsers,
  sendCustomEmail,
};
