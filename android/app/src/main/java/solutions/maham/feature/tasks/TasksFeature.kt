package solutions.maham.feature.tasks

import androidx.compose.runtime.Composable
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import dagger.multibindings.IntoSet
import javax.inject.Inject
import kotlinx.serialization.Serializable
import solutions.maham.core.navigation.MainDestination
import solutions.maham.core.task.TaskFormMode
import solutions.maham.core.task.TaskWorkforce
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.AssignedTaskListRoute
import solutions.maham.navigation.AttendanceScanRoute
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.NavResultEffect
import solutions.maham.navigation.TaskDetailsRoute
import solutions.maham.navigation.TaskListRoute
import solutions.maham.navigation.TaskPenaltiesRoute

/** `/employee-task-details`: one task day of the user, which the user's task lists open. */
@Serializable
data class AssignedTaskDayRoute(val dayId: String)

/**
 * The "Update Task" form of one of the user's task days.
 *
 * @property completes opened from the day's "Complete": "Complete" is chosen and the camera opens.
 */
@Serializable
data class TaskDayUpdateRoute(val dayId: String, val completes: Boolean = false)

/**
 * `task-list/add-task`: the task form.
 *
 * @property mode the name of a [TaskFormMode].
 * @property workforce the `userType` the new task is for, from the tab the list was on.
 * @property taskId the task being changed, kept by the task records.
 * @property dayId for a further task, the day whose person it is for, kept by the task records.
 */
@Serializable
data class TaskFormRoute(
    val mode: String,
    val workforce: Int = TaskWorkforce.EMPLOYEES.userType,
    val taskId: String? = null,
    val dayId: String? = null,
)

/** The result the task form hands back to the list when it saved a task. */
internal const val TASK_SAVED = "solutions.maham.tasks.saved"

/**
 * The result the update form hands back to the day it was opened from: true when the day was
 * read again and shows the change, false when the user goes back to the list instead.
 */
internal const val TASK_DAY_UPDATED = "solutions.maham.tasks.dayUpdated"

/**
 * Tasks and logs: the Tasks tab of a guard and a site supervisor with the day screens and the
 * update form; the task list of the company, its roles and a site supervisor with a task's
 * days and the task form; and the task penalties. Task notifications lead to these routes
 * through `NotificationRoutes`.
 */
class TasksFeature @Inject constructor(private val messenger: AppMessenger) : AppFeature {

    override fun register(app: FeatureRegistry) = register(app, HiltTaskViewModels)

