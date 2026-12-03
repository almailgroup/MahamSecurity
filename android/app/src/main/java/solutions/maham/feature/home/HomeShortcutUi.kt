package solutions.maham.feature.home

import androidx.annotation.DrawableRes
import androidx.annotation.StringRes
import solutions.maham.R
import solutions.maham.core.home.GuardShortcut
import solutions.maham.core.home.HomeShortcut
import solutions.maham.navigation.AssetsRoute
import solutions.maham.navigation.ChatRoute
import solutions.maham.navigation.DeliveryRoute
import solutions.maham.navigation.DeliveryTypesRoute
import solutions.maham.navigation.EmployeeListRoute
import solutions.maham.navigation.IncidentReportsRoute
import solutions.maham.navigation.LeaveListRoute
import solutions.maham.navigation.PenaltiesRoute
import solutions.maham.navigation.ScheduleListRoute
import solutions.maham.navigation.ShiftingListRoute
import solutions.maham.navigation.SiteListRoute
import solutions.maham.navigation.SiteSupervisorListRoute
import solutions.maham.navigation.TaskListRoute
import solutions.maham.navigation.TaskPenaltiesRoute
import solutions.maham.navigation.VisitorLogRoute

/** The screen a dashboard card opens. Until its feature exists, the shared "not available" screen. */
internal val HomeShortcut.route: Any
    get() = when (this) {
        HomeShortcut.SITE -> SiteListRoute
        HomeShortcut.SITE_SUPERVISORS -> SiteSupervisorListRoute
        HomeShortcut.EMPLOYEES -> EmployeeListRoute
        HomeShortcut.SHIFTING -> ShiftingListRoute
        HomeShortcut.SCHEDULING -> ScheduleListRoute
        HomeShortcut.TASKS -> TaskListRoute()
        HomeShortcut.TASK_PENALTIES -> TaskPenaltiesRoute
        HomeShortcut.PENALTIES -> PenaltiesRoute
        HomeShortcut.LEAVE -> LeaveListRoute()
        HomeShortcut.VISITORS -> VisitorLogRoute()
        HomeShortcut.DELIVERY -> DeliveryRoute
        HomeShortcut.DELIVERY_TYPES -> DeliveryTypesRoute
    }

@get:StringRes
internal val HomeShortcut.labelRes: Int
    get() = when (this) {
        HomeShortcut.SITE -> R.string.site
        HomeShortcut.SITE_SUPERVISORS -> R.string.site_supervisor_list
        HomeShortcut.EMPLOYEES -> R.string.employee
        HomeShortcut.SHIFTING -> R.string.shifting
        HomeShortcut.SCHEDULING -> R.string.scheduling_list_title
        HomeShortcut.TASKS -> R.string.task
        HomeShortcut.TASK_PENALTIES -> R.string.task_penalties
        HomeShortcut.PENALTIES -> R.string.penalties
        HomeShortcut.LEAVE -> R.string.leave
        HomeShortcut.VISITORS -> R.string.visitor_log
        HomeShortcut.DELIVERY -> R.string.delivery_title
        HomeShortcut.DELIVERY_TYPES -> R.string.delivery_types
    }

@get:DrawableRes
internal val HomeShortcut.iconRes: Int
    get() = when (this) {
        HomeShortcut.SITE -> R.drawable.ic_site
        HomeShortcut.SITE_SUPERVISORS, HomeShortcut.EMPLOYEES, HomeShortcut.SCHEDULING -> R.drawable.ic_multi_person
        HomeShortcut.SHIFTING -> R.drawable.ic_shift
        HomeShortcut.TASKS, HomeShortcut.TASK_PENALTIES -> R.drawable.ic_task
        HomeShortcut.PENALTIES -> R.drawable.ic_pay
        HomeShortcut.LEAVE -> R.drawable.ic_leave
        HomeShortcut.VISITORS -> R.drawable.ic_visitor_log
        HomeShortcut.DELIVERY, HomeShortcut.DELIVERY_TYPES -> R.drawable.ic_upload_document
    }

/** The screen a guard's button opens; null for the one that selects the Tasks tab instead. */
internal val GuardShortcut.route: Any?
    get() = when (this) {
        GuardShortcut.TASKS_AND_LOGS -> null
        GuardShortcut.INCIDENT_REPORT -> IncidentReportsRoute()
        GuardShortcut.VISITOR_LOG -> VisitorLogRoute()
        GuardShortcut.CHAT -> ChatRoute()
        GuardShortcut.ASSETS -> AssetsRoute
        GuardShortcut.DELIVERY -> DeliveryRoute
    }

@get:StringRes
internal val GuardShortcut.labelRes: Int
    get() = when (this) {
        GuardShortcut.TASKS_AND_LOGS -> R.string.tasks_andnlogs
        GuardShortcut.INCIDENT_REPORT -> R.string.incident_report
        GuardShortcut.VISITOR_LOG -> R.string.visitornlog
        GuardShortcut.CHAT -> R.string.chat
        GuardShortcut.ASSETS -> R.string.assets
        GuardShortcut.DELIVERY -> R.string.delivery_title
    }

@get:DrawableRes
internal val GuardShortcut.iconRes: Int
    get() = when (this) {
        GuardShortcut.TASKS_AND_LOGS, GuardShortcut.ASSETS -> R.drawable.ic_task
        GuardShortcut.INCIDENT_REPORT -> R.drawable.ic_note
        GuardShortcut.VISITOR_LOG -> R.drawable.ic_profile
        GuardShortcut.CHAT -> R.drawable.ic_chat
        GuardShortcut.DELIVERY -> R.drawable.ic_upload_document
    }

private val LINE_BREAKS = Regex("[\\r\\n]|\\\\n")
private val RUNS_OF_SPACE = Regex("\\s+")

/** Two of the labels carry a line break that suits the Flutter layout only. */
internal fun String.onOneLine(): String = replace(LINE_BREAKS, " ").replace(RUNS_OF_SPACE, " ").trim()
