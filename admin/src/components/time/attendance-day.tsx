"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";

import { FormProblem } from "@/components/account/form-problem";
import { DetailList } from "@/components/companies/detail-list";
import { FormDialog } from "@/components/companies/form-dialog";
import { useAreaAction } from "@/components/companies/use-area-action";
import { Button } from "@/components/ui/button";
import { ButtonRow } from "@/components/ui/button-row";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Checkbox, RadioGroup, TextArea, TextField } from "@/components/ui/fields";
import { Notice } from "@/components/ui/notice";
import { Section } from "@/components/ui/section";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/i18n/client";
import { formatDay, formatDayTime, formatPenalty, formatTime, hhmmInZone, shiftHours, splitMinutes } from "@/lib/time/format";
import { approvalLabel, dayLabel, finalActionKey, manualActionKey, selfieLabel } from "@/lib/time/labels";
import { dayLocked, type AttendanceDay, type Session } from "@/lib/time/model";
import { manualEntrySchema, REASON_MAX, sessionTimesSchema } from "@/lib/time/schemas";
import { useServerForm } from "@/lib/use-server-form";
import { addManualEntry, deleteSession, editSessionTimes } from "@/server/actions/time-attendance";

import { DialogButtons, Picture, PlaceLink, Status } from "./parts";

export type DayCan = { edit: boolean; remove: boolean };

