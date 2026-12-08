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
import solutions.maham.core.repository.CompanyScheduleRepository
import solutions.maham.core.repository.EmployeeRepository
import solutions.maham.core.repository.LookupRepository
import solutions.maham.core.repository.ShiftingRepository
import solutions.maham.core.repository.Workforce
import solutions.maham.core.scheduling.CompanySchedule
import solutions.maham.core.scheduling.CompanyScheduleQuery
import solutions.maham.core.scheduling.PeriodChangeDraft
import solutions.maham.core.scheduling.PeriodChangeError
import solutions.maham.core.scheduling.PeriodChangeField
import solutions.maham.core.scheduling.PeriodChangeInput
import solutions.maham.core.scheduling.PeriodChangeRules
import solutions.maham.core.scheduling.ScheduleChanges
import solutions.maham.core.scheduling.ScheduleChoice
import solutions.maham.core.scheduling.ScheduleClock
import solutions.maham.core.scheduling.SchedulePerson
import solutions.maham.core.scheduling.ScheduleRules
import solutions.maham.core.scheduling.ShiftPickMode
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.shifting.ShiftName
import solutions.maham.core.shifting.ShiftTime
import solutions.maham.core.shifting.Shifting
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText

/**
 * Where "Change Period" was opened: over a list (of one kind of people, maybe at one site) or
 * on one schedule, which fixes the person and the days it can reach.
 */
data class PeriodChangeStart(
    val workforce: Workforce,
    val siteId: String? = null,
    val siteName: String? = null,
    val schedule: CompanySchedule? = null,
)

/** The pickers of "Change Period". */
enum class PeriodChangePicker { SITE, ASSIGNEE_TYPE, PEOPLE, SCHEDULE, SHIFT, SHIFT_NAME }

/** The two time fields of new hours. */
enum class PeriodTimeField { START, END }

/**
 * @property isLocked opened on one schedule: the person and the kind are fixed.
 * @property sites the active sites, with the schedule's own site when it is no longer active.
 * @property overlapping the schedules of the one chosen person the days overlap; a choice is
 *   asked for when there are more than one.
 * @property shifts the site's active shifts, the three standard ones first.
 * @property errors shown under their fields after "Submit".
 * @property isComplete every field passes the checks "Submit" makes; until then a tap on it
 *   shows [errors] instead of sending.
 */
data class PeriodChangeUiState(
    val canUse: Boolean = false,
    val loading: Boolean = true,
    val loadError: Throwable? = null,
    val isLocked: Boolean = false,
    val sites: List<EmployeeSite> = emptyList(),
    val siteId: String? = null,
    val siteLabel: String? = null,
    val workforce: Workforce = Workforce.EMPLOYEES,
    val people: List<SchedulePerson> = emptyList(),
    val personIds: List<String> = emptyList(),
    val peopleLabel: String? = null,
    val earliestDay: LocalDate = LocalDate.MIN,
    val latestDay: LocalDate = ScheduleRules.LATEST_DAY,
    val fromDate: LocalDate? = null,
    val toDate: LocalDate? = null,
    val loadingSchedules: Boolean = false,
    val overlapping: List<ScheduleChoice> = emptyList(),
    val scheduleId: String? = null,
    val mode: ShiftPickMode = ShiftPickMode.EXISTING,
    val loadingShifts: Boolean = false,
    val shifts: List<ScheduleShiftOption> = emptyList(),
    val shiftId: String? = null,
    val shiftName: ShiftName? = null,
    val startTime: ShiftTime? = null,
    val endTime: ShiftTime? = null,
    val picker: PeriodChangePicker? = null,
    val pickingDay: ScheduleDayField? = null,
    val pickingTime: PeriodTimeField? = null,
    val errors: Map<PeriodChangeField, PeriodChangeError> = emptyMap(),
    val isComplete: Boolean = false,
    val isSubmitting: Boolean = false,
) {
    val canSubmit: Boolean
        get() = canUse && !loading && loadError == null && !isSubmitting && !loadingSchedules && !loadingShifts

    val showsSchedulePicker: Boolean
        get() = !isLocked && overlapping.size > 1

    val fromRange: ClosedRange<LocalDate>
        get() = earliestDay..latestDay

    val toRange: ClosedRange<LocalDate>
        get() = (fromDate ?: earliestDay)..latestDay
}

sealed interface PeriodChangeEvent {
    data object Done : PeriodChangeEvent
}

/**
 * "Change Period" (Flutter `ChangeSchedulePeriodView`): new hours for some days of a schedule,
 * for one or more people at a site. The hours come from one of the site's shifts or are named
 * anew as morning, afternoon or evening. The server changes what it can and says how much.
 */
