package solutions.maham.core.payroll

import kotlin.coroutines.cancellation.CancellationException
import solutions.maham.core.attendance.AttendanceApprovalFilter
import solutions.maham.core.attendance.AttendanceApprovalQuery
import solutions.maham.core.attendance.AttendanceApprovalRights
import solutions.maham.core.attendance.AttendanceApprovalRules
import solutions.maham.core.attendance.ManualEntryFilter
import solutions.maham.core.attendance.ManualEntryQuery
import solutions.maham.core.attendance.ManualEntryRights
import solutions.maham.core.attendance.ManualEntryRules
import solutions.maham.core.attendance.ManualEntryStatus
import solutions.maham.core.model.AttendanceApproval
import solutions.maham.core.model.ManualEntryRequest
import solutions.maham.core.model.Penalty
import solutions.maham.core.penalty.PenaltyFilter
import solutions.maham.core.penalty.PenaltyListQuery
import solutions.maham.core.penalty.PenaltyRights
import solutions.maham.core.penalty.PenaltySource
import solutions.maham.core.penalty.PenaltyStatus
import solutions.maham.core.repository.Workforce
import solutions.maham.core.selfie.ApprovalStep
import solutions.maham.core.selfie.SelfieListType
import solutions.maham.core.selfie.SelfieReminderFilter
import solutions.maham.core.selfie.SelfieReminderQuery
import solutions.maham.core.session.Access
import solutions.maham.core.task.TaskPenaltyDecision
import solutions.maham.core.task.TaskPenaltyFilter
import solutions.maham.core.task.TaskPenaltyQuery
import solutions.maham.core.task.TaskWorkforce

/** The tabs of a payroll month's penalty list, in the Flutter screen's order. */
enum class PayrollPenaltyTab {
    PENALTIES,

    /** Penalties for missed selfies, which only employees are asked for. */
    SELFIE,
    TASKS,
    APPROVALS,
    MANUAL_ENTRIES,
}

/**
 * What waits for the company in one workforce's tabs: pending penalties, open selfie requests,
 * and requests at the company's step. Decided rows stay listed so they can be revoked, but they
 * are not counted.
 */
data class PayrollPenaltyCounts(
    val penalties: Int = 0,
    val selfie: Int = 0,
    val approvals: Int = 0,
    val manualEntries: Int = 0,
) {
    /** The workforce tab's badge. */
    val total: Int
        get() = penalties + selfie + approvals + manualEntries

    /** Null for the task penalties, whose tab has no count. */
    fun count(tab: PayrollPenaltyTab): Int? = when (tab) {
        PayrollPenaltyTab.PENALTIES -> penalties
        PayrollPenaltyTab.SELFIE -> selfie
        PayrollPenaltyTab.TASKS -> null
        PayrollPenaltyTab.APPROVALS -> approvals
        PayrollPenaltyTab.MANUAL_ENTRIES -> manualEntries
    }
}

/**
 * Which tabs the account may open, each by its own list's permission: the penalty tabs need
 * `penalty_list`, the approvals `attendance_approval_list`, the manual entries
 * `manual_entry_list`.
 */
data class PayrollPenaltyAccess(
    val penalties: PenaltyRights,
    val approvals: AttendanceApprovalRights,
    val manualEntries: ManualEntryRights,
) {
    fun canView(tab: PayrollPenaltyTab): Boolean = when (tab) {
        PayrollPenaltyTab.PENALTIES, PayrollPenaltyTab.SELFIE, PayrollPenaltyTab.TASKS -> penalties.canView
        PayrollPenaltyTab.APPROVALS -> approvals.canView
        PayrollPenaltyTab.MANUAL_ENTRIES -> manualEntries.canView
    }

    /** Revoking an applied task penalty takes the same right as reviewing a penalty. */
    val canRevokeTaskPenalties: Boolean
        get() = penalties.canReview

    companion object {
        fun of(access: Access): PayrollPenaltyAccess = PayrollPenaltyAccess(
            penalties = PenaltyRights.of(access),
            approvals = AttendanceApprovalRights.of(access),
            manualEntries = ManualEntryRights.of(access),
        )
    }
}

/**
 * The rules of a payroll month's penalty list (Flutter `PayrollPenaltyListScreen` and
 * `PenaltyTabCountLoader`): each tab is one of the company's lists, locked to the month, to
 * what can still change the month's salaries, and to the chosen workforce.
 */
object PayrollPenaltyRules {
    /** Pending penalties to decide and approved ones that can still be revoked. */
    val PENALTY_STATUSES: List<PenaltyStatus> = listOf(PenaltyStatus.PENDING, PenaltyStatus.APPROVED)

    /** A missed selfie's penalty is approved when it is raised; it can only be revoked. */
    val SELFIE_STATUSES: List<PenaltyStatus> = listOf(PenaltyStatus.APPROVED)

    val APPROVAL_STATUSES: List<ApprovalStep> = listOf(ApprovalStep.PENDING, ApprovalStep.REJECTED)

    val MANUAL_STATUSES: List<ManualEntryStatus> = listOf(ManualEntryStatus.PENDING, ManualEntryStatus.APPLIED)

    /**
     * The approval and manual entry tabs load this many rows in one page and keep the ones that
     * matter here, as the Flutter screen does: the server cannot filter on whether a decision
     * still settles its day.
     */
    const val REVIEW_LIMIT = 500

