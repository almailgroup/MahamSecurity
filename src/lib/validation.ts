import { ZodSchema } from "zod";
import { toast } from "react-toastify";

export const createZodValidator = (schema: ZodSchema) => {
   return async (values: any) => {
      try {
         schema.parse(values);
         return {};
      } catch (error: any) {
         return error.errors.reduce((acc: any, curr: any) => {
            const path = Array.isArray(curr.path) ? curr.path : [];
            if (path.length === 0) {
               acc._form = curr.message;
               return acc;
            }

            let cursor = acc;
            path.slice(0, -1).forEach((segment: string | number) => {
               const nextValue = cursor[segment];
               if (!nextValue || typeof nextValue !== "object" || Array.isArray(nextValue)) {
                  cursor[segment] = {};
               }
               cursor = cursor[segment];
            });

            cursor[path[path.length - 1]] = curr.message;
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
