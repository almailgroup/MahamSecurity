import { z } from "zod";

const companyValidator = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters long"),
  phoneNumber: z.string().min(10, "Phone number is required"),
});

const companyUpdateValidator = z.object({
  companyId: z.string().min(24, "Company ID must be a valid ObjectId"),
});

export default {
    companyValidator,
    companyUpdateValidator
};