    /** The selfie tab is offered for employees only. */
    fun tabs(workforce: TaskWorkforce): List<PayrollPenaltyTab> =
        PayrollPenaltyTab.entries.filter { it != PayrollPenaltyTab.SELFIE || workforce == TaskWorkforce.EMPLOYEES }

    /** The tab to show after the workforce changed: the same one, or the penalties when the new workforce has no selfie tab. */
    fun tab(tab: PayrollPenaltyTab, workforce: TaskWorkforce): PayrollPenaltyTab =
        if (tab in tabs(workforce)) tab else PayrollPenaltyTab.PENALTIES

    /** A penalty stays in a tab while its status is one the tab lists; a missing status is pending. */
    fun keeps(penalty: Penalty, statuses: List<PenaltyStatus>): Boolean = PenaltyStatus.of(penalty.status) in statuses

    /** A request still at the company's step, or a rejection that settles its day and can be revoked. */
    fun isReviewRow(approval: AttendanceApproval): Boolean {
        val companyStatus = approval.companyStatus ?: ApprovalStep.PENDING.value
        return companyStatus == ApprovalStep.PENDING.value || AttendanceApprovalRules.mayRevokeDayFinal(approval)
    }

    /** A pending request, or an applied one that settles its day and can be revoked. */
    fun isReviewRow(request: ManualEntryRequest): Boolean = ManualEntryRules.isPending(request) || ManualEntryRules.mayRevokeDayFinal(request)

    /** The approval and manual entry lists name the workforce by their own type. */
    fun workforce(workforce: TaskWorkforce): Workforce = Workforce.entries.first { it.accountType == workforce.accountType }

    fun penaltiesQuery(period: PayrollMonth, workforce: TaskWorkforce, search: String?): PenaltyListQuery = PenaltyListQuery(
        workforce = workforce,
        search = search,
        filter = PenaltyFilter(fromDate = period.firstDay, toDate = period.lastDay),
        statuses = PENALTY_STATUSES,
    )

    fun selfieQuery(period: PayrollMonth, workforce: TaskWorkforce, search: String?): PenaltyListQuery = PenaltyListQuery(
        workforce = workforce,
        search = search,
        filter = PenaltyFilter(status = PenaltyStatus.APPROVED, fromDate = period.firstDay, toDate = period.lastDay),
        source = PenaltySource.SELFIE,
    )

    /** The applied task penalties; unlike the Flutter tab, the chosen workforce is sent too. */
    fun tasksQuery(period: PayrollMonth, workforce: TaskWorkforce, search: String?): TaskPenaltyQuery = TaskPenaltyQuery(
        workforce = workforce,
        search = search,
        filter = TaskPenaltyFilter(decision = TaskPenaltyDecision.APPLIED, fromDate = period.firstDay, toDate = period.lastDay),
    )

    fun approvalsQuery(period: PayrollMonth, workforce: TaskWorkforce, search: String?): AttendanceApprovalQuery = AttendanceApprovalQuery(
        workforce = workforce(workforce),
        search = search,
        filter = AttendanceApprovalFilter(fromDate = period.firstDay, toDate = period.lastDay),
        statuses = APPROVAL_STATUSES,
    )

    fun manualEntriesQuery(period: PayrollMonth, workforce: TaskWorkforce, search: String?): ManualEntryQuery = ManualEntryQuery(
        workforce = workforce(workforce),
        search = search,
        filter = ManualEntryFilter(fromDate = period.firstDay, toDate = period.lastDay),
        statuses = MANUAL_STATUSES,
        hasPenalty = true,
    )

    // The counts: what waits for a decision in the month.

    fun pendingPenaltiesQuery(period: PayrollMonth, workforce: TaskWorkforce): PenaltyListQuery = PenaltyListQuery(
        workforce = workforce,
        filter = PenaltyFilter(fromDate = period.firstDay, toDate = period.lastDay),
        statuses = listOf(PenaltyStatus.PENDING),
        source = PenaltySource.STANDARD,
    )

    fun missedSelfiesQuery(period: PayrollMonth, workforce: TaskWorkforce): SelfieReminderQuery = SelfieReminderQuery(
        listType = SelfieListType.MISSED,
        filter = SelfieReminderFilter(fromDate = period.firstDay, toDate = period.lastDay),
        workforce = workforce(workforce),
    )

    fun pendingApprovalsQuery(period: PayrollMonth, workforce: TaskWorkforce): AttendanceApprovalQuery = AttendanceApprovalQuery(
        workforce = workforce(workforce),
        filter = AttendanceApprovalFilter(companyStatus = ApprovalStep.PENDING, fromDate = period.firstDay, toDate = period.lastDay),
    )

    fun pendingManualEntriesQuery(period: PayrollMonth, workforce: TaskWorkforce): ManualEntryQuery = ManualEntryQuery(
        workforce = workforce(workforce),
        filter = ManualEntryFilter(status = ManualEntryStatus.PENDING, fromDate = period.firstDay, toDate = period.lastDay),
        hasPenalty = true,
    )

    /**
     * A count the account may read, or 0: no request is made for a list it cannot open, and a
     * failed count reads as 0, as in the Flutter loader.
     */
    suspend fun count(allowed: Boolean, read: suspend () -> Int?): Int {
        if (!allowed) return 0
        return try {
            read() ?: 0
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (_: Exception) {
            0
        }
    }
}
