package solutions.maham.core.leave

import java.time.LocalDate
import java.time.ZoneId
import java.time.temporal.ChronoUnit
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import solutions.maham.core.model.Leave
import solutions.maham.core.model.LeaveBalances
import solutions.maham.core.model.LeaveDocument
import solutions.maham.core.model.LeaveTypeOption
import solutions.maham.core.task.AttachmentRules
import solutions.maham.core.task.LocalFile
import solutions.maham.core.task.TaskTextError
import solutions.maham.core.task.TaskTextRule
import solutions.maham.core.task.UploadedDocument
import solutions.maham.core.time.dayAt

/** Whether the form applies for a new leave or changes one. */
enum class LeaveFormMode { ADD, EDIT }

/** The person a leave is applied for on their behalf, as the form shows them. */
data class LeaveSubject(val id: String, val label: String)

/**
 * The days a leave may be applied for. A person's own leave reaches five days back, a leave on
 * somebody's behalf one calendar month back; both reach three calendar months ahead. The start
 * moves up to the person's join date. The server uses the same window.
 */
object LeaveDateWindow {
    private const val OWN_DAYS_BACK = 5L
    private const val ON_BEHALF_MONTHS_BACK = 1L
    private const val MONTHS_AHEAD = 3L

    fun of(onBehalf: Boolean, today: LocalDate, joinDate: LocalDate?): ClosedRange<LocalDate> {
        val latest = today.plusMonths(MONTHS_AHEAD)
        val windowStart = if (onBehalf) today.minusMonths(ON_BEHALF_MONTHS_BACK) else today.minusDays(OWN_DAYS_BACK)
        val earliest = when {
            joinDate == null || !joinDate.isAfter(windowStart) -> windowStart
            joinDate.isAfter(latest) -> latest
            else -> joinDate
        }
        return earliest..latest
    }
}

/** A leave type's rule the chosen days fall short of: apply [applyBeforeDays] days ahead for [leaveDays] days. */
data class AdvanceNoticeShortfall(val leaveDays: Double, val applyBeforeDays: Int) {
    companion object {
        /**
         * The rule that applies is the one with the most days that the request still reaches,
         * else the smallest rule. Null when [type] asks for no notice or the days meet it.
         */
        fun of(type: LeaveTypeOption?, requestedDays: Double, firstDay: LocalDate?, today: LocalDate): AdvanceNoticeShortfall? {
            if (type == null || type.advanceNoticeRequired != true || requestedDays <= 0 || firstDay == null) return null
            val rules = type.advanceNoticeDays
                .mapNotNull { rule ->
                    val days = rule.leaveDays ?: return@mapNotNull null
                    val before = rule.applyBeforeDays ?: return@mapNotNull null
                    if (days > 0 && before > 0) AdvanceNoticeShortfall(days, before) else null
                }
                .sortedByDescending { it.leaveDays }
            if (rules.isEmpty()) return null
            val rule = rules.firstOrNull { it.leaveDays <= requestedDays } ?: rules.last()
            val daysAhead = ChronoUnit.DAYS.between(today, firstDay)
            return if (daysAhead >= rule.applyBeforeDays) null else rule
        }
    }
}

/** What the Flutter form reads as an unlimited leave type: the balance is shown as "∞". */
val LeaveTypeOption.isUnlimited: Boolean
    get() = leaveType == LeaveCategory.UNPAID.value

/** True when the person has no day left in any leave type, or no balance at all. */
fun LeaveBalances.hasNoDaysLeft(): Boolean =
    leaveBalances.isEmpty() || leaveBalances.maxOf { it.left } <= 0.0