/** One day of one person: sessions with selfies and places, selfie requests, outcomes, and the changes the viewer may make. */
export function AttendanceDayView({ day, zone, today, can }: { day: AttendanceDay; zone: string; today: string; can: DayCan }) {
  const { t, intlLocale } = useI18n();
  const locked = dayLocked(day, today);
  const mayChange = (can.edit || can.remove) && !locked;
  const [editing, setEditing] = useState<Session | null>(null);
  const [removing, setRemoving] = useState<Session | null>(null);
  const [manual, setManual] = useState(false);
  const action = useAreaAction();
  const worked = day.workedMinutes === null ? null : splitMinutes(day.workedMinutes);
  const final = finalActionKey(day.finalAction?.type ?? null);
  const manualKey = manualActionKey(day.manualAction?.type ?? null);

  return (
    <div className="flex flex-col gap-8">
      {locked && (can.edit || can.remove) ? (
        <Notice kind="info">{locked === "today" ? t("time.attendance.lockedToday") : t("time.attendance.lockedPending")}</Notice>
      ) : null}
      <Section title={t("time.attendance.dayTitle")}>
        <DetailList
          empty={t("time.common.notSet")}
          items={[
            { label: day.person.workforce === "supervisor" ? t("time.common.supervisor") : t("time.common.employee"), value: day.person.name },
            { label: t("time.common.email"), value: day.person.email, ltr: true },
            { label: t("time.common.day"), value: formatDay(day.date, intlLocale) },
            { label: t("time.common.site"), value: day.site?.name ?? "" },
            { label: t("time.common.shift"), value: day.shift ? `${day.shift.name} · ${shiftHours(day.shift.start, day.shift.end, intlLocale)}` : "" },
            { label: t("time.filters.status"), value: <Status label={dayLabel(day.status, day.weekOff)} /> },
            { label: t("time.attendance.worked"), value: worked ? t("time.attendance.hoursMinutes", { hours: worked.hours, minutes: worked.minutes }) : "" },
            {
              label: t("time.attendance.finalOutcome"),
              value: final ? `${t(final)}${day.finalAction?.amount ? ` · ${formatPenalty(day.finalAction.amount, intlLocale)}` : ""}` : "",
            },
            {
              label: t("time.attendance.manualOutcome"),
              value: manualKey ? `${t(manualKey)}${day.manualAction?.amount ? ` · ${formatPenalty(day.manualAction.amount, intlLocale)}` : ""}` : "",
            },
            ...(day.leave ? [{ label: t("time.attendance.leave"), value: day.leave === "leave" ? t("time.attendance.status.leave") : day.leave }] : []),
            ...(day.holiday ? [{ label: t("time.attendance.holiday"), value: day.holiday === "holiday" ? t("time.attendance.status.holiday") : day.holiday }] : []),
          ]}
        />
        {day.finalAction?.amount ? <p className="mt-4 text-caption text-fg-muted">{t("time.common.storedAmount")}</p> : null}
      </Section>

      <Section title={t("time.attendance.sessions")} description={t("time.attendance.sessionsHelp")}>
        {day.sessions.length === 0 ? (
          <p className="text-body text-fg-muted">{t("time.attendance.noSessions")}</p>
        ) : (
          <ol className="flex flex-col gap-4">
            {day.sessions.map((session, index) => (
              <li key={session.id} className="flex flex-col gap-4 rounded-card border border-outline p-4 sm:p-5">
                <h3 className="text-h4 font-semibold text-fg">{t("time.attendance.sessionNumber", { number: index + 1 })}</h3>
                <div className="grid gap-6 md:grid-cols-2">
                  <SessionSide
                    label={t("time.attendance.checkIn")}
                    time={session.checkIn ? formatTime(session.checkIn, intlLocale, zone) : ""}
                    manual={session.manualIn}
                    selfie={session.inSelfie}
                    place={session.inPlace}
                    approval={session.inApproval}
                    approvalLabelKey="time.attendance.lateRequest"
                  />
                  <SessionSide
                    label={t("time.attendance.checkOut")}
                    time={session.checkOut ? formatTime(session.checkOut, intlLocale, zone) : ""}
                    manual={session.manualOut}
                    auto={session.autoCheckedOut}
                    selfie={session.outSelfie}
                    place={session.outPlace}
                    approval={session.outApproval}
                    approvalLabelKey="time.attendance.earlyRequest"
                  />
                </div>
                {mayChange ? (
                  <ButtonRow>
                    {can.remove ? (
                      <Button variant="danger" size="md" icon={Trash2} onClick={() => setRemoving(session)}>
                        {t("time.attendance.deleteSession")}
                      </Button>
                    ) : null}
                    {can.edit && session.checkIn ? (
                      <Button variant="secondary" size="md" icon={Pencil} onClick={() => setEditing(session)}>
                        {t("time.attendance.changeTimes")}
                      </Button>
                    ) : null}
                  </ButtonRow>
                ) : null}
              </li>
            ))}
          </ol>
        )}
      </Section>

      <Section title={t("time.attendance.reminders")}>
        {day.reminders.length === 0 ? (
          <p className="text-body text-fg-muted">{t("time.attendance.noReminders")}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {day.reminders.map((reminder) => (
              <li key={reminder.id} className="flex flex-wrap items-center gap-4 rounded-card border border-outline p-4">
                <span className="flex min-w-48 flex-col gap-1">
                  <span className="text-body text-fg">{t("time.attendance.sentAt", { time: formatDayTime(reminder.sentAt, intlLocale, zone) })}</span>
                  <span className="text-caption text-fg-muted">{reminder.scheduled ? t("time.attendance.bySchedule") : t("time.attendance.sentByPerson")}</span>
                </span>
                {reminder.status !== null ? <Status label={selfieLabel(reminder.status)} /> : null}
                <Picture src={reminder.selfie} label={t("time.common.viewSelfie")} />
              </li>
            ))}
          </ul>
        )}
      </Section>

      {day.pendingManual.length > 0 ? (
        <Section title={t("time.attendance.pendingManual")}>
          <ul className="flex flex-col gap-3">
            {day.pendingManual.map((entry) => {
              const key = manualActionKey(entry.action);
              return (
                <li key={entry.id} className="flex flex-col gap-1 rounded-card border border-outline p-4">
                  <span className="text-body font-semibold text-fg">{key ? t(key) : t("time.common.notSet")}</span>
                  {entry.reason ? <bdi className="text-body text-fg">{entry.reason}</bdi> : null}
                  {entry.requestedBy ? <span className="text-caption text-fg-muted">{t("time.manual.requestedBy", { name: entry.requestedBy })}</span> : null}
                </li>
              );
            })}
          </ul>
        </Section>
      ) : null}

      {can.edit && !locked && day.scheduleId ? (
        <div>
          <Button variant="secondary" icon={Plus} onClick={() => setManual(true)}>
            {t("time.attendance.addManual")}
          </Button>
        </div>
      ) : null}

      {editing ? (
        <FormDialog open title={t("time.attendance.changeTimesTitle", { name: day.person.name })} onClose={() => setEditing(null)}>
          <SessionTimesForm session={editing} date={day.date} zone={zone} onDone={() => setEditing(null)} />
        </FormDialog>
      ) : null}
      <ConfirmDialog
        open={removing !== null}
        title={t("time.attendance.deleteTitle", { name: day.person.name, date: formatDay(day.date, intlLocale) })}
        message={t("time.attendance.deleteMessage")}
        confirmLabel={t("time.attendance.deleteSession")}
        cancelLabel={t("time.common.keep")}
        busy={action.pending}
        onCancel={() => setRemoving(null)}
        onConfirm={() => removing && action.run(() => deleteSession({ id: removing.id }), () => setRemoving(null))}
      />
      {manual ? (
        <FormDialog open title={t("time.attendance.addManualTitle", { name: day.person.name, date: formatDay(day.date, intlLocale) })} onClose={() => setManual(false)}>
          <ManualEntryForm day={day} onDone={() => setManual(false)} />
        </FormDialog>
      ) : null}
    </div>
  );
}

