import { ZodSchema } from "zod";

export const createZodValidator = (schema: ZodSchema) => {
  return async (values: any) => {
    try {
      schema.parse(values);
      return {};
    } catch (error: any) {
      return error.errors.reduce((acc: any, curr: any) => {
        acc[curr.path[0]] = curr.message;
        return acc;
      }, {});
    }
  };
};
