package solutions.maham.core.model

/** `isActive` of a record that is switched on, and of one that is off, as the catalogs store it. */
const val ACTIVE_STATUS = 1
const val INACTIVE_STATUS = 2

/** The "All, Active, Inactive" filter of a catalog list; [isActive] is what the list is asked for. */
enum class ActiveStatusFilter(val isActive: Int?) {
    ALL(null),
    ACTIVE(ACTIVE_STATUS),
    INACTIVE(INACTIVE_STATUS),
}
