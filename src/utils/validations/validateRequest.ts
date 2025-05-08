import { ZodSchema, ZodType } from "zod";
import validators from "./validators";
import { NextFunction, Request, Response } from "express";

type ValidatorFnOrSchema = ZodSchema | ((req: Request) => ZodSchema);
type ValidatorKeys = keyof typeof validators;

export const validation = (validatorName: ValidatorKeys) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    const language: any = req.headers.language
    if(language) req.i18n.changeLanguage(language);
      const schemaOrFn: ValidatorFnOrSchema = validators[validatorName];
      const validatorSchema: ZodSchema = typeof schemaOrFn === "function" ? schemaOrFn(req) : schemaOrFn;
      validatorSchema.parse(req.body);
      next();
  };
};
