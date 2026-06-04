import type { FormEvent } from "react";

export const markGuardFieldTouched = (
    setFieldTouched: (field: string, touched?: boolean, shouldValidate?: boolean) => void,
    field: string
) => {
    setFieldTouched(field, true, false);
};

export const handleGuardFormFieldInteraction = (
    setFieldTouched: (field: string, touched?: boolean, shouldValidate?: boolean) => void,
    event: FormEvent<HTMLFormElement>
) => {
    const target = event.target as HTMLElement & { name?: string };
    const fieldName = target.name;
    if (fieldName) {
        markGuardFieldTouched(setFieldTouched, fieldName);
    }
};
