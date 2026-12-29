"use client";

import { ChevronDown, CircleAlert, Eye, EyeOff, Search, X } from "lucide-react";
import {
  useId,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
  type Ref,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";

import { useI18n } from "@/i18n/client";
import { cn } from "@/lib/cn";

import { Button } from "./button";

/* ------------------------------------------------------------------------------------------ */
/* Shared parts                                                                               */
/* ------------------------------------------------------------------------------------------ */

const controlBase =
  "block w-full min-h-control-lg rounded-control border-[1.5px] bg-surface px-4 text-body text-fg shadow-[inset_0_1px_2px_rgb(15_23_42/0.04)] placeholder:text-fg-muted transition-colors";
const controlBorder = (invalid: boolean) =>
  invalid ? "border-danger-fg bg-danger/5" : "border-outline-strong/70 hover:border-outline-strong focus:border-brand";
const controlDisabled =
  "disabled:cursor-not-allowed disabled:border-outline disabled:bg-disabled-bg disabled:text-disabled-fg";

type FieldIds = { inputId: string; helpId?: string; errorId?: string; describedBy?: string };

function useFieldIds(id: string | undefined, help: ReactNode, error: ReactNode): FieldIds {
  const auto = useId();
  const inputId = id ?? `field-${auto}`;
  const helpId = help ? `${inputId}-help` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  const describedBy = [helpId, errorId].filter(Boolean).join(" ") || undefined;
  return { inputId, helpId, errorId, describedBy };
}

export function FieldLabel({
  htmlFor,
  id,
  children,
  optional,
}: {
  htmlFor?: string;
  id?: string;
  children: ReactNode;
  optional?: boolean;
}) {
  const { t } = useI18n();
  return (
    <label htmlFor={htmlFor} id={id} className="block text-label font-medium text-fg">
      {children}
      {optional ? <span className="ms-2 font-normal text-fg-muted">{t("common.optional")}</span> : null}
    </label>
  );
}

export function FieldHelp({ id, children }: { id?: string; children: ReactNode }) {
  if (!children) return null;
  return (
    <p id={id} className="text-caption text-fg-muted">
      {children}
    </p>
  );
}

/** Error text below a field, in the danger colour, with an icon. */
export function FieldError({ id, children }: { id?: string; children: ReactNode }) {
  const { t } = useI18n();
  if (!children) return null;
  return (
    <p id={id} className="flex items-start gap-2 text-caption font-medium text-danger-fg">
      <span className="btn-icon-slot">
        <CircleAlert aria-hidden="true" className="size-icon" strokeWidth={2.25} />
      </span>
      <span>
        <span className="sr-only">{t("a11y.error")}: </span>
        {children}
      </span>
    </p>
  );
}

type FieldFrameProps = {
  label: ReactNode;
  help?: ReactNode;
  error?: ReactNode;
  optional?: boolean;
  className?: string;
};

function FieldFrame({
  ids,
  label,
  help,
  error,
  optional,
  className,
  children,
}: FieldFrameProps & { ids: FieldIds; children: ReactNode }) {
  return (
    <div className={cn("flex w-full flex-col gap-2", className)}>
      <FieldLabel htmlFor={ids.inputId} optional={optional}>
        {label}
      </FieldLabel>
      <FieldHelp id={ids.helpId}>{help}</FieldHelp>
      {children}
      <FieldError id={ids.errorId}>{error}</FieldError>
    </div>
  );
}

/* ------------------------------------------------------------------------------------------ */
/* Text inputs                                                                                */
/* ------------------------------------------------------------------------------------------ */

export type TextFieldProps = FieldFrameProps &
  Omit<InputHTMLAttributes<HTMLInputElement>, "className"> & {
    /** A button shown after the input, at the logical end (for example Show for passwords). */
    end?: ReactNode;
    /** An icon inside the input at the logical start. */
    startIcon?: ReactNode;
    inputClassName?: string;
    ref?: Ref<HTMLInputElement>;
  };

export function TextField({
  label,
  help,
  error,
  optional,
  className,
  id,
  end,
  startIcon,
  inputClassName,
  ref,
  ...input
}: TextFieldProps) {
  const ids = useFieldIds(id, help, error);
  const invalid = Boolean(error);
  return (
    <FieldFrame ids={ids} label={label} help={help} error={error} optional={optional} className={className}>
      <div className="flex items-stretch gap-2">
        <div className="relative min-w-0 flex-1">
          {startIcon ? (
            <span className="pointer-events-none absolute inset-y-0 start-0 flex w-12 items-center justify-center text-fg-muted">
              {startIcon}
            </span>
          ) : null}
          <input
            ref={ref}
            id={ids.inputId}
            aria-invalid={invalid || undefined}
            aria-describedby={ids.describedBy}
            className={cn(controlBase, controlBorder(invalid), controlDisabled, startIcon && "ps-12", inputClassName)}
            {...input}
          />
        </div>
        {end}
      </div>
    </FieldFrame>
  );
}

/** Password with a Show / Hide button that has a word, not just an eye. */
export function PasswordField(props: Omit<TextFieldProps, "type" | "end">) {
  const { t } = useI18n();
  const [shown, setShown] = useState(false);
  return (
    <TextField
      {...props}
      type={shown ? "text" : "password"}
      end={
        <Button
          variant="secondary"
          size="lg"
          icon={shown ? EyeOff : Eye}
          aria-label={shown ? t("a11y.hidePassword") : t("a11y.showPassword")}
          aria-pressed={shown}
          onClick={() => setShown((value) => !value)}
        >
          {shown ? t("common.hide") : t("common.show")}
        </Button>
      }
    />
  );
}

/** Native date input: familiar, keyboard friendly and localised by the browser. */
export function DateField(props: Omit<TextFieldProps, "type">) {
  return <TextField {...props} type="date" />;
}

export type SearchFieldProps = Omit<TextFieldProps, "type" | "end" | "startIcon" | "value" | "onChange"> & {
  value: string;
  onValueChange: (value: string) => void;
};

/** Search box with a visible Clear button once something is typed. */
export function SearchField({ value, onValueChange, ref, ...props }: SearchFieldProps) {
  const { t } = useI18n();
  return (
    <TextField
      {...props}
      ref={ref}
      type="search"
      value={value}
      onChange={(event) => onValueChange(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === "Escape" && value) {
          event.preventDefault();
          onValueChange("");
        }
        props.onKeyDown?.(event);
      }}
      startIcon={<Search aria-hidden="true" className="size-5" strokeWidth={2.25} />}
      end={
        value ? (
          <Button
            variant="secondary"
            size="lg"
            icon={X}
            aria-label={t("a11y.clearSearch")}
            onClick={() => onValueChange("")}
          >
            {t("common.clear")}
          </Button>
        ) : null
      }
    />
  );
}

