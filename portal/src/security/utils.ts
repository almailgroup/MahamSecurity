import { UseFormSetError, Path, FieldValues } from "react-hook-form";

type FormErrors = {
   [key: string]: string;
};

export function setFormErrors<T extends FieldValues>(setError: UseFormSetError<T>, errors: FormErrors) {
   Object.keys(errors).forEach((field) => {
      setError(field as Path<T>, {
         type: "manual",
         message: errors[field],
      });
   });
}
