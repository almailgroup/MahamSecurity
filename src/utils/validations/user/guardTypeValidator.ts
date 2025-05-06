import { z } from "zod";

// Validator for creating or updating GuardType
const guardTypeValidator = z.object({
  // For creation and update, title is required
  title: z
    .string({
      required_error: "Title is required",
      invalid_type_error: "Title must be a string",
    })
    .min(2, "Title must be at least 2 characters long")
    .max(100, "Title must be less than 100 characters"),

  // Optional fields for update (isActive might not be provided)
//   isActive: z
//     .number()
//     .optional()
//     .refine(value => value === 1 || value === 2, "isActive must be 1 (active) or 2 (inactive)"),

  // ID validation for update or delete requests
//   id: z
//     .string({
//       required_error: "ID is required in the request body",
//       invalid_type_error: "ID must be a string",
//     })
//     .uuid("Invalid ID format"), // Optional: if you're using UUID for your ids, you can validate the format
});

export default {
  guardTypeValidator,
};
