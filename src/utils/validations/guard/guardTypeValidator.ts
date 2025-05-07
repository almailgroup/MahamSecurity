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
