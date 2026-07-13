import { ZodSchema, ZodType, ZodError } from "zod";
import validators from "./validators";
import { NextFunction, Request, Response } from "express";
import { normalizeGuardPairApiValidationErrors } from "../helper/guardPairValidationErrorHelper";

type ValidatorFnOrSchema = ZodSchema | ((req: Request) => ZodSchema);
type ValidatorKeys = keyof typeof validators;

const zodIssuesToFieldErrors = (error: ZodError): Record<string, string> =>
  error.errors.reduce((acc: Record<string, string>, err) => {
    const path = err.path.join(".");
    acc[path] = err.message;
    return acc;
  }, {});

export const validation = (validatorName: ValidatorKeys) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const lang: any = req.headers.lang;
      if (lang) req.i18n.changeLanguage(lang);
      const schemaOrFn: ValidatorFnOrSchema = validators[validatorName];
      const validatorSchema: ZodSchema = typeof schemaOrFn === "function" ? schemaOrFn(req) : schemaOrFn;
      await validatorSchema.parseAsync(req.body);
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const fieldErrors = zodIssuesToFieldErrors(error);
        const normalized =
          validatorName === "guardValidator" || validatorName === "guardupdateValidator"
            ? normalizeGuardPairApiValidationErrors(req, fieldErrors)
            : fieldErrors;
        return res.status(422).json({ error: normalized });
      }
      next(error);
    }
  };
};