/**
 * What the apply and edit form holds.
 *
 * @property onBehalf the company, a company role, or a site supervisor for an employee applies
 *   for someone else; otherwise a guard or a site supervisor applies for themselves.
 * @property workforce whose leave: an employee's or a site supervisor's. A site supervisor's own
 *   leave is a site supervisor's.
 * @property choosesWorkforce the company side picks the kind of person on a new leave.
 * @property checksSchedules a site supervisor applying for an employee: every working day must
 *   lie inside that employee's schedules on the supervisor's sites.
 * @property enforcesAdvanceNotice the account is a guard or a site supervisor, whose requests
 *   must meet the leave type's advance notice.
 * @property durations the working days of the range and how much of each is taken.
 * @property custom the durations are chosen per day ("Custom") instead of whole days.
 * @property leaveTypeLabel the name shown for the leave type until the types have loaded.
 * @property noteTouched the note was typed in, so that it is checked with [NOTE_RULE] and its
 *   error is shown.
 */
data class LeaveDraft(
    val mode: LeaveFormMode,
    val onBehalf: Boolean,
    val workforce: LeaveWorkforce = LeaveWorkforce.EMPLOYEES,
    val choosesWorkforce: Boolean = false,
    val checksSchedules: Boolean = false,
    val enforcesAdvanceNotice: Boolean = false,
    val leaveId: String? = null,
    val subject: LeaveSubject? = null,
    val start: LocalDate? = null,
    val end: LocalDate? = null,
    val custom: Boolean = false,
    val durations: Map<LocalDate, LeaveDuration> = emptyMap(),
    val leaveTypeId: String? = null,
    val leaveTypeLabel: String? = null,
    val leaveTypeTouched: Boolean = false,
    val note: String = "",
    val noteTouched: Boolean = false,
    val existingFiles: List<LeaveDocument> = emptyList(),
    val removedFileIds: List<String> = emptyList(),
    val newFiles: List<LocalFile> = emptyList(),
) {
    /** A leave changed on someone's behalf: only its leave type can change. */
    val isReadOnly: Boolean
        get() = mode == LeaveFormMode.EDIT && onBehalf

    val fileCount: Int
        get() = existingFiles.size + newFiles.size

    val leaveDays: Double
        get() = durations.values.sumOf { it.days }

    val hasRange: Boolean
        get() = start != null && end != null

    /** The person is known: always for one's own leave, once picked on someone's behalf. */
    val hasPerson: Boolean
        get() = !onBehalf || subject != null

    val noteRule: TaskTextRule
        get() = if (noteTouched) NOTE_RULE else TaskTextRule.UNTOUCHED

    val noteError: TaskTextError?
        get() = noteRule.check(note)

    /** The first day taken, which the advance notice counts to. */
    val firstLeaveDay: LocalDate?
        get() = durations.keys.minOrNull() ?: start

    /** A new range of whole days. */
    fun withRange(start: LocalDate, end: LocalDate, weekOffDays: Collection<Int>): LeaveDraft = copy(
        start = start,
        end = end,
        custom = false,
        durations = fullDays(start, end, weekOffDays),
    )

    /** Whole days, which resets every day to a full day, or durations chosen per day. */
    fun withCustom(custom: Boolean, weekOffDays: Collection<Int>): LeaveDraft {
        if (custom) return copy(custom = true)
        val start = start ?: return copy(custom = false)
        val end = end ?: return copy(custom = false)
        return copy(custom = false, durations = fullDays(start, end, weekOffDays))
    }

    fun withDuration(day: LocalDate, duration: LeaveDuration): LeaveDraft =
        if (day in durations) copy(durations = durations + (day to duration)) else this

    /**
     * The person's week-offs became known: the days of the range are counted again. Durations
     * chosen per day are kept for the days that stay.
     */
    fun withWeekOffDays(weekOffDays: Collection<Int>): LeaveDraft {
        val start = start ?: return this
        val end = end ?: return this
        val days = workingDays(start, end, weekOffDays)
        val updated = days.associateWith { day -> if (custom) durations[day] ?: LeaveDuration.FULL_DAY else LeaveDuration.FULL_DAY }
        return copy(durations = updated)
    }

    /** A range that starts before the person joined is dropped. */
    fun withoutDatesBefore(joinDate: LocalDate?): LeaveDraft {
        val start = start ?: return this
        if (joinDate == null || !start.isBefore(joinDate)) return this
        return copy(start = null, end = null, durations = emptyMap())
    }

    /** True when a day of the leave is before [joinDate]. */
    fun startsBefore(joinDate: LocalDate?): Boolean {
        if (joinDate == null) return false
        return start?.isBefore(joinDate) == true || durations.keys.any { it.isBefore(joinDate) }
    }

    /** Another person: the leave type of the last one no longer applies. */
    fun withSubject(subject: LeaveSubject): LeaveDraft =
        copy(subject = subject, leaveTypeId = null, leaveTypeLabel = null, leaveTypeTouched = true)

    /** Another kind of person: everything that depended on the person is cleared. */
    fun withWorkforce(workforce: LeaveWorkforce): LeaveDraft = copy(
        workforce = workforce,
        subject = null,
        leaveTypeId = null,
        leaveTypeLabel = null,
        leaveTypeTouched = false,
        start = null,
        end = null,
        custom = false,
        durations = emptyMap(),
    )

    fun withLeaveType(type: LeaveTypeOption): LeaveDraft =
        copy(leaveTypeId = type.id, leaveTypeLabel = type.leaveName, leaveTypeTouched = true)

    fun withoutExistingFile(document: LeaveDocument): LeaveDraft = copy(
        existingFiles = existingFiles - document,
        removedFileIds = removedFileIds + listOfNotNull(document.id?.takeIf { it.isNotEmpty() }),
    )

    /**
     * Whether an edit changed anything. Without a change the Flutter form reports success
     * without asking the server.
     */
    fun differsFrom(original: Leave, zone: ZoneId): Boolean {
        val stored = original.leaveDate.mapNotNull { day ->
            day.date?.let { it.dayAt(zone) to LeaveDuration.of(day.durationType) }
        }.toMap()
        return note != original.reason.orEmpty() ||
            leaveTypeId != original.companyLeaveTypeId ||
            leaveDays != original.totalDays ||
            start != original.firstDay(zone) ||
            end != original.lastDay(zone) ||
            newFiles.isNotEmpty() || existingFiles.size != original.attachments.size ||
            durations != stored
    }

    /**
     * The body of `POST leave/apply-leave`.
     *
     * @param type the chosen leave type; its paid type is sent as `leaveType`, which the server
     *   derives again from the type.
     * @param uploads the new files after they were uploaded.
     */
    fun request(type: LeaveTypeOption?, uploads: List<UploadedDocument>): LeaveRequestBody = LeaveRequestBody(
        id = leaveId.takeIf { mode == LeaveFormMode.EDIT },
        assigneeId = subject?.id.takeIf { onBehalf },
        leaveType = type?.leaveType ?: LeaveCategory.UNPAID.value,
        companyLeaveTypeId = leaveTypeId,
        leaveDate = durations.toSortedMap().map { (day, duration) -> LeaveDateBody(day.toString(), duration.value) },
        reason = note.trim(),
        attachments = uploads,
        removeAttachments = removedFileIds.takeIf { mode == LeaveFormMode.EDIT },
    )

    companion object {
        /** The note to the approver: 2 to 300 characters with at least one letter of any script. */
        val NOTE_RULE = TaskTextRule(minLength = 2, maxLength = 300, needsLetter = true)

        /** The note field takes at most this many characters. */
        const val NOTE_INPUT_LIMIT = 300

        /** The most files a leave takes. */
        const val MAX_FILES = 6

        /** The files of a leave: documents and photos, six of at most 30 MB. */
        val FILE_RULES = AttachmentRules(setOf("pdf", "jpeg", "jpg", "png", "webp"), maxSizeMb = 30, maxCount = MAX_FILES)

        fun add(
            onBehalf: Boolean,
            workforce: LeaveWorkforce,
            choosesWorkforce: Boolean,
            checksSchedules: Boolean,
            enforcesAdvanceNotice: Boolean,
        ) = LeaveDraft(
            mode = LeaveFormMode.ADD,
            onBehalf = onBehalf,
            workforce = workforce,
            choosesWorkforce = choosesWorkforce,
            checksSchedules = checksSchedules,
            enforcesAdvanceNotice = enforcesAdvanceNotice,
        )

        /**
         * The form filled in with [leave]. Its days are kept as stored, a range with a half day
         * opens on "Custom", and the files without an address are left out.
         *
         * @param subjectLabel how the person is shown; on behalf only.
         * @param typeLabel the name of the leave type until the types have loaded.
         */
        fun edit(
            leave: Leave,
            zone: ZoneId,
            onBehalf: Boolean,
            workforce: LeaveWorkforce,
            enforcesAdvanceNotice: Boolean,
            subjectLabel: String,
            typeLabel: String?,
        ): LeaveDraft {
            val durations = sortedMapOf<LocalDate, LeaveDuration>()
            leave.leaveDate.forEach { day ->
                val date = day.date ?: return@forEach
                durations[date.dayAt(zone)] = LeaveDuration.of(day.durationType)
            }
            val subjectId = leave.userId?.id?.takeIf { it.isNotEmpty() }
            return LeaveDraft(
                mode = LeaveFormMode.EDIT,
                onBehalf = onBehalf,
                workforce = workforce,
                enforcesAdvanceNotice = enforcesAdvanceNotice,
                leaveId = leave.id,
                subject = subjectId?.takeIf { onBehalf }?.let { LeaveSubject(it, subjectLabel) },
                start = leave.firstDay(zone),
                end = leave.lastDay(zone),
                custom = leave.leaveDate.any { LeaveDuration.of(it.durationType) != LeaveDuration.FULL_DAY },
                durations = durations,
                leaveTypeId = leave.companyLeaveTypeId?.takeIf { it.isNotEmpty() },
                leaveTypeLabel = typeLabel,
                note = leave.reason.orEmpty(),
                existingFiles = leave.attachments.filter { !it.fileUrl.isNullOrEmpty() },
            )
        }

        private fun fullDays(start: LocalDate, end: LocalDate, weekOffDays: Collection<Int>): Map<LocalDate, LeaveDuration> =
            workingDays(start, end, weekOffDays).associateWith { LeaveDuration.FULL_DAY }
    }
}

