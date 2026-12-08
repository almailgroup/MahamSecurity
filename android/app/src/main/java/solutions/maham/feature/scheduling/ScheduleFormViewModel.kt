package solutions.maham.feature.scheduling

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.LocalDate
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.async
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.employee.EmployeeSite
import solutions.maham.core.instruction.Instruction
import solutions.maham.core.repository.CompanyScheduleRepository
import solutions.maham.core.repository.EmployeeRepository
import solutions.maham.core.repository.InstructionRepository
import solutions.maham.core.repository.LookupRepository
import solutions.maham.core.repository.ShiftingRepository
import solutions.maham.core.repository.Workforce
import solutions.maham.core.scheduling.CompanySchedule
import solutions.maham.core.scheduling.ScheduleChanges
import solutions.maham.core.scheduling.ScheduleClock
import solutions.maham.core.scheduling.ScheduleDraft
import solutions.maham.core.scheduling.ScheduleFormRules
import solutions.maham.core.scheduling.SchedulePerson
import solutions.maham.core.scheduling.SchedulePrerequisite
import solutions.maham.core.scheduling.ScheduleRules
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.shifting.Shifting
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText

/** The pickers of the schedule form. */
enum class ScheduleFormPicker { ASSIGNEE_TYPE, PERSON, SITE, SHIFT, INSTRUCTIONS }

/** A required choice of the schedule form. */
enum class ScheduleFormField { PERSON, SITE, SHIFT, FROM_DATE, TO_DATE }

/** A shift as the form names it: from the site's shifts, or as the schedule being changed holds it. */
data class ScheduleShiftOption(val id: String, val name: String?, val startTime: String?, val endTime: String?) {
    companion object {
        fun of(shifting: Shifting): ScheduleShiftOption? =
            shifting.id?.takeIf { it.isNotBlank() }?.let { ScheduleShiftOption(it, shifting.shiftName, shifting.startTime, shifting.endTime) }
    }
}

/**
 * @property isStarted a change of a schedule that has begun keeps its person, its kind and its
 *   first day.
 * @property people the active people of the chosen kind, with the schedule's own person.
 * @property sites the active sites, which are the ones a schedule can be for.
 * @property shifts the active shifts of the chosen site; [shiftsLoaded] once they were read.
 * @property instructionTitles the chosen instructions in the order they were ticked.
 * @property missing what has to exist first; empty until everything was read.
 * @property missingFields the choices still empty, once a tap on the unfinished form asked for them.
 */
data class ScheduleFormUiState(
    val isEditing: Boolean = false,
    val canUse: Boolean = false,
    val loading: Boolean = false,
    val loadError: Throwable? = null,
    val isLoaded: Boolean = false,
    val isStarted: Boolean = false,
    val workforce: Workforce = Workforce.EMPLOYEES,
    val people: List<SchedulePerson> = emptyList(),
    val personId: String? = null,
    val personLabel: String? = null,
    val sites: List<EmployeeSite> = emptyList(),
    val siteId: String? = null,
    val siteLabel: String? = null,
    val shifts: List<ScheduleShiftOption> = emptyList(),
    val shiftsLoading: Boolean = false,
    val shiftsLoaded: Boolean = false,
    val shift: ScheduleShiftOption? = null,
    val instructions: List<Instruction> = emptyList(),
    val instructionIds: List<String> = emptyList(),
    val instructionTitles: List<String> = emptyList(),
    val today: LocalDate = LocalDate.MIN,
    val fromDate: LocalDate? = null,
    val toDate: LocalDate? = null,
    val picker: ScheduleFormPicker? = null,
    val pickingDay: ScheduleDayField? = null,
    val missing: List<SchedulePrerequisite> = emptyList(),
    val missingFields: Set<ScheduleFormField> = emptySet(),
    val isSaving: Boolean = false,
    val canSave: Boolean = false,
) {
    /** The form is read and idle, so a tap on its unfinished button can say what is missing. */
    val canAskForMissing: Boolean
        get() = canUse && isLoaded && !isSaving && !shiftsLoading

    /** A schedule starts today at the earliest and ends on or after its first day. */
    val fromRange: ClosedRange<LocalDate>
        get() = today..ScheduleRules.LATEST_DAY

    val toRange: ClosedRange<LocalDate>
        get() = (fromDate ?: today)..ScheduleRules.LATEST_DAY

    /** The site has one active shift, and the schedule is in it. */
    val hasOnlyShift: Boolean
        get() = shifts.singleOrNull()?.let { it.id == shift?.id } == true
}

sealed interface ScheduleFormEvent {
    data object Saved : ScheduleFormEvent
}

