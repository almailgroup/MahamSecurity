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

export default {
  guardTypeValidator,
};