/**
 * What the form knows about the person the leave is for.
 *
 * @property balances null until they have been read.
 * @property types the leave types the person may apply for.
 * @property holidays the company's holidays, as [holidaysByDay] gives them.
 * @property schedules the person's schedules on the site supervisor's sites; null until read.
 */
data class LeaveFacts(
    val balances: LeaveBalances? = null,
    val types: List<LeaveTypeOption> = emptyList(),
    val typesLoading: Boolean = false,
    val weekOffDays: List<Int> = emptyList(),
    val joinDate: LocalDate? = null,
    val holidays: Map<LocalDate, String> = emptyMap(),
    val schedules: List<ClosedRange<LocalDate>>? = null,
)

/**
 * Everything the form shows about a [LeaveDraft] and decides from it, with [canSubmit] the rule
 * of the Flutter Apply button.
 *
 * @property hasNoPolicy the person is known but has no leave type to apply for.
 * @property showsNoPolicyNotice the warning that no leave policy is assigned; the Flutter form
 *   shows it for employees only.
 * @property hasNoBalance a new request for a person without any day left.
 * @property scheduleBlocks the employee's schedules do not cover the days, or are still loading.
 */
data class LeaveFormCheck(
    val selectedType: LeaveTypeOption?,
    val hasNoPolicy: Boolean,
    val showsNoPolicyNotice: Boolean,
    val hasNoBalance: Boolean,
    val requiresDocument: Boolean,
    val documentMissing: Boolean,
    val advanceNotice: AdvanceNoticeShortfall?,
    val scheduleConflict: LeaveScheduleConflict?,
    val scheduleBlocks: Boolean,
    val onlyWeekOffs: Boolean,
    val dateWindow: ClosedRange<LocalDate>,
    val canSubmit: Boolean,
) {
    companion object {
        fun of(draft: LeaveDraft, facts: LeaveFacts, today: LocalDate): LeaveFormCheck {
            val selected = facts.types.firstOrNull { it.id != null && it.id == draft.leaveTypeId }
            val hasNoPolicy = draft.hasPerson && facts.types.isEmpty()
            val balances = facts.balances
            val hasNoBalance = draft.mode == LeaveFormMode.ADD && !facts.typesLoading && draft.hasPerson &&
                balances != null && balances.hasNoDaysLeft()
            val requiresDocument = selected?.medicalDocumentRequired == true
            val documentMissing = requiresDocument && draft.fileCount == 0
            val advance = if (draft.enforcesAdvanceNotice) {
                AdvanceNoticeShortfall.of(selected, draft.leaveDays, draft.firstLeaveDay, today)
            } else {
                null
            }
            val checks = draft.checksSchedules && draft.mode == LeaveFormMode.ADD
            val rangeDays = if (checks && draft.start != null && draft.end != null) {
                workingDays(draft.start, draft.end, facts.weekOffDays)
            } else {
                emptyList()
            }
            val conflict = facts.schedules?.let { LeaveScheduleConflict.of(rangeDays, it) }
            val blocks = rangeDays.isNotEmpty() && (facts.schedules == null || conflict != null)
            val onlyWeekOffs = draft.leaveDays == 0.0 && draft.start != null && draft.end != null &&
                onlyWeekOffs(draft.start, draft.end, facts.weekOffDays)
            val valid = draft.leaveTypeId != null && draft.noteError == null && draft.hasRange && draft.hasPerson
            return LeaveFormCheck(
                selectedType = selected,
                hasNoPolicy = hasNoPolicy,
                showsNoPolicyNotice = !facts.typesLoading && facts.types.isEmpty() && balances != null && draft.hasPerson &&
                    !hasNoBalance && draft.workforce == LeaveWorkforce.EMPLOYEES,
                hasNoBalance = hasNoBalance,
                requiresDocument = requiresDocument,
                documentMissing = documentMissing,
                advanceNotice = advance,
                scheduleConflict = conflict,
                scheduleBlocks = blocks,
                onlyWeekOffs = onlyWeekOffs,
                dateWindow = LeaveDateWindow.of(draft.onBehalf, today, facts.joinDate),
                canSubmit = valid && !hasNoPolicy && draft.leaveDays > 0 && !documentMissing && advance == null &&
                    !blocks && !hasNoBalance,
            )
        }
    }
}

