import { z } from "zod";
import DOMPurify from "dompurify"

export const loginValidationSchema = z.object({
  emailOrMobile: z
    .string()
    .trim()
    .nonempty({ message: "Email or mobile number is required" })
    .refine((value) => {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      const mobileRegex = /^[0-9]{8,16}$/;
      return emailRegex.test(value) || mobileRegex.test(value);
    }, {
      message: "Must be a valid email or 8-16 digit mobile number",
    }),
  password: z
    .string()
    .trim()
    .min(1, { message: "Password is required" }),
});

export const twoFaValidationSchema = z.object({
  otp: z
    .string()
    .trim()
    .nonempty({ message: "OTP is required" }),
});

export const accountSchema = z.object({
  firstName: z.string().nonempty({ message: "First Name is required." }).regex(/^[A-Za-z\s]+$/, { message: "First name must contain only letters." }).min(2).max(50),
  lastName: z.string().nonempty({ message: "Last Name is required." }).regex(/^[A-Za-z\s]+$/, { message: "Last name must contain only letters." }).min(2).max(50),
  email: z.string().nonempty({ message: "Email is required." }).email('Invalid email address'),
  mobile: z.string().nonempty({ message: "Contact Number is required." }).min(8, "Mobile number minimum length should be at least 8 digits.")
    .max(16, "Mobile number maximum length should be at least 16 digits.")
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().nonempty({ message: "Current password is required." }),
  newPassword: z.string()
    .min(6, { message: "Password must be at least 6 characters long." })
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/, { message: "New password must contain at least one special character." }),
  confirmPassword: z.string().nonempty({ message: "Confirm password is required." })
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: "Passwords do not match.",
  path: ["confirmPassword"],
}).refine((data) => data.newPassword !== data.currentPassword, { // New validation rule
  message: "New password must be different from the current password.",
  path: ["newPassword"],
});
