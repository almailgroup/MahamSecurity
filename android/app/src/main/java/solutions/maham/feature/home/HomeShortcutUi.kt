package solutions.maham.feature.home

import androidx.annotation.DrawableRes
import androidx.annotation.StringRes
import solutions.maham.R
import solutions.maham.core.home.GuardShortcut
import solutions.maham.core.home.HomeShortcut
import solutions.maham.core.task.TaskWorkforce
import solutions.maham.feature.payroll.ManagePayslipsRoute
import solutions.maham.feature.profile.ProfileRoute
import solutions.maham.navigation.AssetsRoute
import solutions.maham.navigation.ChatRoute
import solutions.maham.navigation.DeliveryRoute
import solutions.maham.navigation.DeliveryTypesRoute
import solutions.maham.navigation.EmployeeListRoute
import solutions.maham.navigation.IncidentReportsRoute
import solutions.maham.navigation.LeaveListRoute
import solutions.maham.navigation.ManageNewsRoute
import solutions.maham.navigation.MyNewsRoute
import solutions.maham.navigation.PayslipsRoute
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
        HomeShortcut.PAYROLL -> ManagePayslipsRoute(TaskWorkforce.EMPLOYEES.userType)
        HomeShortcut.NEWS -> ManageNewsRoute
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
        HomeShortcut.PAYROLL -> R.string.payroll
        HomeShortcut.NEWS -> R.string.news_title
    }

@get:DrawableRes
internal val HomeShortcut.iconRes: Int
    get() = when (this) {
        HomeShortcut.SITE -> R.drawable.ic_site
        HomeShortcut.SITE_SUPERVISORS, HomeShortcut.EMPLOYEES, HomeShortcut.SCHEDULING -> R.drawable.ic_multi_person
        HomeShortcut.SHIFTING -> R.drawable.ic_shift
        HomeShortcut.TASKS, HomeShortcut.TASK_PENALTIES -> R.drawable.ic_task
        HomeShortcut.PENALTIES, HomeShortcut.PAYROLL -> R.drawable.ic_pay
        HomeShortcut.LEAVE -> R.drawable.ic_leave
        HomeShortcut.VISITORS -> R.drawable.ic_visitor_log
        HomeShortcut.DELIVERY, HomeShortcut.DELIVERY_TYPES -> R.drawable.ic_upload_document
        HomeShortcut.NEWS -> R.drawable.ic_bell
    }

/** The screen a guard's button opens. */
internal val GuardShortcut.route: Any
    get() = when (this) {
        GuardShortcut.LEAVE -> LeaveListRoute()
        GuardShortcut.PAYSLIPS -> PayslipsRoute
        GuardShortcut.NEWS -> MyNewsRoute
        GuardShortcut.VISITOR_LOG -> VisitorLogRoute()
        GuardShortcut.DELIVERY -> DeliveryRoute
        GuardShortcut.INCIDENT_REPORT -> IncidentReportsRoute()
        GuardShortcut.CHAT -> ChatRoute()
        GuardShortcut.ASSETS -> AssetsRoute
        GuardShortcut.MORE -> ProfileRoute
    }

@get:StringRes
internal val GuardShortcut.labelRes: Int
    get() = when (this) {
        GuardShortcut.LEAVE -> R.string.leave
        GuardShortcut.PAYSLIPS -> R.string.payslips
        GuardShortcut.NEWS -> R.string.news_title
        GuardShortcut.VISITOR_LOG -> R.string.visitornlog
        GuardShortcut.DELIVERY -> R.string.delivery_title
        GuardShortcut.INCIDENT_REPORT -> R.string.incident_report
        GuardShortcut.CHAT -> R.string.chat
        GuardShortcut.ASSETS -> R.string.assets
        GuardShortcut.MORE -> R.string.home_more
    }

@get:DrawableRes
internal val GuardShortcut.iconRes: Int
    get() = when (this) {
        GuardShortcut.LEAVE -> R.drawable.ic_leave
        GuardShortcut.PAYSLIPS -> R.drawable.ic_pay
        GuardShortcut.NEWS -> R.drawable.ic_document
        GuardShortcut.VISITOR_LOG -> R.drawable.ic_profile
        GuardShortcut.DELIVERY -> R.drawable.ic_upload_document
        GuardShortcut.INCIDENT_REPORT -> R.drawable.ic_note
        GuardShortcut.CHAT -> R.drawable.ic_chat
        GuardShortcut.ASSETS -> R.drawable.ic_task
        GuardShortcut.MORE -> R.drawable.ic_more
    }

private val LINE_BREAKS = Regex("[\\r\\n]|\\\\n")
private val RUNS_OF_SPACE = Regex("\\s+")

/** Two of the labels carry a line break that suits the Flutter layout only. */
internal fun String.onOneLine(): String = replace(LINE_BREAKS, " ").replace(RUNS_OF_SPACE, " ").trim()