export type TextAreaProps = FieldFrameProps &
  Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "className"> & { ref?: Ref<HTMLTextAreaElement> };

export function TextArea({ label, help, error, optional, className, id, rows = 4, ref, ...textarea }: TextAreaProps) {
  const ids = useFieldIds(id, help, error);
  const invalid = Boolean(error);
  return (
    <FieldFrame ids={ids} label={label} help={help} error={error} optional={optional} className={className}>
      <textarea
        ref={ref}
        id={ids.inputId}
        rows={rows}
        aria-invalid={invalid || undefined}
        aria-describedby={ids.describedBy}
        className={cn(controlBase, controlBorder(invalid), controlDisabled, "min-h-32 py-3 leading-normal")}
        {...textarea}
      />
    </FieldFrame>
  );
}

/* ------------------------------------------------------------------------------------------ */
/* Choices                                                                                    */
/* ------------------------------------------------------------------------------------------ */

export type SelectOption = { value: string; label: string; disabled?: boolean };

export type SelectProps = FieldFrameProps &
  Omit<SelectHTMLAttributes<HTMLSelectElement>, "className" | "children"> & {
    options: SelectOption[];
    /** Shown first with an empty value, for example "Choose one". */
    placeholder?: string;
    ref?: Ref<HTMLSelectElement>;
  };

export function Select({
  label,
  help,
  error,
  optional,
  className,
  id,
  options,
  placeholder,
  ref,
  ...select
}: SelectProps) {
  const ids = useFieldIds(id, help, error);
  const invalid = Boolean(error);
  return (
    <FieldFrame ids={ids} label={label} help={help} error={error} optional={optional} className={className}>
      <div className="relative">
        <select
          ref={ref}
          id={ids.inputId}
          aria-invalid={invalid || undefined}
          aria-describedby={ids.describedBy}
          className={cn(controlBase, controlBorder(invalid), controlDisabled, "cursor-pointer appearance-none pe-12")}
          {...select}
        >
          {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
          {options.map((option) => (
            <option key={option.value} value={option.value} disabled={option.disabled}>
              {option.label}
            </option>
          ))}
        </select>
        <span className="pointer-events-none absolute inset-y-0 end-0 flex w-12 items-center justify-center text-fg">
          <ChevronDown aria-hidden="true" className="size-5" strokeWidth={2.25} />
        </span>
      </div>
    </FieldFrame>
  );
}

type CheckProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "className"> & {
  label: ReactNode;
  help?: ReactNode;
  error?: ReactNode;
  className?: string;
  ref?: Ref<HTMLInputElement>;
};

/** Checkbox with a 48px tall hit area; the whole label is clickable. */
export function Checkbox({ label, help, error, className, id, ref, ...input }: CheckProps) {
  const ids = useFieldIds(id, help, error);
  const invalid = Boolean(error);
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <label htmlFor={ids.inputId} className="flex min-h-control-md cursor-pointer items-start gap-3 py-2.5">
        <span className="btn-icon-slot">
          <input
            ref={ref}
            id={ids.inputId}
            type="checkbox"
            aria-invalid={invalid || undefined}
            aria-describedby={ids.describedBy}
            className={cn(
              "size-6 flex-none cursor-pointer rounded accent-brand disabled:cursor-not-allowed",
              invalid && "outline-2 outline-offset-1 outline-danger-fg",
            )}
            {...input}
          />
        </span>
        <span className="flex flex-col gap-1">
          <span className="text-body text-fg">{label}</span>
          <FieldHelp id={ids.helpId}>{help}</FieldHelp>
        </span>
      </label>
      <FieldError id={ids.errorId}>{error}</FieldError>
    </div>
  );
}