    internal fun register(app: FeatureRegistry, viewModels: TaskViewModels) {
        app.tab(MainDestination.TASKS) { navigator ->
            AssignedTasksScreen(
                viewModel = viewModels.assigned(remembersFilters = false),
                onBack = null,
                onOpenDay = { navigator.open(AssignedTaskDayRoute(it)) },
                onCheckIn = { navigator.open(AttendanceScanRoute(checkOut = false)) },
            )
        }
        app.signedInScreens {
            screen<AssignedTaskListRoute> {
                AssignedTasksScreen(
                    viewModel = viewModels.assigned(remembersFilters = false),
                    onBack = { navigator.back() },
                    onOpenDay = { navigator.open(AssignedTaskDayRoute(it)) },
                    onCheckIn = { navigator.open(AttendanceScanRoute(checkOut = false)) },
                )
            }
            screen<AssignedTaskDayRoute> { route ->
                val viewModel = viewModels.assignedDay(route)
                // The update could not be read back: back to the list, which loads again.
                NavResultEffect<Boolean>(TASK_DAY_UPDATED) { refreshed -> if (!refreshed) navigator.back() }
                AssignedTaskDayScreen(
                    viewModel = viewModel,
                    messenger = messenger,
                    onBack = { navigator.back() },
                    onOpenUpdate = { dayId, completes -> navigator.open(TaskDayUpdateRoute(dayId, completes)) },
                )
            }
            screen<TaskDayUpdateRoute> { route ->
                TaskDayUpdateScreen(
                    viewModel = viewModels.dayUpdate(route),
                    messenger = messenger,
                    onBack = { navigator.back() },
                    onDone = { refreshed -> navigator.backWithResult(TASK_DAY_UPDATED, refreshed) },
                )
            }
            screen<TaskListRoute> { route ->
                val viewModel = viewModels.list(route)
                val assigned = viewModels.assigned(remembersFilters = true)
                NavResultEffect<Boolean>(TASK_SAVED) { saved ->
                    if (saved) {
                        viewModel.refresh()
                        assigned.refresh()
                    }
                }
                TaskListScreen(
                    viewModel = viewModel,
                    assigned = assigned,
                    messenger = messenger,
                    links = TaskListLinks(
                        onOpenForm = { event ->
                            navigator.open(TaskFormRoute(mode = event.mode.name, workforce = event.workforce.userType, taskId = event.taskId))
                        },
                        onOpenDays = { navigator.open(TaskDetailsRoute(it)) },
                        onOpenAssignedDay = { navigator.open(AssignedTaskDayRoute(it)) },
                    ),
                    onBack = { navigator.back() },
                )
            }
            screen<TaskDetailsRoute> { route ->
                val viewModel = viewModels.days(route)
                NavResultEffect<Boolean>(TASK_SAVED) { saved -> if (saved) viewModel.refresh() }
                TaskDaysScreen(
                    viewModel = viewModel,
                    messenger = messenger,
                    onBack = { navigator.back() },
                    onAddTask = { dayId -> navigator.open(TaskFormRoute(mode = TaskFormMode.EXTRA.name, dayId = dayId)) },
                )
            }
            screen<TaskFormRoute> { route ->
                TaskFormScreen(
                    viewModel = viewModels.form(route),
                    messenger = messenger,
                    onBack = { navigator.back() },
                    onSaved = { navigator.backWithResult(TASK_SAVED, true) },
                )
            }
            screen<TaskPenaltiesRoute> {
                TaskPenaltiesScreen(
                    viewModel = viewModels.penalties(),
                    onBack = { navigator.back() },
                    onOpenTask = { navigator.open(TaskDetailsRoute(it)) },
                )
            }
        }
    }
}

/** Where the screens get their ViewModels: Hilt in the app, built by hand in JVM tests. */
internal interface TaskViewModels {
    /** @param remembersFilters true for the "Site" tab of a site supervisor's task list. */
    @Composable fun assigned(remembersFilters: Boolean): AssignedTasksViewModel

    @Composable fun assignedDay(route: AssignedTaskDayRoute): AssignedTaskDayViewModel

    @Composable fun dayUpdate(route: TaskDayUpdateRoute): TaskDayUpdateViewModel

    @Composable fun list(route: TaskListRoute): TaskListViewModel

    @Composable fun days(route: TaskDetailsRoute): TaskDaysViewModel

    @Composable fun form(route: TaskFormRoute): TaskFormViewModel

    @Composable fun penalties(): TaskPenaltiesViewModel
}

private object HiltTaskViewModels : TaskViewModels {
    @Composable
    override fun assigned(remembersFilters: Boolean): AssignedTasksViewModel =
        hiltViewModel<AssignedTasksViewModel, AssignedTasksViewModel.Factory> { it.create(remembersFilters) }

    @Composable
    override fun assignedDay(route: AssignedTaskDayRoute): AssignedTaskDayViewModel =
        hiltViewModel<AssignedTaskDayViewModel, AssignedTaskDayViewModel.Factory> { it.create(route.dayId) }

    @Composable
    override fun dayUpdate(route: TaskDayUpdateRoute): TaskDayUpdateViewModel =
        hiltViewModel<TaskDayUpdateViewModel, TaskDayUpdateViewModel.Factory> { it.create(route.dayId, route.completes) }

    @Composable
    override fun list(route: TaskListRoute): TaskListViewModel =
        hiltViewModel<TaskListViewModel, TaskListViewModel.Factory> { it.create(route) }

    @Composable
    override fun days(route: TaskDetailsRoute): TaskDaysViewModel =
        hiltViewModel<TaskDaysViewModel, TaskDaysViewModel.Factory> { it.create(route) }

    @Composable
    override fun form(route: TaskFormRoute): TaskFormViewModel =
        hiltViewModel<TaskFormViewModel, TaskFormViewModel.Factory> { it.create(route) }

    @Composable override fun penalties(): TaskPenaltiesViewModel = hiltViewModel()
}

@Module
@InstallIn(SingletonComponent::class)
abstract class TasksModule {

    @Binds
    @IntoSet
    abstract fun feature(feature: TasksFeature): AppFeature
}
