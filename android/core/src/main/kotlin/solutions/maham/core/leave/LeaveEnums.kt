package solutions.maham.core.leave

import solutions.maham.core.model.AccountType

/** The overall state of a leave (`status`). */
enum class LeaveStatus(val value: Int) {
    PENDING(1),
    APPROVED(2),
    REJECTED(3),
    CANCELLED(4);

    companion object {
        fun of(value: Int?): LeaveStatus? = entries.firstOrNull { it.value == value }
    }
}

/**
 * The state of one approval step, the site's (`siteStatus`) or the company's (`companyStatus`).
 * The Flutter model reads these with the overall enum and so names an escalated step
 * "Cancelled"; here [ESCALATED] is its own value.
 */
enum class LeaveStepStatus(val value: Int) {
    PENDING(1),
    APPROVED(2),
    REJECTED(3),
    ESCALATED(4);

    companion object {
        fun of(value: Int?): LeaveStepStatus? = entries.firstOrNull { it.value == value }
    }
}

/** How much of a day a leave takes (`durationType`). */
enum class LeaveDuration(val value: Int, val days: Double) {
    FIRST_HALF(1, 0.5),
    SECOND_HALF(2, 0.5),
    FULL_DAY(3, 1.0);

    companion object {
        /** As the Flutter form reads it: a value it does not know is a full day. */
        fun of(value: Int?): LeaveDuration = entries.firstOrNull { it.value == value } ?: FULL_DAY
    }
}

/**
 * The kind of leave (`leaveType` of a leave, and the "leave type" of the list filter). The
 * server derives it from the leave type of the policy.
 */
enum class LeaveCategory(val value: Int) {
    PAID(1),
    UNPAID(2),
    COMP_OFF(3),
    FLOATER(4);

    companion object {
        fun of(value: Int?): LeaveCategory? = entries.firstOrNull { it.value == value }
    }
}

/** An answer on a leave: the `status` of `POST leave/update-leave-status`. */
enum class LeaveDecision(val value: Int) {
    APPROVE(2),
    REJECT(3),
}

/** Whose leave a company screen lists: the `assigneeUserType` the list is narrowed by. */
enum class LeaveWorkforce(val accountType: AccountType) {
    EMPLOYEES(AccountType.GUARD),
    SITE_SUPERVISORS(AccountType.SITE_SUPERVISOR);

    val userType: Int
        get() = accountType.value

    companion object {
        fun of(userType: Int?): LeaveWorkforce? = entries.firstOrNull { it.userType == userType }
    }
}
