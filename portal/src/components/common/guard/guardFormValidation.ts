import type { FocusEventHandler, FormEvent, KeyboardEvent, RefObject } from "react";
import { toast } from "react-toastify";
import { normalizeGuardPairFieldErrors } from "@/lib/guardExpiryValidation";
import { handleApiError } from "@/lib/validation";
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

        setFieldTouched(fieldName, true);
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

    const changeHandler = (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        (
            props.onChange as
                | ((event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void)
                | undefined
        )?.(event);
        handlers.setFieldTouched(fieldName, true, false);
    };

    if (!options?.blockSpaces) {
        return { ...props, onBlur: blurHandler, onChange: changeHandler };
    }

    return {
        ...props,
        onBlur: blurHandler,
        onChange: changeHandler,
        onKeyDown: (event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
            blockSpaceKeyDown(event);
            (props.onKeyDown as ((event: KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => void) | undefined)?.(
                event
            );
        },
    };
};

export const GUARD_FIELD_ERROR_CLASS = "";
export const GUARD_FIELD_WRAPPER_ERROR_CLASS = "";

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
    backendErrors?: Record<string, string>;
    setFieldTouched?: (field: string, touched?: boolean, shouldValidate?: boolean) => void;
    validateField?: (field: string) => Promise<unknown> | void;
}) => {
    const isBackendError = options.backendErrors && options.field in options.backendErrors;
    
    options.setFieldValue(options.field, options.value, !isBackendError);
    options.setFieldTouched?.(options.field, true, false);
    
    if (isBackendError && options.backendErrors) {
        options.setFieldError(options.field, options.backendErrors[options.field]);
    } else {
        clearGuardFieldErrorState({
            field: options.field,
            setFieldError: options.setFieldError,
            setErrors: options.setErrors,
            errors: options.errors,
        });
    }
};

export const normalizeGuardApiErrorPayload = (data: { error?: unknown }): unknown => {
    let payload = data?.error;
    if (payload && typeof payload === "object" && payload !== null && "error" in payload) {
        const nested = (payload as { error?: unknown }).error;
        if (nested !== undefined) {
            payload = nested;
        }
    }
    return payload;
};

export const coerceGuardFieldErrorMessage = (value: unknown): string => {
    if (typeof value === "string") {
        return value;
    }
    if (Array.isArray(value)) {
        for (const item of value) {
            const message = coerceGuardFieldErrorMessage(item);
            if (message) {
                return message;
            }
        }
        return "";
    }
    if (value && typeof value === "object") {
        const record = value as Record<string, unknown>;
        if (typeof record.guardNumber === "string") {
            return record.guardNumber;
        }
        if (typeof record.message === "string") {
            return record.message;
        }
        if (typeof record.error === "string") {
            return record.error;
        }
    }
    return "";
};

const isGuardNumberDuplicateErrorString = (value: string): boolean => {
    const normalized = value.toLowerCase();
    return (
        normalized.includes("employee id already exists") ||
        normalized.includes("guard_number_already_exists") ||
        value.includes("Guard_number_already_exists") ||
        (normalized.includes("e11000") &&
            normalized.includes("guardnumber") &&
            (normalized.includes("dup key") || normalized.includes("duplicate key")))
    );
};

export const isGuardNumberDuplicateApiError = (data: {
    error?: string | Record<string, unknown> | { error?: Record<string, unknown> };
}): boolean => {
    const payload = normalizeGuardApiErrorPayload(data);
    if (typeof payload === "string") {
        return isGuardNumberDuplicateErrorString(payload);
    }
    if (payload && typeof payload === "object") {
        const record = payload as Record<string, unknown>;
        // Handles both "guardNumber" and Zod dot-path "guardNumber.guardNumber"
        if (
            Object.keys(record).some(
                (key) => key === "guardNumber" || key.endsWith(".guardNumber")
            )
        ) {
            return true;
        }
        const nestedMessage = coerceGuardFieldErrorMessage(record.message ?? record.error);
        if (typeof nestedMessage === "string" && isGuardNumberDuplicateErrorString(nestedMessage)) {
            return true;
        }
    }
    return false;
};

export const extractGuardNumberDuplicateMessage = (
    data: { error?: string | Record<string, unknown> | { error?: Record<string, unknown> } },
    fallback: string
): string => {
    const payload = normalizeGuardApiErrorPayload(data);
    if (typeof payload === "string") {
        if (isGuardNumberDuplicateErrorString(payload)) {
            return fallback;
        }
        return payload;
    }

    if (payload && typeof payload === "object") {
        // Handles "guardNumber" and Zod dot-path "guardNumber.guardNumber"
        const record = payload as Record<string, unknown>;
        const matchingKey = Object.keys(record).find(
            (key) => key === "guardNumber" || key.endsWith(".guardNumber")
        );
        if (matchingKey) {
            const message = coerceGuardFieldErrorMessage(record[matchingKey]);
            if (message) {
                return message;
            }
        }
        const nestedMessage = coerceGuardFieldErrorMessage(record.message ?? record.error);
        if (typeof nestedMessage === "string" && isGuardNumberDuplicateErrorString(nestedMessage)) {
            return fallback;
        }
    }

    return fallback;
};