@HiltViewModel(assistedFactory = PeriodChangeViewModel.Factory::class)
class PeriodChangeViewModel @AssistedInject constructor(
    @Assisted private val start: PeriodChangeStart,
    private val repository: CompanyScheduleRepository,
    private val employees: EmployeeRepository,
    private val lookups: LookupRepository,
    private val shiftings: ShiftingRepository,
    private val changes: ScheduleChanges,
    private val sessionManager: SessionManager,
    private val time: TimeSource,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(start: PeriodChangeStart): PeriodChangeViewModel
    }

    private val schedule = start.schedule

    private val isLocked = schedule?.id != null && !schedule.assigneeId.isNullOrBlank()

    private val zone = CompanyTime.zoneOf(sessionManager.state.value.user)

    private val local = MutableStateFlow(
        Local(
            siteId = start.siteId?.takeIf { it.isNotBlank() },
            workforce = start.workforce,
            personIds = if (isLocked) listOfNotNull(schedule?.assigneeId?.trim()) else emptyList(),
        ),
    )

    private val eventChannel = Channel<PeriodChangeEvent>(Channel.BUFFERED)

    val events: Flow<PeriodChangeEvent> = eventChannel.receiveAsFlow()

    private var shiftJob: Job? = null
    private var scheduleJob: Job? = null

    val state: StateFlow<PeriodChangeUiState> = combine(sessionManager.state, local, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(sessionManager.state.value, local.value))

    init {
        if (state.value.canUse) load()
    }

    private fun clock(): ScheduleClock = ScheduleClock.of(time.now(), zone)

    /** Opened on a schedule, the days reach from the first day that can still change to its last day. */
    private fun earliestDay(clock: ScheduleClock): LocalDate =
        if (isLocked && schedule != null) {
            ScheduleRules.earliestChangeDay(clock, schedule.fromDay(zone), schedule.shift?.startTime)
        } else {
            clock.today
        }

    private fun latestDay(): LocalDate? = if (isLocked) schedule?.toDay(zone) else null

    private fun describe(session: SessionState, local: Local): PeriodChangeUiState {
        val clock = clock()
        val pool = local.people[local.workforce].orEmpty()
        val chosen = local.personIds.mapNotNull { id -> pool.firstOrNull { it.id == id }?.label }
        val peopleLabel = when {
            isLocked -> schedule?.guard?.name?.trim()?.takeIf { it.isNotEmpty() } ?: chosen.firstOrNull()
            else -> chosen.takeIf { it.isNotEmpty() }?.joinToString(", ")
        }
        return PeriodChangeUiState(
            canUse = Access.of(session).allows(ScheduleRules.UPDATE),
            loading = local.loading,
            loadError = local.loadError,
            isLocked = isLocked,
            sites = local.sites,
            siteId = local.siteId,
            siteLabel = local.siteId?.let { id -> local.sites.firstOrNull { it.id == id }?.label?.ifEmpty { null } },
            workforce = local.workforce,
            // People who share a name and an email still read apart in the picker.
            people = pool.zip(ScheduleRules.uniqueLabels(pool.map { ScheduleChoice(it.id, it.label) })) { person, choice ->
                person.copy(label = choice.label)
            },
            personIds = local.personIds,
            peopleLabel = peopleLabel,
            earliestDay = earliestDay(clock),
            latestDay = latestDay() ?: ScheduleRules.LATEST_DAY,
            fromDate = local.fromDate,
            toDate = local.toDate,
            loadingSchedules = local.loadingSchedules,
            overlapping = local.overlapping,
            scheduleId = local.scheduleId,
            mode = local.mode,
            loadingShifts = local.loadingShifts,
            shifts = PeriodChangeRules.standardFirst(local.shifts, Shifting::shiftName).mapNotNull(ScheduleShiftOption::of),
            shiftId = local.shiftId,
            shiftName = ShiftName.of(local.shiftName)?.takeIf { local.mode == ShiftPickMode.NEW },
            startTime = local.startTime,
            endTime = local.endTime,
            picker = local.picker,
            pickingDay = local.pickingDay,
            pickingTime = local.pickingTime,
            errors = local.errors,
            isComplete = PeriodChangeRules.validate(input(local, clock), clock).isEmpty(),
            isSubmitting = local.isSubmitting,
        )
    }

    private fun input(current: Local, clock: ScheduleClock) = PeriodChangeInput(
        siteId = current.siteId,
        personIds = current.personIds,
        workforce = current.workforce,
        fromDay = current.fromDate,
        toDay = current.toDate,
        mode = current.mode,
        shiftId = current.shiftId,
        shiftName = current.shiftName,
        startTime = current.startTime,
        endTime = current.endTime,
        isLocked = isLocked,
        earliestDay = earliestDay(clock),
        latestDay = latestDay(),
        overlapping = current.overlapping,
        scheduleId = current.scheduleId,
    )

    /** Reads the active sites, employees and site supervisors, then the shifts of the chosen site. */
    fun load() {
        if (!state.value.canUse) return
        local.update { it.copy(loading = true, loadError = null) }
        viewModelScope.launch {
            try {
                val (sites, people) = coroutineScope {
                    val sites = async { employees.sites().filter { it.isActiveSite } }
                    val staff = async { lookups.employees().mapNotNull(SchedulePerson::of).filter { it.isActive } }
                    val supervisors = async { repository.activeSupervisors().mapNotNull(SchedulePerson::of) }
                    sites.await() to mapOf(Workforce.EMPLOYEES to staff.await(), Workforce.SITE_SUPERVISORS to supervisors.await())
                }
                local.update { now ->
                    val offered = withScheduleSite(sites)
                    now.copy(loading = false, sites = offered, people = people, siteId = now.siteId?.takeIf { id -> offered.any { it.id == id } })
                }
                local.value.siteId?.let(::loadShifts)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                local.update { it.copy(loading = false, loadError = failure) }
            }
        }
    }

    /**
     * The active sites. A site the sheet was opened from starts chosen only while it is active:
     * the server answers `Site_not_found` for an inactive one. A schedule's own site stays,
     * as the schedule is fixed.
     */
    private fun withScheduleSite(sites: List<EmployeeSite>): List<EmployeeSite> {
        if (!isLocked) return sites
        val id = start.siteId?.trim()?.takeIf { it.isNotEmpty() } ?: return sites
        if (sites.any { it.id == id }) return sites
        return listOf(EmployeeSite(id = id, name = start.siteName?.trim()?.takeIf { it.isNotEmpty() } ?: id)) + sites
    }

    private fun loadShifts(siteId: String) {
        shiftJob?.cancel()
        local.update { it.copy(shifts = emptyList(), loadingShifts = true) }
        shiftJob = viewModelScope.launch {
            val shifts = try {
                shiftings.activeShiftings(siteId)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (_: Exception) {
                // As in the Flutter sheet: the shift picker stays empty and new hours can still be named.
                emptyList()
            }
            local.update { it.copy(shifts = shifts.filter { shift -> !shift.id.isNullOrEmpty() }, loadingShifts = false) }
        }
    }

    /**
     * The schedules of the one chosen person at the site the days overlap. One is taken at once;
     * more than one is asked for.
     */
    private fun refreshOverlapping() {
        scheduleJob?.cancel()
        val current = local.value
        val from = current.fromDate
        val to = current.toDate
        val siteId = current.siteId
        val personId = current.personIds.singleOrNull()
        if (isLocked || personId == null || siteId == null || from == null || to == null || from.isAfter(to)) {
            local.update { it.copy(overlapping = emptyList(), scheduleId = null, loadingSchedules = false) }
            return
        }
        local.update { it.copy(loadingSchedules = true) }
        scheduleJob = viewModelScope.launch {
            try {
                val query = CompanyScheduleQuery(
                    isCancel = CompanySchedule.ACTIVE_SCHEDULE,
                    siteId = siteId,
                    assigneeId = personId,
                    workforce = current.workforce,
                )
                val rows = repository.schedules(page = 1, pageSize = OVERLAP_LIMIT, query = query).items
                val options = PeriodChangeRules.overlapping(rows, from, to, zone)
                local.update { state ->
                    val previous = state.scheduleId
                    val next = when {
                        options.size == 1 -> options.single().id
                        options.any { it.id == previous } -> previous
                        else -> null
                    }
                    state.copy(
                        overlapping = options,
                        scheduleId = next,
                        loadingSchedules = false,
                        errors = state.errors - PeriodChangeField.SCHEDULE,
                    )
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (_: Exception) {
                local.update { it.copy(overlapping = emptyList(), scheduleId = null, loadingSchedules = false) }
            }
        }
    }

    // Pickers

    fun openPicker(picker: PeriodChangePicker) {
        val current = state.value
        if (current.loading || current.isSubmitting) return
        when (picker) {
            PeriodChangePicker.ASSIGNEE_TYPE, PeriodChangePicker.PEOPLE -> if (isLocked) return
            PeriodChangePicker.SHIFT, PeriodChangePicker.SHIFT_NAME -> if (current.siteId == null) {
                messenger.show(uiText(R.string.please_select_site_first), MessageKind.ERROR)
                return
            }
            PeriodChangePicker.SCHEDULE -> if (!current.showsSchedulePicker) return
            PeriodChangePicker.SITE -> Unit
        }
        local.update { it.copy(picker = picker) }
    }

    fun closePicker() = local.update { it.copy(picker = null) }

    /** Another site has other shifts and other schedules. */
    fun chooseSite(site: EmployeeSite) {
        val id = site.id ?: return
        local.update {
            it.copy(siteId = id, picker = null, errors = it.errors - PeriodChangeField.SITE).clearedShift()
        }
        refreshOverlapping()
        loadShifts(id)
    }

    fun chooseWorkforce(workforce: Workforce) {
        if (isLocked) return
        if (workforce == local.value.workforce) {
            closePicker()
            return
        }
        local.update { it.copy(workforce = workforce, personIds = emptyList(), picker = null, errors = it.errors - PeriodChangeField.PEOPLE) }
        refreshOverlapping()
    }

    /** Ticks or clears a person; the overlapping schedules are looked up again. */
    fun togglePerson(person: SchedulePerson) {
        if (isLocked) return
        local.update {
            val ids = if (person.id in it.personIds) it.personIds - person.id else it.personIds + person.id
            it.copy(personIds = ids, errors = it.errors - PeriodChangeField.PEOPLE)
        }
    }

    /** The people sheet is closed: the schedules of the one chosen person are looked up. */
    fun closePeople() {
        closePicker()
        refreshOverlapping()
    }

    fun chooseSchedule(choice: ScheduleChoice) =
        local.update { it.copy(scheduleId = choice.id, picker = null, errors = it.errors - PeriodChangeField.SCHEDULE) }

    // Days

    /** The last day is chosen after the first; a schedule that has run out leaves nothing to choose. */
    fun openDay(field: ScheduleDayField) {
        val current = state.value
        if (current.loading || current.isSubmitting) return
        if (field == ScheduleDayField.TO && current.fromDate == null) {
            messenger.show(uiText(R.string.please_select_from_date_first), MessageKind.ERROR)
            return
        }
        val range = if (field == ScheduleDayField.FROM) current.fromRange else current.toRange
        if (range.endInclusive.isBefore(range.start)) {
            messenger.show(uiText(R.string.cannot_change_past_period), MessageKind.ERROR)
            return
        }
        local.update { it.copy(pickingDay = field) }
    }

    fun closeDay() = local.update { it.copy(pickingDay = null) }

    /** A first day after the last one takes the last one out. */
    fun chooseDay(day: LocalDate) {
        val field = local.value.pickingDay ?: return
        local.update {
            when (field) {
                ScheduleDayField.FROM -> it.copy(
                    fromDate = day,
                    toDate = it.toDate?.takeUnless { to -> to.isBefore(day) },
                    pickingDay = null,
                    errors = it.errors - PeriodChangeField.FROM_DATE,
                )
                ScheduleDayField.TO -> it.copy(toDate = day, pickingDay = null, errors = it.errors - PeriodChangeField.TO_DATE)
            }
        }
        refreshOverlapping()
    }

    // Shift

    /** Changing between a site's shift and new hours starts the shift fields again. */
    fun chooseMode(mode: ShiftPickMode) {
        if (local.value.siteId == null) {
            messenger.show(uiText(R.string.please_select_site_first), MessageKind.ERROR)
            return
        }
        if (mode == local.value.mode) return
        local.update { it.copy(mode = mode).clearedShift() }
    }

    /** One of the site's shifts brings its name and hours. */
    fun chooseShift(shift: ScheduleShiftOption) {
        local.update {
            it.copy(
                shiftId = shift.id,
                shiftName = shift.name?.trim().orEmpty(),
                startTime = ShiftTime.parse(shift.startTime),
                endTime = ShiftTime.parse(shift.endTime),
                picker = null,
                errors = it.errors - PeriodChangeField.SHIFT - PeriodChangeField.START_TIME - PeriodChangeField.END_TIME,
            )
        }
    }

    /** New hours named as morning, afternoon or evening start from the site's shift of that name, if it has one. */
    fun chooseShiftName(name: ShiftName) {
        local.update { current ->
            val match = current.shifts.firstOrNull { shift ->
                shift.shiftName?.trim().equals(name.stored, ignoreCase = true) &&
                    ShiftTime.parse(shift.startTime) != null && ShiftTime.parse(shift.endTime) != null
            }
            val cleared = current.errors - PeriodChangeField.SHIFT_NAME
            current.copy(
                shiftName = name.stored,
                shiftId = null,
                startTime = match?.let { ShiftTime.parse(it.startTime) },
                endTime = match?.let { ShiftTime.parse(it.endTime) },
                picker = null,
                errors = if (match != null) cleared - PeriodChangeField.START_TIME - PeriodChangeField.END_TIME else cleared,
            )
        }
    }

    fun openTime(field: PeriodTimeField) {
        if (!local.value.isSubmitting) local.update { it.copy(pickingTime = field) }
    }

    fun closeTime() = local.update { it.copy(pickingTime = null) }

    fun chooseTime(time: ShiftTime) {
        val field = local.value.pickingTime ?: return
        local.update {
            when (field) {
                PeriodTimeField.START -> it.copy(startTime = time, pickingTime = null, errors = it.errors - PeriodChangeField.START_TIME)
                PeriodTimeField.END -> it.copy(endTime = time, pickingTime = null, errors = it.errors - PeriodChangeField.END_TIME)
            }
        }
    }

    // Sending

    /** A tap on "Submit" before the form passes its checks: every field that fails says why, and nothing is sent. */
    fun showAllErrors() {
        val clock = clock()
        local.update { it.copy(errors = PeriodChangeRules.validate(input(it, clock), clock)) }
    }

    /** Checks the fields as the Flutter sheet does, then sends the new period. */
    fun submit() {
        if (!state.value.canSubmit) return
        val current = local.value
        val clock = clock()
        // Checked again here: the minute may have moved past the start since the button was drawn.
        val errors = PeriodChangeRules.validate(input(current, clock), clock)
        local.update { it.copy(errors = errors) }
        if (errors.isNotEmpty()) return
        val draft = PeriodChangeDraft(
            assigneeIds = current.personIds,
            scheduleId = if (isLocked) schedule?.id else current.scheduleId,
            siteId = current.siteId,
            workforce = current.workforce,
            fromDate = current.fromDate ?: return,
            toDate = current.toDate ?: return,
            startTime = current.startTime?.text ?: return,
            endTime = current.endTime?.text ?: return,
            shiftName = PeriodChangeRules.shiftNameToSend(current.mode, current.shiftName),
        )
        local.update { it.copy(isSubmitting = true) }
        viewModelScope.launch {
            try {
                val outcome = repository.changePeriod(draft)
                val message = outcome.message?.trim()?.takeIf { it.isNotEmpty() }
                // Some people keep their old hours: the server's own sentence says how many.
                if (outcome.isPartial && message != null) {
                    messenger.show(uiText(message), MessageKind.INFO)
                } else {
                    messenger.showSuccess(uiText(R.string.period_changed_successfully))
                }
                changes.markChanged()
                eventChannel.send(PeriodChangeEvent.Done)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isSubmitting = false) }
            }
        }
    }

    private data class Local(
        val siteId: String?,
        val workforce: Workforce,
        val personIds: List<String>,
        val loading: Boolean = true,
        val loadError: Throwable? = null,
        val sites: List<EmployeeSite> = emptyList(),
        val people: Map<Workforce, List<SchedulePerson>> = emptyMap(),
        val fromDate: LocalDate? = null,
        val toDate: LocalDate? = null,
        val loadingSchedules: Boolean = false,
        val overlapping: List<ScheduleChoice> = emptyList(),
        val scheduleId: String? = null,
        val mode: ShiftPickMode = ShiftPickMode.EXISTING,
        val loadingShifts: Boolean = false,
        val shifts: List<Shifting> = emptyList(),
        val shiftId: String? = null,
        val shiftName: String = "",
        val startTime: ShiftTime? = null,
        val endTime: ShiftTime? = null,
        val picker: PeriodChangePicker? = null,
        val pickingDay: ScheduleDayField? = null,
        val pickingTime: PeriodTimeField? = null,
        val errors: Map<PeriodChangeField, PeriodChangeError> = emptyMap(),
        val isSubmitting: Boolean = false,
    ) {
        fun clearedShift(): Local = copy(
            shiftId = null,
            shiftName = "",
            startTime = null,
            endTime = null,
            errors = errors - PeriodChangeField.SHIFT - PeriodChangeField.SHIFT_NAME - PeriodChangeField.START_TIME - PeriodChangeField.END_TIME,
        )
    }

    private companion object {
        // The Flutter sheet looks at the first hundred active schedules of the person.
        const val OVERLAP_LIMIT = 100
    }
}
