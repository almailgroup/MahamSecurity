package solutions.maham.feature.leave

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
import solutions.maham.core.leave.LeaveDraft
import solutions.maham.core.leave.LeaveDuration
import solutions.maham.core.leave.LeaveFacts
import solutions.maham.core.leave.LeaveFormCheck
import solutions.maham.core.leave.LeaveFormMode
import solutions.maham.core.leave.LeaveRecords
import solutions.maham.core.leave.LeaveSubject
import solutions.maham.core.leave.LeaveWorkforce
import solutions.maham.core.leave.employeeLabels
import solutions.maham.core.leave.holidaysByDay
import solutions.maham.core.leave.matchEditedLeaveType
import solutions.maham.core.leave.scheduleWindows
import solutions.maham.core.leave.supervisorLabels
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.EmployeeOption
import solutions.maham.core.model.Leave
import solutions.maham.core.model.LeaveDocument
import solutions.maham.core.model.LeaveTypeOption
import solutions.maham.core.model.Permission
import solutions.maham.core.model.SiteSupervisorOption
import solutions.maham.core.repository.LeaveRepository
import solutions.maham.core.repository.LookupRepository
import solutions.maham.core.repository.UploadRepository
import solutions.maham.core.repository.uploadTaskFiles
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.user
import solutions.maham.core.task.LocalFile
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.message.reportPick
import solutions.maham.designsystem.text.uiText

/** Which pick list of the form is open. */
enum class LeaveFormPicker { WORKFORCE, PERSON, LEAVE_TYPE }

/**
 * @property canOpen false for a company role without the permission to apply (`leave_add`) or
 *   to change a leave (`leave_update`).
 * @property missing the leave being changed is no longer known, for example after the app was
 *   restored; the form then cannot be filled in.
 * @property showsWorkforce the company side is shown the kind of person, an employee or a site supervisor.
 * @property people the employees or site supervisors the person field offers.
 * @property today the company's today.
 * @property showsAllErrors "Apply" was tapped before the form was finished: every missing field
 *   says so, not only the ones the user changed.
 */
data class LeaveFormUiState(
    val draft: LeaveDraft,
    val facts: LeaveFacts = LeaveFacts(),
    val check: LeaveFormCheck,
    val canOpen: Boolean = true,
    val missing: Boolean = false,
    val showsWorkforce: Boolean = false,
    val people: List<LeaveSubject> = emptyList(),
    val peopleLoading: Boolean = false,
    val picker: LeaveFormPicker? = null,
    val pickingDates: Boolean = false,
    val zone: ZoneId = ZoneId.systemDefault(),
    val today: LocalDate = LocalDate.MIN,
    val isSaving: Boolean = false,
    val showsAllErrors: Boolean = false,
) {
    val isEdit: Boolean
        get() = draft.mode == LeaveFormMode.EDIT

    val canSave: Boolean
        get() = check.canSubmit && !isSaving

    val canAddFiles: Boolean
        get() = !draft.isReadOnly && draft.fileCount < LeaveDraft.MAX_FILES

    /** The leave type field can be opened: types are known, and a person without any day left still has types to pick. */
    val canPickLeaveType: Boolean
        get() = !facts.typesLoading && !(check.hasNoBalance && facts.balances?.leaveBalances.isNullOrEmpty())

    /** The person's policy has one leave type, and it was chosen by itself. */
    val hasOnlyLeaveType: Boolean
        get() = !facts.typesLoading && facts.types.singleOrNull()?.id?.let { it == draft.leaveTypeId } == true
}

sealed interface LeaveFormEvent {
    /** The leave was applied for or changed; the screen behind loads again. */
    data object Saved : LeaveFormEvent
}

/**
 * "Apply Leave" and "Edit leave": a guard's or a site supervisor's own leave, or a leave the
 * company, a company role or a site supervisor applies for on someone's behalf. The button is
 * enabled once the form meets every rule of the Flutter form, see [LeaveFormCheck].
 */