export const handleGuardFormApiError = (options: {
    data: { error?: unknown; status?: number };
    t: (key: string) => string;
    setFieldError: (field: string, message?: string) => void;
    setFieldTouched: (field: string, touched?: boolean, shouldValidate?: boolean) => void;
    setSubmitAttempted: (value: boolean) => void;
    setErrors?: (errors: Record<string, string>) => void;
    errors?: Record<string, unknown>;
    formRef: RefObject<HTMLFormElement | null>;
    duplicateFallbackMessage: string;
    includePassportInPair?: boolean;
}): boolean => {
    if (isGuardNumberDuplicateApiError(options.data as { error?: string | Record<string, unknown> | { error?: Record<string, unknown> } })) {
        const duplicateMessage = extractGuardNumberDuplicateMessage(
            options.data as { error?: string | Record<string, unknown> | { error?: Record<string, unknown> } },
            options.duplicateFallbackMessage
        );
        applyGuardNumberDuplicateFieldError({
            setFieldError: options.setFieldError,
            setFieldTouched: options.setFieldTouched,
            setSubmitAttempted: options.setSubmitAttempted,
            setErrors: options.setErrors,
            errors: options.errors,
            message: duplicateMessage,
        });
        scrollToFirstGuardFormError(options.formRef.current, { guardNumber: duplicateMessage });
        return true;
    }

    const payload = normalizeGuardApiErrorPayload(options.data);

    if (typeof payload === "string") {
        toast.error(options.t(payload) || payload);
        return true;
    }

    if (payload && typeof payload === "object") {
        const normalizedErrors: Record<string, string> = {};

        Object.keys(payload as Record<string, unknown>).forEach((key) => {
            const message = coerceGuardFieldErrorMessage((payload as Record<string, unknown>)[key]);
            if (message) {
                const segments = key.split(".");
                const fieldKey = segments[segments.length - 1];
                normalizedErrors[fieldKey] = message;
            }
        });

        if (Object.keys(normalizedErrors).length > 0) {
            const pairNormalizedErrors = normalizeGuardPairFieldErrors(normalizedErrors, options.t, {
                includePassportInPair: options.includePassportInPair ?? true,
            });

            Object.entries(pairNormalizedErrors).forEach(([fieldKey, message]) => {
                options.setFieldError(fieldKey, message);
            });

            options.setSubmitAttempted(true);
            touchAllGuardFormErrorFields(pairNormalizedErrors, options.setFieldTouched);
            options.setErrors?.(pairNormalizedErrors);
            scrollToFirstGuardFormError(options.formRef.current, pairNormalizedErrors);
            return true;
        }
    }

    const fallbackErrors: Record<string, string> = {};
    handleApiError({ error: payload }, (field, message) => {
        const normalizedMessage = coerceGuardFieldErrorMessage(message);
        if (normalizedMessage) {
            fallbackErrors[field] = normalizedMessage;
        }
    });

    if (Object.keys(fallbackErrors).length > 0) {
        const pairNormalizedErrors = normalizeGuardPairFieldErrors(fallbackErrors, options.t, {
            includePassportInPair: options.includePassportInPair ?? true,
        });

        Object.entries(pairNormalizedErrors).forEach(([fieldKey, message]) => {
            options.setFieldError(fieldKey, message);
        });

        options.setSubmitAttempted(true);
        touchAllGuardFormErrorFields(pairNormalizedErrors, options.setFieldTouched);
        options.setErrors?.(pairNormalizedErrors);
        scrollToFirstGuardFormError(options.formRef.current, pairNormalizedErrors);
    }
    return true;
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
     console.log(target);
    console.log(target.name);
    let fieldName = target.name;

    if (!fieldName) {
        const fieldContainer = target.closest("[data-guard-field]");
        fieldName = fieldContainer?.getAttribute("data-guard-field") ?? "";
    }

    if (!fieldName) return;
    markGuardFieldTouched(setFieldTouched, fieldName);
};

export const guardFieldHasError = (
    errors: Record<string, unknown>,
    fieldName: string,
    submitAttempted: boolean,
    touched?: Record<string, boolean | undefined>
): boolean =>
    Boolean(
        errors[fieldName] && (submitAttempted || (touched && touched[fieldName]))
    );

export const getGuardFieldErrorClass = (
    errors: Record<string, unknown>,
    fieldName: string,
    submitAttempted: boolean,
    touched?: Record<string, boolean | undefined>
): string => (guardFieldHasError(errors, fieldName, submitAttempted, touched) ? GUARD_FIELD_ERROR_CLASS : "");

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
    setFieldError: (field: string, message?: string) => void;
    setFieldTouched: (field: string, touched?: boolean, shouldValidate?: boolean) => void;
    setSubmitAttempted: (value: boolean) => void;
    handleSubmit: (event?: FormEvent<HTMLFormElement>) => void;
    formRef: RefObject<HTMLFormElement | null>;
    t: (key: string) => string;
    includePassportInPair?: boolean;
    skipPairNormalization?: boolean;
}) => {
    return async (event?: FormEvent<HTMLFormElement>) => {
        event?.preventDefault();
        const rawErrors = await options.validateForm();
        const validationErrors = options.skipPairNormalization
            ? (rawErrors as Record<string, string>)
            : normalizeGuardPairFieldErrors(
                rawErrors as Record<string, string>,
                options.t,
                { includePassportInPair: options.includePassportInPair ?? true }
            );

        if (Object.keys(validationErrors).length > 0) {
            options.setSubmitAttempted(true);
            options.setErrors(validationErrors);
            Object.entries(validationErrors).forEach(([field, message]) => {
                options.setFieldError(field, message);
            });
            touchAllGuardFormErrorFields(validationErrors, options.setFieldTouched);
            scrollToFirstGuardFormError(options.formRef.current, validationErrors);
            return;
        }

        options.setSubmitAttempted(false);
        options.setErrors({});
        options.handleSubmit(event);
    };
};
