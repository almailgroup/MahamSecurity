import { ZodSchema } from "zod";
import { toast } from "react-toastify";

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

type SetFieldErrorFn = (field: string, message: string) => void;

export const normalizeFieldErrorMessage = (value: unknown): string => {
   if (typeof value === "string") return value;
   if (value === null || value === undefined) return "";
   if (typeof value === "object") {
      const record = value as Record<string, unknown>;
      if (typeof record.message === "string") return record.message;
      const firstString = Object.values(record).find((entry) => typeof entry === "string");
      if (typeof firstString === "string") return firstString;
   }
   return "";
};

export const formatApiErrorMessage = (error: unknown): string => {
   if (typeof error === "string") return error;
   if (!error || typeof error !== "object") return "";

   const fieldErrors = (() => {
      const record = error as Record<string, unknown>;
      if (record.error && typeof record.error === "object" && record.error !== null) {
         return Object.values(record.error as Record<string, unknown>);
      }
      return Object.values(record);
   })();

   const messages = fieldErrors
      .map((entry) => normalizeFieldErrorMessage(entry))
      .filter((message) => message.length > 0);

   return messages.join(", ");
};

const extractApiFieldErrors = (error: unknown): Record<string, unknown> | null => {
   if (!error || typeof error !== "object") return null;
   const record = error as Record<string, unknown>;
   if (record.error && typeof record.error === "object" && record.error !== null) {
      return record.error as Record<string, unknown>;
   }
   const keys = Object.keys(record);
   if (keys.length > 0 && keys.every((key) => key !== "errorCode" && key !== "status")) {
      return record;
   }
   return null;
};

export const handleApiError = (error: any, setFieldError?: SetFieldErrorFn) => {
   try {
      const errorCode = error?.errorCode;
      const fieldErrors = extractApiFieldErrors(error);

      if (errorCode == 406) {
         const currentPath = window.location.pathname;
         const matchResult = currentPath.match(/^\/([a-z]{2})\/([^/]+)(\/|$)/);
         const hasLanguageAndUser = matchResult !== null;
         const pathLanguage = hasLanguageAndUser ? matchResult[1] : "en";
         const pathUser = hasLanguageAndUser ? matchResult[2] : null;
         window.location.replace(`/${pathLanguage}/${pathUser}/permission_denied`);
         return;
      }

      if (fieldErrors && setFieldError) {
         let hasFieldError = false;
         Object.keys(fieldErrors).forEach((key) => {
            const message = normalizeFieldErrorMessage(fieldErrors[key]);
            if (message) {
               setFieldError(key, message);
               hasFieldError = true;
            }
         });
         if (hasFieldError) return;
      }

      const dataError = error?.error;
      const dataNewError = error?.error?.error;

      if (typeof dataError === "string") {
         toast.error(dataError);
      } else if (typeof dataNewError === "string") {
         toast.error(dataNewError);
      } else {
         const formatted = formatApiErrorMessage(error);
         toast.error(formatted || "Something went wrong! Please try again.");
      }
   } catch (err) {
      console.log(err);
   }
};