@HiltViewModel(assistedFactory = LeaveFormViewModel.Factory::class)
class LeaveFormViewModel @AssistedInject constructor(
    @Assisted route: LeaveFormRoute,
    private val repository: LeaveRepository,
    private val lookups: LookupRepository,
    private val uploads: UploadRepository,
    private val records: LeaveRecords,
    private val sessionManager: SessionManager,
    private val time: TimeSource,
    private val mediaUrls: MediaUrls,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(route: LeaveFormRoute): LeaveFormViewModel
    }

    private val user = sessionManager.state.value.user
    private val accountType = user?.accountType
    private val zone: ZoneId = CompanyTime.zoneOf(user)
    private val mode = if (route.leaveId.isNullOrEmpty()) LeaveFormMode.ADD else LeaveFormMode.EDIT

    private val edited: Leave? = route.leaveId?.takeIf { mode == LeaveFormMode.EDIT }?.let(records::leave)

    // A guard always applies for themselves; a site supervisor when the form was opened for
    // their own leave or edits it.
    private val isOwn: Boolean = accountType == AccountType.GUARD ||
        (accountType == AccountType.SITE_SUPERVISOR && (route.personal || edited?.userId?.id?.let { it == user?.id } == true))

    private val onBehalf = !isOwn && (accountType == AccountType.COMPANY || accountType == AccountType.COMPANY_ROLE || accountType == AccountType.SITE_SUPERVISOR)

    private val initialWorkforce: LeaveWorkforce = when {
        isOwn -> if (accountType == AccountType.SITE_SUPERVISOR) LeaveWorkforce.SITE_SUPERVISORS else LeaveWorkforce.EMPLOYEES
        accountType == AccountType.SITE_SUPERVISOR -> LeaveWorkforce.EMPLOYEES
        else -> LeaveWorkforce.of(edited?.userId?.userType) ?: LeaveWorkforce.of(route.workforce) ?: LeaveWorkforce.EMPLOYEES
    }

    private val enforcesAdvanceNotice = accountType == AccountType.GUARD || accountType == AccountType.SITE_SUPERVISOR

    private val initial: LeaveDraft? = when (mode) {
        LeaveFormMode.ADD -> LeaveDraft.add(
            onBehalf = onBehalf,
            workforce = initialWorkforce,
            choosesWorkforce = onBehalf && accountType != AccountType.SITE_SUPERVISOR,
            checksSchedules = onBehalf && accountType == AccountType.SITE_SUPERVISOR,
            enforcesAdvanceNotice = enforcesAdvanceNotice,
        )
        LeaveFormMode.EDIT -> edited?.let { leave ->
            LeaveDraft.edit(
                leave = leave,
                zone = zone,
                onBehalf = onBehalf,
                workforce = initialWorkforce,
                enforcesAdvanceNotice = enforcesAdvanceNotice,
                subjectLabel = leave.userId?.name.orEmpty(),
                typeLabel = leave.leaveName?.trim()?.takeIf { it.isNotEmpty() },
            )
        }
    }

    /** The note to the approver; it takes at most 300 characters. */
    val note = TextFieldState(initial?.note.orEmpty())

    private val form = MutableStateFlow(Local(draft = initial ?: LeaveDraft.add(false, initialWorkforce, false, false, false)))

    private val eventChannel = Channel<LeaveFormEvent>(Channel.BUFFERED)

    val events: Flow<LeaveFormEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<LeaveFormUiState> = combine(form, snapshotFlow { note.text.toString() }, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(form.value, note.text.toString()))

    init {
        viewModelScope.launch { snapshotFlow { note.text.toString() }.drop(1).collect { touch { it.copy(noteTouched = true) } } }
        if (initial != null && canOpen()) start(initial)
    }

    private fun canOpen(): Boolean {
        val access = Access.of(sessionManager.state.value)
        return access.allows(if (mode == LeaveFormMode.EDIT) Permission.LEAVE_UPDATE else Permission.LEAVE_ADD)
    }

    private fun describe(local: Local, noteText: String): LeaveFormUiState {
        val draft = local.draft.copy(note = noteText)
        val today = time.now().dayAt(zone)
        return LeaveFormUiState(
            draft = draft,
            facts = local.facts,
            check = LeaveFormCheck.of(draft, local.facts, today),
            canOpen = canOpen(),
            missing = initial == null,
            // The company side sees whose leave it is; it can change it on a new leave only.
            showsWorkforce = onBehalf && accountType != AccountType.SITE_SUPERVISOR,
            people = local.people,
            peopleLoading = local.peopleLoading,
            picker = local.picker,
            pickingDates = local.pickingDates,
            zone = zone,
            today = today,
            isSaving = local.isSaving,
            showsAllErrors = local.showsAllErrors,
        )
    }

    private fun touch(change: (LeaveDraft) -> LeaveDraft) = form.update { it.copy(draft = change(it.draft)) }

    private fun facts(change: (LeaveFacts) -> LeaveFacts) = form.update { it.copy(facts = change(it.facts)) }

    // Loading

    private fun start(draft: LeaveDraft) {
        viewModelScope.launch { loadHolidays() }
        when {
            isOwn -> {
                // The week-offs and the join date of one's own employee record; a site supervisor's
                // profile has neither.
                val details = user?.guardDetails
                facts { it.copy(weekOffDays = details?.weekOffDays.orEmpty(), joinDate = details?.joinDate?.dayAt(zone)) }
                val personId = ownLeaveSubjectId(user) ?: return
                viewModelScope.launch { loadPolicy(personId, policyId = null, typesFor = null, fallbackPolicyId = details?.leavePolicyId) }
            }
            draft.mode == LeaveFormMode.EDIT -> draft.subject?.let { subject ->
                viewModelScope.launch { loadPerson(subject.id, draft.workforce, keepsDates = true) }
            }
            else -> loadPeople(draft.workforce)
        }
    }

    // Holidays are shown beside the week-offs; one that cannot be read must not stop the form.
    private suspend fun loadHolidays() {
        try {
            val holidays = repository.holidays()
            facts { it.copy(holidays = holidaysByDay(holidays, zone)) }
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (_: Exception) {
        }
    }

    private fun loadPeople(workforce: LeaveWorkforce) {
        form.update { it.copy(people = emptyList(), peopleLoading = true) }
        viewModelScope.launch {
            try {
                if (workforce == LeaveWorkforce.SITE_SUPERVISORS) {
                    val supervisors = repository.siteSupervisors()
                    val labels = supervisorLabels(supervisors)
                    form.update { now ->
                        if (now.draft.workforce != workforce) return@update now
                        now.copy(supervisors = supervisors, people = supervisors.mapNotNull { s -> s.id?.let { id -> labels[id]?.let { LeaveSubject(id, it) } } })
                    }
                } else {
                    val employees = lookups.employees().filter { it.isActive == ACTIVE }
                    val labels = employeeLabels(employees)
                    form.update { now ->
                        if (now.draft.workforce != workforce) return@update now
                        now.copy(employees = employees, people = employees.mapNotNull { e -> e.id?.let { id -> labels[id]?.let { LeaveSubject(id, it) } } })
                    }
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                form.update { it.copy(peopleLoading = false) }
            }
        }
    }

    /**
     * Reads what the form needs to know about the person [personId]: their week-offs and join
     * date, their leave policy and its types, and, for a site supervisor's request, their
     * schedules on the supervisor's sites.
     *
     * @param keepsDates an edit keeps its days; a new pick drops a range before the join date.
     */
    private suspend fun loadPerson(personId: String, workforce: LeaveWorkforce, keepsDates: Boolean) {
        var policyId: String? = null
        try {
            if (workforce == LeaveWorkforce.SITE_SUPERVISORS) {
                val details = repository.siteSupervisor(personId).supervisor
                policyId = details?.leavePolicyId
                applyPersonFacts(personId, details?.weekOffDays.orEmpty(), details?.joinDate?.dayAt(zone), keepsDates)
            } else {
                val listed = form.value.employees.firstOrNull { it.id == personId }
                    ?: if (keepsDates) lookups.employees().firstOrNull { it.id == personId } else null
                val record = listed.takeIf { it?.guard?.weekOffDays?.isNotEmpty() == true && it.guard?.joinDate != null }
                    ?: repository.employee(personId)
                val guard = record.guard ?: listed?.guard
                policyId = guard?.leavePolicyId
                applyPersonFacts(personId, guard?.weekOffDays.orEmpty(), guard?.joinDate?.dayAt(zone), keepsDates)
            }
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (failure: Exception) {
            messenger.showError(failure)
        }
        // A request on someone's behalf asks for that person's copy of the policy: without it the
        // server offers every type of the policy, including types the person was never given.
        loadPolicy(
            personId,
            policyId = if (workforce == LeaveWorkforce.SITE_SUPERVISORS) policyId else null,
            typesFor = personId,
            fallbackPolicyId = policyId,
        )
        if (form.value.draft.checksSchedules && form.value.draft.mode == LeaveFormMode.ADD) loadSchedules(personId)
    }

    private fun applyPersonFacts(personId: String, weekOffDays: List<Int>, joinDate: LocalDate?, keepsDates: Boolean) {
        form.update { now ->
            if (now.draft.subject?.id != personId) return@update now
            val draft = if (keepsDates) now.draft else now.draft.withWeekOffDays(weekOffDays).withoutDatesBefore(joinDate)
            now.copy(draft = draft, facts = now.facts.copy(weekOffDays = weekOffDays, joinDate = joinDate))
        }
    }

    /**
     * The person's balances and leave types. The types the balances name are offered until the
     * policy's own list has been read, as in the Flutter form.
     *
     * @param policyId the policy to read the types of; else the one of the balances, else [fallbackPolicyId].
     * @param typesFor the person applied for on their behalf, whose copy of the policy is asked for;
     *   null for one's own leave.
     */
    private suspend fun loadPolicy(personId: String, policyId: String?, typesFor: String?, fallbackPolicyId: String?) {
        facts { it.copy(typesLoading = true, types = emptyList(), balances = null) }
        try {
            val balances = repository.balances(personId)
            updateFactsFor(personId) { it.copy(balances = balances, types = balances.leaveTypes()) }
            val resolved = (policyId ?: balances.assignment?.policyId ?: fallbackPolicyId)?.takeIf { it.isNotEmpty() }
            if (resolved != null) {
                val types = repository.leaveTypes(resolved, typesFor)
                updateFactsFor(personId) { it.copy(types = types) }
            }
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (failure: Exception) {
            messenger.showError(failure)
        } finally {
            updateFactsFor(personId) { it.copy(typesLoading = false) }
            matchEditedType()
            chooseOnlyType()
        }
    }

    // A policy with one type leaves nothing to choose, so a new leave takes that type by itself.
    // A change keeps the stored type.
    private fun chooseOnlyType() {
        val now = describe(form.value, note.text.toString())
        val only = now.facts.types.singleOrNull() ?: return
        val open = now.draft.mode == LeaveFormMode.ADD && now.draft.leaveTypeId == null && !now.draft.isReadOnly
        if (open && now.canPickLeaveType) touch { it.withLeaveType(only) }
    }

    // The answer of a person who is no longer chosen is dropped.
    private fun updateFactsFor(personId: String, change: (LeaveFacts) -> LeaveFacts) = form.update { now ->
        val current = if (isOwn) ownLeaveSubjectId(user) else now.draft.subject?.id
        if (current != personId) now else now.copy(facts = change(now.facts))
    }

    // An edit shows the stored type once the person's types are known.
    private fun matchEditedType() {
        val leave = edited ?: return
        val match = matchEditedLeaveType(form.value.facts.types, leave) ?: return
        touch { it.copy(leaveTypeId = match.id, leaveTypeLabel = match.leaveName) }
    }

    // A schedule list that cannot be read counts as none, so the request stays blocked.
    private suspend fun loadSchedules(personId: String) {
        updateFactsFor(personId) { it.copy(schedules = null) }
        val windows = try {
            scheduleWindows(repository.employeeSchedules(personId), zone)
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (_: Exception) {
            emptyList()
        }
        updateFactsFor(personId) { it.copy(schedules = windows) }
    }

    // Pickers

    fun openPicker(picker: LeaveFormPicker) {
        val draft = form.value.draft
        val allowed = when (picker) {
            LeaveFormPicker.WORKFORCE -> draft.choosesWorkforce && draft.mode == LeaveFormMode.ADD
            LeaveFormPicker.PERSON -> draft.onBehalf && draft.mode == LeaveFormMode.ADD
            LeaveFormPicker.LEAVE_TYPE -> state.value.canPickLeaveType
        }
        if (allowed) form.update { it.copy(picker = picker) }
    }

    fun closePicker() = form.update { it.copy(picker = null) }

    /** A tap on "Apply" before the form is finished: every missing field says what it needs. */
    fun showAllErrors() = form.update {
        it.copy(showsAllErrors = true, draft = it.draft.copy(leaveTypeTouched = true, noteTouched = true))
    }

    fun chooseWorkforce(workforce: LeaveWorkforce) {
        closePicker()
        if (!form.value.draft.choosesWorkforce || form.value.draft.workforce == workforce) return
        form.update { it.copy(draft = it.draft.withWorkforce(workforce), facts = LeaveFacts(holidays = it.facts.holidays)) }
        loadPeople(workforce)
    }

    fun choosePerson(person: LeaveSubject) {
        closePicker()
        val draft = form.value.draft
        if (!draft.onBehalf || draft.mode != LeaveFormMode.ADD || draft.subject?.id == person.id) return
        form.update {
            it.copy(
                draft = it.draft.withSubject(person),
                facts = LeaveFacts(holidays = it.facts.holidays, typesLoading = true),
            )
        }
        viewModelScope.launch { loadPerson(person.id, draft.workforce, keepsDates = false) }
    }

    fun chooseLeaveType(type: LeaveTypeOption) {
        closePicker()
        touch { it.withLeaveType(type) }
    }

    // Days

    fun pickDates() {
        if (!form.value.draft.isReadOnly) form.update { it.copy(pickingDates = true) }
    }

    fun closeDatePicker() = form.update { it.copy(pickingDates = false) }

    fun chooseDates(start: LocalDate, end: LocalDate) {
        closeDatePicker()
        if (form.value.draft.isReadOnly) return
        val window = state.value.check.dateWindow
        if (start !in window || end !in window || end.isBefore(start)) return
        touch { it.withRange(start, end, form.value.facts.weekOffDays) }
    }

    fun chooseCustom(custom: Boolean) {
        if (!form.value.draft.isReadOnly) touch { it.withCustom(custom, form.value.facts.weekOffDays) }
    }

    fun chooseDuration(day: LocalDate, duration: LeaveDuration) {
        if (!form.value.draft.isReadOnly) touch { it.withDuration(day, duration) }
    }

    // Files

    fun fileUrl(path: String?): String? = mediaUrls.fileUrl(path)

    /** True when the picker may open; otherwise the user is told why. */
    fun canPickFiles(): Boolean {
        if (form.value.draft.isReadOnly) return false
        if (state.value.canAddFiles) return true
        messenger.show(uiText(R.string.file_count_limit, LeaveDraft.MAX_FILES), MessageKind.ERROR)
        return false
    }

    fun onFilesPicked(picked: List<LocalFile>) {
        if (form.value.draft.isReadOnly) return
        val rules = LeaveDraft.FILE_RULES
        val result = rules.check(picked, form.value.draft.fileCount)
        reportPick(messenger, result, rules)
        if (result.accepted.isNotEmpty()) touch { it.copy(newFiles = it.newFiles + result.accepted) }
    }

    fun removeNewFile(file: LocalFile) {
        if (!form.value.draft.isReadOnly) touch { it.copy(newFiles = it.newFiles - file) }
    }

    fun removeExistingFile(document: LeaveDocument) {
        if (!form.value.draft.isReadOnly) touch { it.withoutExistingFile(document) }
    }

    // Save

    fun save() {
        val current = state.value
        val draft = current.draft
        if (!current.canSave || !canOpen()) return
        val joinDate = current.facts.joinDate
        if (joinDate != null && draft.startsBefore(joinDate)) {
            // The day as the server names it in its own refusal.
            messenger.show(uiText(R.string.leave_before_join_date, joinDate.toString()), MessageKind.ERROR)
            return
        }
        val original = edited
        if (draft.mode == LeaveFormMode.EDIT && original != null && !draft.differsFrom(original, zone)) {
            // As the Flutter form: an edit without a change reads as saved.
            messenger.showSuccess(uiText(R.string.leave_updated_successfully))
            eventChannel.trySend(LeaveFormEvent.Saved)
            return
        }
        form.update { it.copy(isSaving = true) }
        viewModelScope.launch {
            try {
                val stored = uploads.uploadTaskFiles(draft.newFiles) { DOCUMENT_TYPE }
                repository.save(draft.request(current.check.selectedType, stored))
                messenger.showSuccess(uiText(if (draft.mode == LeaveFormMode.EDIT) R.string.leave_updated_successfully else R.string.leave_applied_successfully))
                records.markChanged()
                eventChannel.trySend(LeaveFormEvent.Saved)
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
        val draft: LeaveDraft,
        val facts: LeaveFacts = LeaveFacts(),
        val employees: List<EmployeeOption> = emptyList(),
        val supervisors: List<SiteSupervisorOption> = emptyList(),
        val people: List<LeaveSubject> = emptyList(),
        val peopleLoading: Boolean = false,
        val picker: LeaveFormPicker? = null,
        val pickingDates: Boolean = false,
        val isSaving: Boolean = false,
        val showsAllErrors: Boolean = false,
    )

    private companion object {
        const val ACTIVE = 1

        // What the Flutter leave form calls every uploaded file.
        const val DOCUMENT_TYPE = "document"
    }
}
