package solutions.maham.feature.tasks

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.runtime.snapshotFlow
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.LocalDate
import java.time.ZoneId
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.ActiveSchedule
import solutions.maham.core.model.Permission
import solutions.maham.core.model.Task
import solutions.maham.core.model.TaskDocument
import solutions.maham.core.repository.LookupRepository
import solutions.maham.core.repository.TaskRepository
import solutions.maham.core.repository.UploadRepository
import solutions.maham.core.repository.uploadTaskFiles
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.user
import solutions.maham.core.task.AttachmentRules
import solutions.maham.core.task.LocalFile
import solutions.maham.core.task.TASK_LATEST_DAY
import solutions.maham.core.task.TaskAssignee
import solutions.maham.core.task.TaskChoice
import solutions.maham.core.task.TaskDraft
import solutions.maham.core.task.TaskFormMode
import solutions.maham.core.task.TaskPriority
import solutions.maham.core.task.TaskRecords
import solutions.maham.core.task.TaskType
import solutions.maham.core.task.TaskWorkforce
import solutions.maham.core.task.workforce
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.message.reportPick
import solutions.maham.designsystem.text.uiText

/** Which pick list of the form is open. */
enum class TaskFormPicker { TYPE, ASSIGNEE, SCHEDULE, PRIORITY }

/** Which day of the form is being picked. */
enum class TaskFormDate { START, END }

/**
 * @property canOpen false for a company role without the permission to add or change tasks.
 * @property missing the task or day the form was opened for is no longer known, for example
 *   after the app was restored; the form then cannot be filled in.
 * @property assignees the people the assignee field offers, with their labels.
 * @property showsAssigneeType the field is shown, read-only, to the company side; a site
 *   supervisor always assigns to an employee.
 * @property today the company's today, the first day a task can start on.
 * @property showsAllErrors a tap on the unfinished form asked for every message, so the texts
 *   show theirs before they were typed in.
 * @property missingChoices the pickers still empty, once a tap on the unfinished form asked for them.
 */
data class TaskFormUiState(
    val draft: TaskDraft,
    val canOpen: Boolean = true,
    val missing: Boolean = false,
    val assignees: List<TaskAssignee> = emptyList(),
    val assigneesLoading: Boolean = false,
    val schedules: List<ActiveSchedule> = emptyList(),
    val schedulesLoading: Boolean = false,
    val showsAssigneeType: Boolean = true,
    val picker: TaskFormPicker? = null,
    val pickingDate: TaskFormDate? = null,
    val choosingFileSource: Boolean = false,
    val today: LocalDate = LocalDate.MIN,
    val zone: ZoneId = ZoneId.systemDefault(),
    val showsAllErrors: Boolean = false,
    val missingChoices: Set<TaskChoice> = emptySet(),
    val isSaving: Boolean = false,
) {
    /** Nothing is being read or sent, so a tap on the unfinished form can say what is missing. */
    val canAskForMissing: Boolean
        get() = !isSaving && !assigneesLoading && !schedulesLoading

    val mode: TaskFormMode
        get() = draft.mode

    val canSave: Boolean
        get() = draft.isValid && !isSaving

    val canAddFiles: Boolean
        get() = draft.fileCount < TaskDraft.MAX_FILES
}

sealed interface TaskFormEvent {
    /** The task was saved; the list behind the form loads again. */
    data object Saved : TaskFormEvent

    /** The start of the task being changed is already past and cannot be moved. */
    data object StartCannotMove : TaskFormEvent
}

/**
 * The form that creates a task, changes one, or creates a further task for the person of a
 * task's day. Its button is enabled once every required field is filled in and fine, as in the
 * Flutter form.
 */
