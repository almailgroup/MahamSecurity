package solutions.maham.core.task

import solutions.maham.core.model.AccountType

/** How often a task repeats (`type`). */
enum class TaskType(val value: Int) {
    DAILY(1),
    WEEKLY(2),
    ONE_TIME(3);

    /** Daily and weekly tasks run over a range of days and need an end date. */
    val hasEndDate: Boolean
        get() = this == DAILY || this == WEEKLY

    companion object {
        fun of(value: Int?): TaskType? = entries.firstOrNull { it.value == value }
    }
}

/** The status of a task day and of each of its attempts. */
enum class TaskStatus(val value: Int) {
    PENDING(1),
    IN_PROGRESS(2),
    COMPLETED(3),
    CANCELED(4),
    RESCHEDULED(5);

    /** Pending, in progress and rescheduled days can still be worked on. */
    val isOpen: Boolean
        get() = this == PENDING || this == IN_PROGRESS || this == RESCHEDULED

    companion object {
        /** As the Flutter app reads it: a number it does not know is pending, no number is none. */
        fun of(value: Int?): TaskStatus? = if (value == null) null else entries.firstOrNull { it.value == value } ?: PENDING

        /** Only a number this version knows; for a step of the history, which names an unknown one as it is. */
        fun exactly(value: Int?): TaskStatus? = entries.firstOrNull { it.value == value }
    }
}

/** How urgent a task is (`priority`). The server takes medium when none is sent. */
enum class TaskPriority(val value: Int) {
    LOW(1),
    MEDIUM(2),
    HIGH(3),
    URGENT(4);

    companion object {
        fun of(value: Int?): TaskPriority? = entries.firstOrNull { it.value == value }
    }
}

/** The creator's approval of a completed day (`isApproved`). The server knows only the first two. */
enum class TaskApproval(val value: Int) {
    PENDING(0),
    APPROVED(1),
    REJECTED(2);

    companion object {
        fun of(value: Int?): TaskApproval? = entries.firstOrNull { it.value == value }
    }
}

/** Why a day was stored without expecting work (`skipReason`). */
enum class TaskSkipReason(val value: Int) {
    LEAVE(1),
    HOLIDAY(2),
    WEEK_OFF(3);

    companion object {
        fun of(value: Int?): TaskSkipReason? = entries.firstOrNull { it.value == value }
    }
}

/** The decision on an incomplete day (`incompletePenaltyDecision`). */
enum class TaskPenaltyDecision(val value: Int) {
    APPLIED(1),
    WAIVED(2),
    REVOKED(3);

    companion object {
        fun of(value: Int?): TaskPenaltyDecision? = entries.firstOrNull { it.value == value }
    }
}

/** Whether a task is switched on (`status` of a task). */
enum class TaskActiveStatus(val value: Int) {
    ACTIVE(1),
    INACTIVE(2);

    companion object {
        fun of(value: Int?): TaskActiveStatus? = entries.firstOrNull { it.value == value }
    }
}

/** Who a task is for: the `userType` the server stores on it and the lists are narrowed by. */
enum class TaskWorkforce(val accountType: AccountType) {
    EMPLOYEES(AccountType.GUARD),
    SITE_SUPERVISORS(AccountType.SITE_SUPERVISOR);

    val userType: Int
        get() = accountType.value

    companion object {
        fun of(userType: Int?): TaskWorkforce? = entries.firstOrNull { it.userType == userType }
    }
}

/**
 * What a task day update changes (`type` of `PUT task/guard/update-task`): the status, the note
 * and files, or both.
 */
enum class TaskUpdateType(val value: Int) {
    STATUS(1),
    NOTES_AND_DOCUMENTS(2),
    BOTH(3),
}
