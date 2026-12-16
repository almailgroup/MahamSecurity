"use client";

import { MessageSquareHeart } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";

import { FormDialog } from "@/components/companies/form-dialog";
import { useShellState } from "@/components/shell/shell-state";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { RadioGroup, TextArea } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { useToast } from "@/components/ui/toast";
import { canGiveFeedback } from "@/config/comms-access";
import { useI18n } from "@/i18n/client";
import { errorText, type ActionError } from "@/lib/action-result";
import { DESCRIPTION_MAX, giveFeedbackSchema, ratings, topics } from "@/lib/feedback/feedback";
import { checkValues } from "@/lib/form-check";
import { goToSignIn } from "@/lib/use-server-form";
import { giveFeedback } from "@/server/actions/feedback";

/**
 * "Give feedback" in the account menu, for sub admins (the old user menu's Give feedback; the
 * server refuses feedback from the platform owner). The form opens in a dialog outside the menu.
 */
export function GiveFeedbackItem({ className, onPick }: { className: string; onPick: () => void }) {
  const { t } = useI18n();
  const { viewer } = useShellState();
  const [open, setOpen] = useState(false);
  if (!canGiveFeedback(viewer)) return null;
  return (
    <li>
      <button
        type="button"
        className={className}
        onClick={() => {
          onPick();
          setOpen(true);
        }}
      >
        <MessageSquareHeart aria-hidden="true" className="size-icon-lg flex-none" strokeWidth={2} />
        {t("feedback.give.menu")}
      </button>
      {open ? createPortal(<GiveFeedbackDialog onClose={() => setOpen(false)} />, document.body) : null}
    </li>
  );
}

function GiveFeedbackDialog({ onClose }: { onClose: () => void }) {
  const { t, locale } = useI18n();
  const toast = useToast();
  const [rating, setRating] = useState("");
  const [topic, setTopic] = useState("");
  const [description, setDescription] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState<ActionError | null>(null);
  const [sending, startSending] = useTransition();
  const form = useRef<HTMLFormElement>(null);

  const send = () => {
    const checked = checkValues(giveFeedbackSchema, { rating: Number(rating) || 0, topic: Number(topic) || 0, description });
    if (!checked.ok) {
      const next: Record<string, string> = {};
      for (const [field, key] of Object.entries(checked.errors)) if (key) next[field] = t(key);
      setErrors(next);
      const firstField = ["rating", "topic", "description"].find((field) => next[field]);
      form.current?.querySelector<HTMLElement>(firstField === "description" ? "textarea" : `input[name="feedback-${firstField}"]`)?.focus();
      return;
    }
    setProblem(null);
    startSending(async () => {
      const result = await giveFeedback(checked.data);
      if (result.ok) {
        if (result.message) toast.success(result.message);
        onClose();
        return;
      }
      if (result.error.kind === "signedOut") return goToSignIn(locale);
      if (result.error.kind === "fields") return setErrors(result.error.fields);
      setProblem(result.error);
    });
  };

  return (
    <FormDialog open title={t("feedback.give.title")} onClose={onClose}>
      <form
        ref={form}
        noValidate
        className="flex flex-col gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
      >
        <p className="text-body text-fg">{t("feedback.give.lead")}</p>
        <RadioGroup
          name="feedback-rating"
          legend={t("feedback.give.rating")}
          value={rating}
          error={errors.rating}
          onValueChange={(value) => {
            setRating(value);
            setErrors((current) => ({ ...current, rating: "" }));
          }}
          options={[...ratings].reverse().map((value) => ({ value: String(value), label: t(`feedback.ratings.r${value}`) }))}
        />
        <RadioGroup
          name="feedback-topic"
          legend={t("feedback.give.topic")}
          value={topic}
          error={errors.topic}
          onValueChange={(value) => {
            setTopic(value);
            setErrors((current) => ({ ...current, topic: "" }));
          }}
          options={topics.map((value) => ({ value: String(value), label: t(`feedback.topics.t${value}`) }))}
        />
        <TextArea
          label={t("feedback.give.text")}
          optional
          help={t("feedback.give.textHelp", { count: description.trim().length, max: DESCRIPTION_MAX })}
          value={description}
          rows={4}
          maxLength={DESCRIPTION_MAX + 50}
          error={errors.description}
          onChange={(event) => {
            setDescription(event.target.value);
            setErrors((current) => ({ ...current, description: "" }));
          }}
        />
        {problem ? <Notice kind="error">{errorText(problem, t)}</Notice> : null}
        <ButtonRow stack="always">
          <Button type="submit" variant="primary" size="lg" busy={sending}>
            {t("feedback.give.send")}
          </Button>
          <Button variant="secondary" size="lg" onClick={onClose} disabled={sending}>
            {t("common.cancel")}
          </Button>
        </ButtonRow>
      </form>
    </FormDialog>
  );
}