function SessionSide({
  label,
  time,
  manual,
  auto,
  selfie,
  place,
  approval,
  approvalLabelKey,
}: {
  label: string;
  time: string;
  manual: boolean;
  auto?: boolean;
  selfie: string | null;
  place: Session["inPlace"];
  approval: number | null;
  approvalLabelKey: "time.attendance.lateRequest" | "time.attendance.earlyRequest";
}) {
  const { t } = useI18n();
  return (
    <div className="flex flex-col gap-3">
      <p className="flex flex-wrap items-baseline gap-2">
        <span className="text-caption font-medium text-fg-muted">{label}</span>
        <span className="text-body font-semibold text-fg">{time || "—"}</span>
        {manual ? <span className="text-caption text-fg-muted">{t("time.attendance.setByHand")}</span> : null}
        {auto ? <span className="text-caption text-fg-muted">{t("time.attendance.autoOut")}</span> : null}
      </p>
      {approval !== null ? (
        <p className="flex flex-wrap items-center gap-2 text-body text-fg">
          {t(approvalLabelKey)} <Status label={approvalLabel(approval)} />
        </p>
      ) : null}
      {time ? <Picture src={selfie} label={t("time.common.viewSelfie")} /> : null}
      {place ? <PlaceLink place={place} /> : time ? <span className="text-body text-fg-muted">{t("time.attendance.noPlace")}</span> : null}
    </div>
  );
}

function SessionTimesForm({ session, date, zone, onDone }: { session: Session; date: string; zone: string; onDone: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const form = useServerForm(sessionTimesSchema);
  const originalIn = hhmmInZone(session.checkIn, zone);
  const originalOut = hhmmInZone(session.checkOut, zone);
  const [editOut, setEditOut] = useState(Boolean(session.checkOut));
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) => editSessionTimes({ ...values, sessionId: session.id, date, originalIn, originalOut }),
        (result) => {
          toast.success(result.message ?? t("time.common.saved"));
          onDone();
        },
      )}
      className="flex flex-col gap-5"
    >
      <p className="text-body text-fg">{t("time.attendance.changeTimesIntro")}</p>
      <TextField name="checkIn" type="time" label={t("time.attendance.checkIn")} defaultValue={originalIn} error={form.fieldError("checkIn")} />
      <input type="hidden" name="editOut" value={editOut ? "1" : ""} />
      <Checkbox label={session.checkOut ? t("time.attendance.changeOut") : t("time.attendance.addOut")} checked={editOut} onChange={(event) => setEditOut(event.target.checked)} />
      {editOut ? <TextField name="checkOut" type="time" label={t("time.attendance.checkOut")} defaultValue={originalOut} error={form.fieldError("checkOut")} /> : null}
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <DialogButtons onCancel={onDone} cancel={t("time.common.cancel")} save={t("time.common.saveChanges")} busy={form.pending} />
    </form>
  );
}

function ManualEntryForm({ day, onDone }: { day: AttendanceDay; onDone: () => void }) {
  const { t } = useI18n();
  const toast = useToast();
  const form = useServerForm(manualEntrySchema);
  const [actionType, setActionType] = useState("2");
  return (
    <form
      noValidate
      onChange={form.handleChange}
      onSubmit={form.submit(
        (values) =>
          addManualEntry({ ...values, guardId: day.person.id, schedulingId: day.scheduleId, date: day.date, attendanceId: day.sessions[0]?.id ?? "" }),
        (result) => {
          toast.success(result.message ?? t("time.common.saved"));
          onDone();
        },
      )}
      className="flex flex-col gap-5"
    >
      <p className="text-body text-fg">{t("time.attendance.manualIntro")}</p>
      <RadioGroup
        name="actionType"
        legend={t("time.attendance.outcome")}
        value={actionType}
        onValueChange={setActionType}
        error={form.fieldError("actionType")}
        options={[
          { value: "2", label: t("time.outcome.halfDay") },
          { value: "1", label: t("time.outcome.penalty") },
          { value: "3", label: t("time.outcome.absent") },
        ]}
      />
      {actionType !== "3" ? (
        <div className="grid gap-5 sm:grid-cols-2">
          <TextField name="checkInTime" type="time" label={t("time.attendance.checkIn")} defaultValue={day.shift?.start} error={form.fieldError("checkInTime")} />
          <TextField name="checkOutTime" type="time" label={t("time.attendance.checkOut")} defaultValue={day.shift?.end} error={form.fieldError("checkOutTime")} />
        </div>
      ) : null}
      {actionType === "1" ? (
        <TextField name="penaltyAmount" label={t("time.penalty.amount")} help={t("time.penalty.amountHelp")} inputMode="decimal" dir="ltr" error={form.fieldError("penaltyAmount")} />
      ) : null}
      <TextArea name="reason" label={t("time.common.reason")} help={t("time.common.reasonHelp", { max: REASON_MAX })} maxLength={REASON_MAX} error={form.fieldError("reason")} />
      <FormProblem problem={form.problem} onRetry={form.retry} retrying={form.pending} />
      <DialogButtons onCancel={onDone} cancel={t("time.common.cancel")} save={t("time.attendance.saveManual")} busy={form.pending} />
    </form>
  );
}
