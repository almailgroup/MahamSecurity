import { z } from "zod";

// Validator for creating or updating GuardType
const guardTypeValidator = z.object({
  title: z
    .string({
      required_error: "Title is required",
      invalid_type_error: "Title must be a string",
    })
    .min(2, "Title must be at least 2 characters long")
    .max(100, "Title must be less than 100 characters"),
});

// Validator for creating or updating Guard
const guardValidator = z.object({
  user: z
    .string()
    .min(24, "User ID must be a valid ObjectId")
    .max(24, "User ID must be a valid ObjectId"),
  name: z
    .string({
    required_error: "Name is required",
    invalid_type_error: "Name must be a string",
    })
    .min(2, "Name must be at least 2 characters long")
    .max(100, "Name must be less than 100 characters"),
  email: z
    .string({
    required_error: "Email is required",
    invalid_type_error: "Email must be a string",
    })
    .min(5, "Email must be at least 5 characters long")
    .max(100, "Email must be less than 100 characters"),
  mobile: z
    .string({
      required_error: "Phone is required",
      invalid_type_error: "Phone must be a string",
    })
    .min(5, "Phone must be at least 5 characters long")
    .max(20, "Phone must be less than 20 characters"),

  gender: z.enum(["male", "female", "other"], {
    required_error: "Gender is required",
    invalid_type_error: "Gender must be one of: male, female, or other",
  }),

  dateOfBirth: z
    .string()
    .refine((val) => !isNaN(Date.parse(val)), {
      message: "Invalid date format for dateOfBirth",
    })
    .transform((val) => new Date(val)),

  height: z.string().optional(),

  weight: z.string().optional(),

  language: z
    .string({
      required_error: "Language is required",
      invalid_type_error: "Language must be a string",
    })
    .min(2, "Language must be at least 2 characters long")
    .max(100, "Language must be less than 100 characters"),

  guardType: z
    .string()
    .min(24, "GuardType ID must be a valid ObjectId")
    .max(24, "GuardType ID must be a valid ObjectId"),

  joinDate: z
    .string()
    .refine((val) => !isNaN(Date.parse(val)), {
      message: "Invalid date format for joinDate",
    })
    .transform((val) => new Date(val)),
  
  address: z
    .string({
      required_error: "Address is required",
      invalid_type_error: "Address must be a string",
    })
    .min(2, "Address must be at least 2 characters long")
    .max(100, "Address must be less than 100 characters"),
  
  city: z
    .string({
      required_error: "City is required",
      invalid_type_error: "City must be a string",
    })
    .min(2, "City must be at least 2 characters long")
    .max(100, "City must be less than 100 characters"),
  
  state: z
    .string({
      required_error: "State is required",
      invalid_type_error: "State must be a string",
    })
    .min(2, "State must be at least 2 characters long")
    .max(100, "State must be less than 100 characters"),
  
  country: z
    .string({
      required_error: "Country is required",
      invalid_type_error: "Country must be a string",
    })
    .min(2, "Country must be at least 2 characters long")
    .max(100, "Country must be less than 100 characters"),
  
  zipcode: z
    .string({
      required_error: "Zipcode is required",
      invalid_type_error: "Zipcode must be a string",
    })
    .min(2, "Zipcode must be at least 2 characters long")
    .max(100, "Zipcode must be less than 100 characters"),

  notes: z
    .string({
      required_error: "Notes are required",
      invalid_type_error: "Notes must be a string",
    })
    .min(2, "Notes must be at least 2 characters long")
    .max(100, "Notes must be less than 100 characters"),
});

const guardupdateValidator = z.object({
   guardId: z.string()
    .min(24, "Guard ID must be a valid ObjectId")
    .max(24, "Guard ID must be a valid ObjectId"),
  
  user: z
    .string()
    .min(24, "User ID must be a valid ObjectId")
    .max(24, "User ID must be a valid ObjectId"),
  
    guardType: z
    .string()
    .min(24, "GuardType ID must be a valid ObjectId")
    .max(24, "GuardType ID must be a valid ObjectId"),

})

export default {
  guardTypeValidator,
  guardValidator,
  guardupdateValidator
};
