import { ZodSchema } from "zod";
import { toast } from "react-toastify";

export const createZodValidator = (schema: ZodSchema) => {
   return async (values: any) => {
      try {
         schema.parse(values);
         return {};
      } catch (error: any) {
         return error.errors.reduce((acc: any, curr: any) => {
            const field = curr.path[0];
            if (!acc[field]) {
               acc[field] = curr.message;
            }
            return acc;
         }, {});
      }
   };
};

type SetFieldErrorFn = (field: string, message: string) => void;

export const handleApiError = (error: any, setFieldError?: SetFieldErrorFn) => {
   try {
      const errorCode = error.errorCode;
      const errorData = error;
      const dataError = errorData.error;
      const dataNewError = errorData.error.error;

      if (errorCode == 406) {
         const currentPath = window.location.pathname;
         const matchResult = currentPath.match(/^\/([a-z]{2})\/([^/]+)(\/|$)/);
         const hasLanguageAndUser = matchResult !== null;
         const pathLanguage = hasLanguageAndUser ? matchResult[1] : "en";
         const pathUser = hasLanguageAndUser ? matchResult[2] : null;
         window.location.replace(`/${pathLanguage}/${pathUser}/permission_denied`);
      } else if (typeof dataError === "string") {
         toast.error(dataError);
      } else if (typeof dataNewError === "string") {
         toast.error(dataNewError);
      } else if (typeof dataError === "object" && setFieldError) {
         Object.keys(dataError).forEach((key) => {
            setFieldError(key, dataError[key]);
         });
      } else {
         toast.error("Something went wrong! Please try again.");
      }
   } catch (err) {
      console.log(err);
      // toast.error("Unexpected error format.");
   }
};
