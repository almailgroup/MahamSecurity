import { UseFormSetError, Path, FieldValues } from "react-hook-form";

import Security from "@/security/Security";

export interface EncryptionType {
    mac: string;
    value: string;
    _encrypted?: boolean;
}

export const encryption = (data: any, indicator: boolean = false): EncryptionType => {
    const value = { ...new Security().encrypt(data) };
    if (indicator) {
        return { ...value, _encrypted: true };
    } else {
        return value;
    }
};

export const decryption = (data: EncryptionType): any => {
    return new Security().decrypt(data);
};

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