/**
 * "Add Schedule" and "Edit Schedule" (Flutter `AssignGuardView`): who, where, in which shift,
 * from and to which day, with which instructions. Choosing a person brings their site; a site
 * brings its shifts and instructions.
 */
@HiltViewModel(assistedFactory = ScheduleFormViewModel.Factory::class)
class ScheduleFormViewModel @AssistedInject constructor(
    @Assisted private val edited: CompanySchedule?,
    private val repository: CompanyScheduleRepository,
    private val employees: EmployeeRepository,
    private val lookups: LookupRepository,
    private val shiftings: ShiftingRepository,
    private val instructionRepository: InstructionRepository,
    private val changes: ScheduleChanges,
    private val sessionManager: SessionManager,
    time: TimeSource,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(edited: CompanySchedule?): ScheduleFormViewModel
    }

    private val isEditing = edited != null

    private val zone = CompanyTime.zoneOf(sessionManager.state.value.user)

    private val clock = ScheduleClock.of(time.now(), zone)

    private val isStarted = edited != null && ScheduleRules.hasStarted(edited, clock, zone)

    private val originalPersonId = edited?.assigneeId?.takeIf { it.isNotBlank() }

    private val local = MutableStateFlow(
        Local(
            workforce = edited?.workforce ?: Workforce.EMPLOYEES,
            personId = originalPersonId,
            siteId = edited?.siteId,
            shiftId = edited?.shiftId?.takeIf { it.isNotBlank() },
            instructionIds = edited?.instructionIds.orEmpty(),
            fromDate = if (edited != null) edited.fromDay(zone) else clock.today,
            toDate = edited?.toDay(zone),
        ),
    )

    private val eventChannel = Channel<ScheduleFormEvent>(Channel.BUFFERED)

    val events: Flow<ScheduleFormEvent> = eventChannel.receiveAsFlow()

    private var siteJob: Job? = null

    val state: StateFlow<ScheduleFormUiState> = combine(sessionManager.state, local, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(sessionManager.state.value, local.value))

    init {
        if (state.value.canUse) load()
    }

    private fun describe(session: SessionState, local: Local): ScheduleFormUiState {
        val canUse = Access.of(session).allows(if (isEditing) ScheduleRules.UPDATE else ScheduleRules.ADD_FORM)
        val pool = local.people[local.workforce].orEmpty()
        val people = pool.filter { it.isActive || it.id == originalPersonId }
        val personLabel = local.personId?.let { id ->
            pool.firstOrNull { it.id == id }?.label?.ifEmpty { null }
                ?: edited?.guard?.name?.trim()?.takeIf { id == originalPersonId && it.isNotEmpty() }
        }
        val activeSites = local.sites.filter { it.isActiveSite }
        val siteLabel = local.siteId?.let { id ->
            local.sites.firstOrNull { it.id == id }?.label?.ifEmpty { null }
                ?: edited?.site?.name?.trim()?.takeIf { id == edited.siteId && it.isNotEmpty() }
        }
        val shifts = local.shifts.filter { it.isActiveShift }.mapNotNull(ScheduleShiftOption::of)
        val shift = local.shiftId?.let { id ->
            shifts.firstOrNull { it.id == id }
                ?: edited?.shift?.takeIf { id == edited.shiftId }?.let { ScheduleShiftOption(id, it.shiftName, it.startTime, it.endTime) }
        }
        val originalTitles = edited?.instructions.orEmpty()
        val titles = local.instructionIds.mapNotNull { id ->
            local.instructions.firstOrNull { it.id == id }?.title?.trim()?.takeIf { it.isNotEmpty() }
                ?: originalTitles.firstOrNull { it.id == id }?.title?.trim()?.takeIf { it.isNotEmpty() }
        }
        val missing = if (local.isLoaded) {
            val originalSiteId = edited?.siteId
            ScheduleFormRules.missingPrerequisites(
                workforce = local.workforce,
                hasActivePeople = pool.any { it.isActive },
                hasActiveSite = activeSites.isNotEmpty(),
                originalSiteActive = originalSiteId?.let { id -> local.sites.firstOrNull { it.id == id }?.isActiveSite == true },
                siteShiftsLoaded = if (local.siteId != null) local.shiftsLoaded else null,
                siteHasActiveShift = shifts.isNotEmpty(),
            )
        } else {
            emptyList()
        }
        val base = ScheduleFormUiState(
            isEditing = isEditing,
            canUse = canUse,
            loading = local.loading,
            loadError = local.loadError,
            isLoaded = local.isLoaded,
            isStarted = isStarted,
            workforce = local.workforce,
            people = people,
            personId = local.personId,
            personLabel = personLabel,
            sites = activeSites,
            siteId = local.siteId,
            siteLabel = siteLabel,
            shifts = shifts,
            shiftsLoading = local.shiftsLoading,
            shiftsLoaded = local.shiftsLoaded,
            shift = shift,
            instructions = local.instructions,
            instructionIds = local.instructionIds,
            instructionTitles = titles,
            today = clock.today,
            fromDate = local.fromDate,
            toDate = local.toDate,
            picker = local.picker,
            pickingDay = local.pickingDay,
            missing = missing,
            missingFields = if (local.showsAllErrors) missingFields(local) else emptySet(),
            isSaving = local.isSaving,
        )
        val canSave = canUse && local.isLoaded && !local.isSaving && !local.shiftsLoading && missing.isEmpty() && draft(local) != null
        return base.copy(canSave = canSave)
    }

    /** The shift is asked for only once a site is chosen, as only then can it be picked. */
    private fun missingFields(local: Local): Set<ScheduleFormField> = buildSet {
        if (local.personId == null) add(ScheduleFormField.PERSON)
        if (local.siteId.isNullOrEmpty()) add(ScheduleFormField.SITE) else if (local.shiftId == null) add(ScheduleFormField.SHIFT)
        if (local.fromDate == null) add(ScheduleFormField.FROM_DATE)
        if (local.toDate == null) add(ScheduleFormField.TO_DATE)
    }

    private fun draft(local: Local): ScheduleDraft? = ScheduleDraft(
        siteId = local.siteId?.takeIf { it.isNotEmpty() } ?: return null,
        shiftId = local.shiftId ?: return null,
        assigneeId = local.personId ?: return null,
        workforce = local.workforce,
        fromDate = local.fromDate ?: return null,
        toDate = local.toDate ?: return null,
        instructionIds = local.instructionIds,
    )

    /** Reads the sites, the employees and the site supervisors, then the chosen site's shifts and instructions. */
    fun load() {
        if (!state.value.canUse || local.value.loading) return
        local.update { it.copy(loading = true, loadError = null) }
        viewModelScope.launch {
            try {
                val (sites, people) = coroutineScope {
                    val sites = async { employees.sites() }
                    val staff = async { lookups.employees().mapNotNull(SchedulePerson::of) }
                    val supervisors = async { repository.activeSupervisors().mapNotNull(SchedulePerson::of) }
                    sites.await() to mapOf(Workforce.EMPLOYEES to staff.await(), Workforce.SITE_SUPERVISORS to supervisors.await())
                }
                local.update { it.copy(loading = false, isLoaded = true, sites = sites, people = people) }
                local.value.siteId?.let(::loadSite)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                local.update { it.copy(loading = false, loadError = failure) }
            }
        }
    }

    // The shifts and instructions of a site; a later site wins over one still being read.
    private fun loadSite(siteId: String) {
        siteJob?.cancel()
        local.update { it.copy(shifts = emptyList(), instructions = emptyList(), shiftsLoading = true, shiftsLoaded = false) }
        siteJob = viewModelScope.launch {
            try {
                val (shifts, instructions) = coroutineScope {
                    val shifts = async { shiftings.activeShiftings(siteId) }
                    val instructions = async { instructionRepository.siteInstructions(siteId) }
                    shifts.await() to instructions.await()
                }
                // A site with one active shift leaves nothing to choose, so that shift is chosen by itself.
                val onlyShift = shifts.filter { it.isActiveShift }.mapNotNull(ScheduleShiftOption::of).singleOrNull()
                local.update {
                    it.copy(
                        shifts = shifts,
                        instructions = instructions,
                        shiftsLoading = false,
                        shiftsLoaded = true,
                        shiftId = it.shiftId ?: onlyShift?.id,
                    )
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                local.update { it.copy(shiftsLoading = false) }
                messenger.showError(failure)
            }
        }
    }

    // Pickers

    fun openPicker(picker: ScheduleFormPicker) {
        val current = state.value
        if (current.isSaving || !current.isLoaded) return
        when (picker) {
            ScheduleFormPicker.ASSIGNEE_TYPE, ScheduleFormPicker.PERSON -> if (isStarted) return
            ScheduleFormPicker.SHIFT, ScheduleFormPicker.INSTRUCTIONS -> if (current.siteId == null) {
                messenger.show(uiText(R.string.please_select_site_first), MessageKind.ERROR)
                return
            }
            ScheduleFormPicker.SITE -> Unit
        }
        local.update { it.copy(picker = picker) }
    }

    fun closePicker() = local.update { it.copy(picker = null) }

    /** Another kind of person starts the choice of person, site and shift again. */
    fun chooseWorkforce(workforce: Workforce) {
        if (isStarted) return
        if (workforce == local.value.workforce) {
            closePicker()
            return
        }
        siteJob?.cancel()
        local.update {
            it.copy(
                workforce = workforce,
                personId = null,
                siteId = null,
                shiftId = null,
                instructionIds = emptyList(),
                shifts = emptyList(),
                instructions = emptyList(),
                shiftsLoading = false,
                shiftsLoaded = false,
                picker = null,
            )
        }
    }

    /** The person's site comes with them when it is active; their first one for a site supervisor. */
    fun choosePerson(person: SchedulePerson) {
        if (isStarted) return
        val siteId = person.siteIds.firstOrNull()?.takeIf { id -> local.value.sites.any { it.id == id && it.isActiveSite } }
        local.update { it.copy(personId = person.id, shiftId = null, instructionIds = emptyList(), picker = null) }
        if (siteId != null) {
            local.update { it.copy(siteId = siteId) }
            loadSite(siteId)
        } else {
            siteJob?.cancel()
            local.update { it.copy(siteId = null, shifts = emptyList(), instructions = emptyList(), shiftsLoading = false, shiftsLoaded = false) }
        }
    }

    fun chooseSite(site: EmployeeSite) {
        val id = site.id ?: return
        if (!site.isActiveSite) return
        local.update { it.copy(siteId = id, shiftId = null, instructionIds = emptyList(), picker = null) }
        loadSite(id)
    }

    fun chooseShift(shift: ScheduleShiftOption) = local.update { it.copy(shiftId = shift.id, picker = null) }

    fun toggleInstruction(instruction: Instruction) {
        val id = instruction.id ?: return
        local.update { it.copy(instructionIds = if (id in it.instructionIds) it.instructionIds - id else it.instructionIds + id) }
    }

    // Days

    /** The first day of a schedule that has begun stays; the last day is chosen after the first. */
    fun openDay(field: ScheduleDayField) {
        val current = local.value
        if (current.isSaving) return
        when (field) {
            ScheduleDayField.FROM -> if (isStarted) return
            ScheduleDayField.TO -> if (current.fromDate == null) {
                messenger.show(uiText(R.string.please_select_from_date_first), MessageKind.ERROR)
                return
            }
        }
        local.update { it.copy(pickingDay = field) }
    }

    fun closeDay() = local.update { it.copy(pickingDay = null) }

    /** A first day after the last one takes the last one out. */
    fun chooseDay(day: LocalDate) {
        val field = local.value.pickingDay ?: return
        local.update {
            when (field) {
                ScheduleDayField.FROM -> it.copy(fromDate = day, toDate = it.toDate?.takeUnless { to -> to.isBefore(day) }, pickingDay = null)
                ScheduleDayField.TO -> it.copy(toDate = day, pickingDay = null)
            }
        }
    }

    // Saving

    /** A tap on the button of an unfinished form: every empty choice says so, and nothing is sent. */
    fun showAllErrors() = local.update { it.copy(showsAllErrors = true) }

    /** Sends the schedule. On success the screen goes back to the list, which loads again. */
    fun save() {
        if (!state.value.canSave) return
        val draft = draft(local.value) ?: return
        val original = edited
        val id = original?.id
        if (original != null && ScheduleFormRules.isUnchanged(original, draft, zone)) {
            messenger.showSuccess(uiText(R.string.schedule_updated_successfully))
            eventChannel.trySend(ScheduleFormEvent.Saved)
            return
        }
        local.update { it.copy(isSaving = true) }
        viewModelScope.launch {
            try {
                if (id != null) {
                    repository.update(id, draft)
                    messenger.showSuccess(uiText(R.string.schedule_updated_successfully))
                } else {
                    repository.create(draft)
                    messenger.showSuccess(uiText(R.string.schedule_created_successfully))
                }
                changes.markChanged()
                eventChannel.send(ScheduleFormEvent.Saved)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isSaving = false) }
            }
        }
    }

    private data class Local(
        val workforce: Workforce,
        val personId: String? = null,
        val siteId: String? = null,
        val shiftId: String? = null,
        val instructionIds: List<String> = emptyList(),
        val fromDate: LocalDate? = null,
        val toDate: LocalDate? = null,
        val loading: Boolean = false,
        val loadError: Throwable? = null,
        val isLoaded: Boolean = false,
        val sites: List<EmployeeSite> = emptyList(),
        val people: Map<Workforce, List<SchedulePerson>> = emptyMap(),
        val shifts: List<Shifting> = emptyList(),
        val instructions: List<Instruction> = emptyList(),
        val shiftsLoading: Boolean = false,
        val shiftsLoaded: Boolean = false,
        val picker: ScheduleFormPicker? = null,
        val pickingDay: ScheduleDayField? = null,
        val isSaving: Boolean = false,
        val showsAllErrors: Boolean = false,
    )
}