/** On/off switch. Shows the state as a word too, so it never depends on colour or position alone. */
export function Switch({
  label,
  help,
  error,
  className,
  id,
  ref,
  checked,
  defaultChecked,
  onChange,
  ...input
}: CheckProps) {
  const { t } = useI18n();
  const ids = useFieldIds(id, help, error);
  const controlled = checked !== undefined;
  const [inner, setInner] = useState(Boolean(defaultChecked));
  const on = controlled ? Boolean(checked) : inner;
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <label
        htmlFor={ids.inputId}
        className="flex min-h-control-md cursor-pointer items-center justify-between gap-4 py-2"
      >
        <span className="flex flex-col gap-1">
          <span className="text-body text-fg">{label}</span>
          <FieldHelp id={ids.helpId}>{help}</FieldHelp>
        </span>
        <span className="flex flex-none items-center gap-3">
          <span aria-hidden="true" className="min-w-[3ch] text-end text-label font-semibold text-fg">
            {on ? t("common.on") : t("common.off")}
          </span>
          <span className="relative inline-flex">
            <input
              ref={ref}
              id={ids.inputId}
              type="checkbox"
              role="switch"
              aria-describedby={ids.describedBy}
              aria-invalid={error ? true : undefined}
              className="peer absolute inset-0 z-10 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
              checked={controlled ? checked : undefined}
              defaultChecked={controlled ? undefined : defaultChecked}
              onChange={(event) => {
                if (!controlled) setInner(event.target.checked);
                onChange?.(event);
              }}
              {...input}
            />
            <span
              aria-hidden="true"
              className={cn(
                "flex h-8 w-14 items-center rounded-pill border-[1.5px] p-0.5 transition-colors",
                on ? "border-brand bg-brand" : "border-outline-strong bg-surface-muted",
                "peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus",
                "peer-disabled:border-outline peer-disabled:bg-disabled-bg",
              )}
            >
              <span
                className={cn(
                  "size-6 rounded-pill shadow-sm transition-transform",
                  on ? "translate-x-6 bg-on-brand rtl:-translate-x-6" : "bg-outline-strong",
                )}
              />
            </span>
          </span>
        </span>
      </label>
      <FieldError id={ids.errorId}>{error}</FieldError>
    </div>
  );
}

export type RadioOption = { value: string; label: string; help?: string; disabled?: boolean };

export function RadioGroup({
  name,
  legend,
  help,
  error,
  options,
  value,
  defaultValue,
  onValueChange,
  className,
}: {
  name: string;
  legend: ReactNode;
  help?: ReactNode;
  error?: ReactNode;
  options: RadioOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  className?: string;
}) {
  const auto = useId();
  const base = `radio-${auto}`;
  const helpId = help ? `${base}-help` : undefined;
  const errorId = error ? `${base}-error` : undefined;
  const describedBy = [helpId, errorId].filter(Boolean).join(" ") || undefined;
  return (
    <fieldset className={cn("flex flex-col gap-2", className)} aria-describedby={describedBy}>
      <legend className="mb-2 text-label font-medium text-fg">{legend}</legend>
      <FieldHelp id={helpId}>{help}</FieldHelp>
      <div className="flex flex-col">
        {options.map((option) => {
          const optionId = `${base}-${option.value}`;
          return (
            <label
              key={option.value}
              htmlFor={optionId}
              className="flex min-h-control-md cursor-pointer items-start gap-3 py-2.5"
            >
              <span className="btn-icon-slot">
                <input
                  id={optionId}
                  type="radio"
                  name={name}
                  value={option.value}
                  disabled={option.disabled}
                  checked={value === undefined ? undefined : value === option.value}
                  defaultChecked={value === undefined ? defaultValue === option.value : undefined}
                  onChange={(event) => onValueChange?.(event.target.value)}
                  className="size-6 flex-none cursor-pointer accent-brand disabled:cursor-not-allowed"
                />
              </span>
              <span className="flex flex-col gap-1">
                <span className="text-body text-fg">{option.label}</span>
                {option.help ? <span className="text-caption text-fg-muted">{option.help}</span> : null}
              </span>
            </label>
          );
        })}
      </div>
      <FieldError id={errorId}>{error}</FieldError>
    </fieldset>
  );
}