@HiltViewModel(assistedFactory = TaskFormViewModel.Factory::class)
class TaskFormViewModel @AssistedInject constructor(
    @Assisted private val route: TaskFormRoute,
    private val repository: TaskRepository,
    private val lookups: LookupRepository,
    private val uploads: UploadRepository,
    private val records: TaskRecords,
    private val sessionManager: SessionManager,
    private val time: TimeSource,
    private val mediaUrls: MediaUrls,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(route: TaskFormRoute): TaskFormViewModel
    }

    private val zone: ZoneId = CompanyTime.zoneOf(sessionManager.state.value.user)
    private val mode = TaskFormMode.entries.firstOrNull { it.name == route.mode } ?: TaskFormMode.ADD
    private val accountType = sessionManager.state.value.user?.accountType

    private val editedTask: Task? = route.taskId?.let(records::task).takeIf { mode == TaskFormMode.EDIT }

    private val initial: TaskDraft? = when (mode) {
        TaskFormMode.ADD -> TaskDraft.add(
            // A site supervisor assigns to employees only.
            workforce = if (accountType == AccountType.SITE_SUPERVISOR) TaskWorkforce.EMPLOYEES else TaskWorkforce.of(route.workforce) ?: TaskWorkforce.EMPLOYEES,
            today = time.now().dayAt(zone),
        )
        TaskFormMode.EDIT -> editedTask?.let { TaskDraft.edit(it, zone) }
        TaskFormMode.EXTRA -> route.dayId?.let(records::day)?.let { day ->
            val task = day.task
            val id = (day.guard?.id ?: task?.assignee?.id)?.takeIf { it.isNotEmpty() }
            if (id == null) null else TaskDraft.extra(task?.workforce ?: TaskWorkforce.EMPLOYEES, TaskAssignee(id, day.guard?.name ?: task?.assignee?.name.orEmpty()))
        }
    }

    /** The title field; it takes at most 500 characters. */
    val title = TextFieldState(initial?.title.orEmpty())

    /** The description field; it takes at most 500 characters. */
    val description = TextFieldState(initial?.description.orEmpty())

    private val form = MutableStateFlow(Local(draft = initial ?: TaskDraft.add(TaskWorkforce.EMPLOYEES, time.now().dayAt(zone))))

    private val texts = snapshotFlow { title.text.toString() to description.text.toString() }

    private val eventChannel = Channel<TaskFormEvent>(Channel.BUFFERED)

    val events: Flow<TaskFormEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<TaskFormUiState> = combine(form, texts, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(form.value, title.text.toString() to description.text.toString()))

    init {
        viewModelScope.launch { snapshotFlow { title.text.toString() }.drop(1).collect { touch { it.copy(titleTouched = true) } } }
        viewModelScope.launch { snapshotFlow { description.text.toString() }.drop(1).collect { touch { it.copy(descriptionTouched = true) } } }
        if (initial != null && canOpen()) {
            when (mode) {
                TaskFormMode.ADD -> loadAssignees()
                // The person is fixed; only their schedules are needed.
                TaskFormMode.EXTRA -> initial.assignee?.let { loadSchedules(it.id) }
                TaskFormMode.EDIT -> Unit
            }
        }
    }

    private fun canOpen(): Boolean {
        val access = Access.of(sessionManager.state.value)
        return access.allows(if (mode == TaskFormMode.EDIT) Permission.TASK_MAIN_UPDATE else Permission.TASK_MAIN_ADD)
    }

    private fun describe(local: Local, texts: Pair<String, String>) = TaskFormUiState(
        draft = local.draft.copy(title = texts.first, description = texts.second),
        canOpen = canOpen(),
        missing = initial == null,
        assignees = local.assignees,
        assigneesLoading = local.assigneesLoading,
        schedules = local.schedules,
        schedulesLoading = local.schedulesLoading,
        showsAssigneeType = accountType != AccountType.SITE_SUPERVISOR,
        picker = local.picker,
        pickingDate = local.pickingDate,
        choosingFileSource = local.choosingFileSource,
        today = time.now().dayAt(zone),
        zone = zone,
        showsAllErrors = local.showsAllErrors,
        missingChoices = if (local.showsAllErrors) local.draft.missingChoices() else emptySet(),
        isSaving = local.isSaving,
    )

    private fun touch(change: (TaskDraft) -> TaskDraft) = form.update { it.copy(draft = change(it.draft)) }

    // The people of the assignee field: active employees, or active site supervisors.
    private fun loadAssignees() {
        form.update { it.copy(assigneesLoading = true) }
        viewModelScope.launch {
            try {
                val people = if (form.value.draft.workforce == TaskWorkforce.SITE_SUPERVISORS) {
                    repository.siteSupervisors().mapNotNull { person ->
                        person.id?.takeIf { it.isNotEmpty() }?.let { TaskAssignee(it, nameWithEmail(person.name, person.email)) }
                    }
                } else {
                    lookups.employees()
                        .filter { it.isActive == ACTIVE }
                        .mapNotNull { person -> person.id?.takeIf { it.isNotEmpty() }?.let { TaskAssignee(it, person.label) } }
                }
                form.update { it.copy(assignees = people) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                form.update { it.copy(assigneesLoading = false) }
            }
        }
    }

    // The schedules of the chosen person; the only one is chosen at once.
    private fun loadSchedules(assigneeId: String) {
        form.update { it.copy(schedules = emptyList(), schedulesLoading = true, draft = it.draft.copy(schedule = null)) }
        viewModelScope.launch {
            try {
                val schedules = repository.activeSchedules(assigneeId)
                form.update { now ->
                    if (now.draft.assignee?.id != assigneeId) return@update now
                    now.copy(schedules = schedules, draft = now.draft.copy(schedule = schedules.singleOrNull()))
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                form.update { it.copy(schedulesLoading = false) }
            }
        }
    }

    // Pickers

    fun openPicker(picker: TaskFormPicker) {
        val draft = form.value.draft
        val locked = when (picker) {
            TaskFormPicker.TYPE -> mode == TaskFormMode.EDIT
            TaskFormPicker.ASSIGNEE -> mode != TaskFormMode.ADD
            TaskFormPicker.SCHEDULE -> !draft.showsSchedule
            TaskFormPicker.PRIORITY -> false
        }
        if (!locked) form.update { it.copy(picker = picker) }
    }

    fun closePicker() = form.update { it.copy(picker = null) }

    fun chooseType(type: TaskType) {
        touch { it.withType(type) }
        closePicker()
    }

    fun chooseAssignee(assignee: TaskAssignee) {
        if (mode != TaskFormMode.ADD) return
        val changed = form.value.draft.assignee?.id != assignee.id
        touch { it.copy(assignee = assignee) }
        closePicker()
        if (changed) loadSchedules(assignee.id)
    }

    fun chooseSchedule(schedule: ActiveSchedule) {
        touch { it.copy(schedule = schedule) }
        closePicker()
    }

    fun choosePriority(priority: TaskPriority) {
        touch { it.copy(priority = priority) }
        closePicker()
    }

    fun toggleDay(day: Int) = touch { it.withDayToggled(day) }

    fun selectAllDays(selected: Boolean) = touch { it.withAllDays(selected) }

    // Dates

    /**
     * The start day. While editing, a start that is already past cannot be moved, as in the
     * Flutter form; the server also refuses once a day of the task exists.
     */
    fun pickStartDate() {
        val draft = form.value.draft
        val start = draft.startDate
        if (mode == TaskFormMode.EDIT && start != null && start.isBefore(state.value.today)) {
            eventChannel.trySend(TaskFormEvent.StartCannotMove)
            return
        }
        form.update { it.copy(pickingDate = TaskFormDate.START) }
    }

    fun pickEndDate() {
        if (form.value.draft.startDate == null) {
            messenger.show(uiText(R.string.please_select_start_date_first), MessageKind.ERROR)
            return
        }
        form.update { it.copy(pickingDate = TaskFormDate.END) }
    }

    fun closeDatePicker() = form.update { it.copy(pickingDate = null) }

    fun chooseStartDate(date: LocalDate) {
        touch { it.withStartDate(date) }
        closeDatePicker()
    }

    fun chooseEndDate(date: LocalDate) {
        touch { it.copy(endDate = date) }
        closeDatePicker()
    }

    /** The days a date picker offers: from today, or the start for the end, to [TASK_LATEST_DAY]. */
    fun dateRange(field: TaskFormDate): ClosedRange<LocalDate> {
        val today = state.value.today
        return when (field) {
            TaskFormDate.START -> today..TASK_LATEST_DAY
            TaskFormDate.END -> (form.value.draft.startDate ?: today)..TASK_LATEST_DAY
        }
    }

    // Files

    fun fileUrl(path: String): String? = mediaUrls.fileUrl(path)

    fun addFiles() {
        if (!state.value.canAddFiles) {
            messenger.show(uiText(R.string.file_count_limit, TaskDraft.MAX_FILES), MessageKind.ERROR)
            return
        }
        form.update { it.copy(choosingFileSource = true) }
    }

    fun closeFileSource() = form.update { it.copy(choosingFileSource = false) }

    fun onFilesPicked(picked: List<LocalFile>) {
        val rules = AttachmentRules.TASK
        val result = rules.check(picked, form.value.draft.fileCount)
        reportPick(messenger, result, rules)
        if (result.accepted.isNotEmpty()) touch { it.copy(newFiles = it.newFiles + result.accepted) }
    }

    fun removeNewFile(file: LocalFile) = touch { it.copy(newFiles = it.newFiles - file) }

    fun removeExistingFile(document: TaskDocument) = touch { it.withoutExistingFile(document) }

    // Save

    /**
     * A tap on the button of an unfinished form: the title, the description and every empty
     * picker say what they need, and nothing is sent. The texts keep the rule they are checked
     * with, so a stored text that was not typed in is not held to a stricter one.
     */
    fun showAllErrors() = form.update { it.copy(showsAllErrors = true) }

    fun save() {
        val draft = state.value.draft
        if (!state.value.canSave || !canOpen()) return
        if (mode == TaskFormMode.EDIT && initial != null && !draft.differsFrom(initial)) {
            // As the Flutter form: an edit without a change reads as saved.
            messenger.showSuccess(uiText(R.string.task_updated_successfully))
            eventChannel.trySend(TaskFormEvent.Saved)
            return
        }
        form.update { it.copy(isSaving = true) }
        viewModelScope.launch {
            try {
                val stored = uploads.uploadTaskFiles(draft.newFiles) { DOCUMENT_TYPE }
                repository.save(draft.request(stored, editedTask))
                messenger.showSuccess(uiText(if (mode == TaskFormMode.EDIT) R.string.task_updated_successfully else R.string.task_created_successfully))
                eventChannel.trySend(TaskFormEvent.Saved)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                form.update { it.copy(isSaving = false) }
            }
        }
    }

    private data class Local(
        val draft: TaskDraft,
        val assignees: List<TaskAssignee> = emptyList(),
        val assigneesLoading: Boolean = false,
        val schedules: List<ActiveSchedule> = emptyList(),
        val schedulesLoading: Boolean = false,
        val picker: TaskFormPicker? = null,
        val pickingDate: TaskFormDate? = null,
        val choosingFileSource: Boolean = false,
        val isSaving: Boolean = false,
        val showsAllErrors: Boolean = false,
    )

    private companion object {
        const val ACTIVE = 1

        // What the Flutter task form calls every uploaded file.
        const val DOCUMENT_TYPE = "document"
    }
}

/** "Name (email)", or whichever of the two there is. */
private fun nameWithEmail(name: String?, email: String?): String {
    val cleanName = name?.trim().orEmpty()
    val cleanEmail = email?.trim().orEmpty()
    return when {
        cleanName.isNotEmpty() && cleanEmail.isNotEmpty() -> "$cleanName ($cleanEmail)"
        cleanName.isNotEmpty() -> cleanName
        else -> cleanEmail
    }
}