/**
 * The body of `POST leave/apply-leave`, which creates a leave or, with [id], changes one. Null
 * members are left out.
 *
 * @property assigneeId the person, when applying on their behalf.
 * @property removeAttachments the ids of the stored files to take off; sent on a change only.
 */
@Serializable
data class LeaveRequestBody(
    @SerialName("_id")
    val id: String? = null,
    val assigneeId: String? = null,
    val leaveType: Int,
    val companyLeaveTypeId: String? = null,
    val leaveDate: List<LeaveDateBody>,
    val reason: String,
    val attachments: List<UploadedDocument> = emptyList(),
    val removeAttachments: List<String>? = null,
)

/** One day of [LeaveRequestBody]: `yyyy-MM-dd` and the duration's number. */
@Serializable
data class LeaveDateBody(val date: String, val durationType: Int)

/**
 * The leave type of [types] that an edited [leave] was booked against: the same id, else the
 * same name, else the same code, else the only type of its kind. Matching by kind alone would
 * put one paid type in place of another, so it is used only when the kind has one type.
 */
fun matchEditedLeaveType(types: List<LeaveTypeOption>, leave: Leave): LeaveTypeOption? {
    leave.companyLeaveTypeId?.trim()?.takeIf { it.isNotEmpty() }?.let { id ->
        types.firstOrNull { it.id == id }?.let { return it }
    }
    leave.leaveName?.trim()?.takeIf { it.isNotEmpty() }?.let { name ->
        types.firstOrNull { it.leaveName?.trim() == name }?.let { return it }
    }
    leave.leaveCode?.trim()?.takeIf { it.isNotEmpty() }?.let { code ->
        types.firstOrNull { it.leaveCode?.trim() == code }?.let { return it }
    }
    return types.filter { it.leaveType == leave.leaveType }.singleOrNull()
}
