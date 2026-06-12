import type { FocusEventHandler, FormEvent, KeyboardEvent, RefObject } from "react";
import { normalizeFieldErrorMessage } from "@/lib/validation";
import { cn } from "@/lib/utils";

export type GuardTextFieldOptions = {
    blockSpaces?: boolean;
};

export const blockSpaceKeyDown = (event: KeyboardEvent) => {
    if (event.key === " " || event.key === "Spacebar") {
        event.preventDefault();
    }
};

export const createGuardFieldBlurHandler = (options: {
    fieldName: string;
    setFieldValue: (field: string, value: unknown) => void;
    setFieldTouched: (field: string, touched?: boolean, shouldValidate?: boolean) => void;
    validateField?: (field: string) => Promise<unknown> | void;
    originalOnBlur?: FocusEventHandler<HTMLInputElement | HTMLTextAreaElement>;
}) => {
    const { fieldName, setFieldValue, setFieldTouched, validateField, originalOnBlur } = options;

    return (event: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        originalOnBlur?.(event);

        const trimmed = event.target.value.trim();
        if (trimmed !== event.target.value) {
            setFieldValue(fieldName, trimmed);
        }

        setFieldTouched(fieldName, true, false);
        void validateField?.(fieldName);
    };
};

export const createGuardTextFieldProps = <T extends Record<string, unknown>>(
    fieldName: string,
    getFieldProps: (name: string) => T,
    handlers: {
        setFieldValue: (field: string, value: unknown) => void;
        setFieldTouched: (field: string, touched?: boolean, shouldValidate?: boolean) => void;
        validateField?: (field: string) => Promise<unknown> | void;
    },
    options?: GuardTextFieldOptions
) => {
    const props = getFieldProps(fieldName);
    const blurHandler = createGuardFieldBlurHandler({
        fieldName,
        ...handlers,
        originalOnBlur: props.onBlur as FocusEventHandler<HTMLInputElement | HTMLTextAreaElement> | undefined,
    });

    if (!options?.blockSpaces) {
        return { ...props, onBlur: blurHandler };
    }

    return {
        ...props,
        onBlur: blurHandler,
        onKeyDown: (event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
            blockSpaceKeyDown(event);
            (props.onKeyDown as ((event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => void) | undefined)?.(
                event
            );
        },
    };
};

export const GUARD_FIELD_ERROR_CLASS = "!border-2 !border-red-500";
export const GUARD_FIELD_WRAPPER_ERROR_CLASS =
    "[&_input]:!border-2 [&_input]:!border-red-500 [&_button]:!border-2 [&_button]:!border-red-500";

export const markGuardFieldTouched = (
    setFieldTouched: (field: string, touched?: boolean, shouldValidate?: boolean) => void,
    field: string
) => {
    setFieldTouched(field, true, false);
};

export const clearGuardFieldError = (
    setFieldError: (field: string, message?: string | undefined) => void,
    field: string
) => {
    setFieldError(field, undefined);
};

export const clearGuardFieldErrorState = (options: {
    field: string;
    setFieldError: (field: string, message?: string | undefined) => void;
    setErrors?: (errors: Record<string, string>) => void;
    errors?: Record<string, unknown>;
}) => {
    clearGuardFieldError(options.setFieldError, options.field);
    if (options.setErrors && options.errors) {
        const nextErrors = { ...(options.errors as Record<string, string>) };
        delete nextErrors[options.field];
        options.setErrors(nextErrors);
    }
};

export const handleGuardFieldValueChange = (options: {
    field: string;
    value: unknown;
    setFieldValue: (field: string, value: unknown, shouldValidate?: boolean) => void;
    setFieldError: (field: string, message?: string | undefined) => void;
    setErrors?: (errors: Record<string, string>) => void;
    errors?: Record<string, unknown>;
}) => {
    options.setFieldValue(options.field, options.value, false);
    clearGuardFieldErrorState({
        field: options.field,
        setFieldError: options.setFieldError,
        setErrors: options.setErrors,
        errors: options.errors,
    });
};

export const isGuardNumberDuplicateApiError = (data: {
    error?: string | Record<string, unknown> | { error?: Record<string, unknown> };
}): boolean => {
    const apiError = data?.error;
    if (typeof apiError === "string") {
        const normalized = apiError.toLowerCase();
        return (
            normalized.includes("employee id already exists") ||
            normalized.includes("guard_number_already_exists") ||
            apiError.includes("Guard_number_already_exists")
        );
    }
    const fieldErrors =
        apiError && typeof apiError === "object" && "error" in apiError
            ? (apiError as { error?: Record<string, unknown> }).error
            : apiError;
    return Boolean(fieldErrors && typeof fieldErrors === "object" && "guardNumber" in fieldErrors);
};

export const extractGuardNumberDuplicateMessage = (
    data: { error?: string | Record<string, unknown> | { error?: Record<string, unknown> } },
    fallback: string
): string => {
    const apiError = data?.error;
    if (typeof apiError === "string") {
        return apiError;
    }
    const fieldErrors =
        apiError && typeof apiError === "object" && "error" in apiError
            ? (apiError as { error?: Record<string, unknown> }).error
            : apiError;
    if (fieldErrors && typeof fieldErrors === "object" && "guardNumber" in fieldErrors) {
        const message = normalizeFieldErrorMessage(fieldErrors.guardNumber);
        if (message) return message;
    }
    return fallback;
};

export const applyGuardNumberDuplicateFieldError = (options: {
    setFieldError: (field: string, message?: string | undefined) => void;
    setFieldTouched: (field: string, touched?: boolean, shouldValidate?: boolean) => void;
    setSubmitAttempted: (value: boolean) => void;
    setErrors?: (errors: Record<string, string>) => void;
    errors?: Record<string, unknown>;
    message: string;
}) => {
    options.setSubmitAttempted(true);
    options.setFieldTouched("guardNumber", true, false);
    options.setFieldError("guardNumber", options.message);
    if (options.setErrors) {
        const nextErrors = { ...(options.errors as Record<string, string> | undefined) };
        nextErrors.guardNumber = options.message;
        options.setErrors(nextErrors);
    }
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

export const guardFieldHasError = (
    errors: Record<string, unknown>,
    fieldName: string,
    submitAttempted: boolean
): boolean => Boolean(submitAttempted && errors[fieldName]);

export const getGuardFieldErrorClass = (
    errors: Record<string, unknown>,
    fieldName: string,
    submitAttempted: boolean
): string => (guardFieldHasError(errors, fieldName, submitAttempted) ? GUARD_FIELD_ERROR_CLASS : "");

export const getGuardFieldWrapperErrorClass = (
    errors: Record<string, unknown>,
    fieldName: string,
    submitAttempted: boolean
): string =>
    guardFieldHasError(errors, fieldName, submitAttempted) ? GUARD_FIELD_WRAPPER_ERROR_CLASS : "";

export const mergeGuardFieldClassName = (
    className: string | undefined,
    errors: Record<string, unknown>,
    fieldName: string,
    submitAttempted: boolean
): string => cn(className, getGuardFieldErrorClass(errors, fieldName, submitAttempted));

export const wrapGuardFieldProps = <T extends { className?: string }>(
    props: T,
    errors: Record<string, unknown>,
    fieldName: string,
    submitAttempted: boolean
): T => ({
    ...props,
    className: mergeGuardFieldClassName(props.className, errors, fieldName, submitAttempted),
});

export const getGuardFieldWrapperProps = (
    fieldName: string,
    errors: Record<string, unknown>,
    submitAttempted: boolean
) => ({
    "data-guard-field": fieldName,
    className: getGuardFieldWrapperErrorClass(errors, fieldName, submitAttempted),
});

export const touchAllGuardFormErrorFields = (
    validationErrors: Record<string, unknown>,
    setFieldTouched: (field: string, touched?: boolean, shouldValidate?: boolean) => void
) => {
    Object.keys(validationErrors).forEach((field) => {
        setFieldTouched(field, true, false);
    });
};

export const scrollToFirstGuardFormError = (
    form: HTMLFormElement | null,
    validationErrors: Record<string, unknown>
) => {
    if (!form || Object.keys(validationErrors).length === 0) return;

    const scrollToFirstError = () => {
        const errorFields = new Set(Object.keys(validationErrors));
        const candidates = form.querySelectorAll<HTMLElement>("[data-guard-field], [name], [id]");

        for (const element of Array.from(candidates)) {
            const key =
                element.getAttribute("data-guard-field") ||
                element.getAttribute("name") ||
                element.getAttribute("id");
            if (!key || !errorFields.has(key)) continue;

            const scrollTarget = element.closest<HTMLElement>("[data-guard-field]") ?? element;
            scrollTarget.scrollIntoView({ behavior: "smooth", block: "center" });

            const focusable = scrollTarget.querySelector<HTMLElement>(
                'input:not([type="hidden"]), textarea, select, button:not([type="submit"]), [role="combobox"]'
            );
            focusable?.focus({ preventScroll: true });
            return;
        }
    };

    requestAnimationFrame(() => {
        requestAnimationFrame(scrollToFirstError);
    });
};

export const createGuardFormSubmitHandler = (options: {
    validateForm: () => Promise<Record<string, unknown>>;
    setErrors: (errors: Record<string, string>) => void;
    setFieldTouched: (field: string, touched?: boolean, shouldValidate?: boolean) => void;
    setSubmitAttempted: (value: boolean) => void;
    handleSubmit: (event?: FormEvent<HTMLFormElement>) => void;
    formRef: RefObject<HTMLFormElement | null>;
}) => {
    return async (event?: FormEvent<HTMLFormElement>) => {
        event?.preventDefault();
        const validationErrors = await options.validateForm();

        if (Object.keys(validationErrors).length > 0) {
            options.setSubmitAttempted(true);
            const normalizedErrors = Object.fromEntries(
                Object.entries(validationErrors).map(([field, message]) => [
                    field,
                    normalizeFieldErrorMessage(message),
                ])
            );
            options.setErrors(normalizedErrors);
            touchAllGuardFormErrorFields(validationErrors, options.setFieldTouched);
            scrollToFirstGuardFormError(options.formRef.current, validationErrors);
            return;
        }

        options.setSubmitAttempted(false);
        options.setErrors({});
        options.handleSubmit(event);
    };
};
