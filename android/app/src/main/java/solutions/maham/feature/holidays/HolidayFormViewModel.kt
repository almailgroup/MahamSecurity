package solutions.maham.feature.holidays

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.runtime.snapshotFlow
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.LocalDate
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.channels.Channel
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
import solutions.maham.core.holiday.HolidayChanges
import solutions.maham.core.holiday.HolidayRules
import solutions.maham.core.repository.HolidayRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.task.TaskTextError
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText

sealed interface HolidayFormEvent {
    /** The holiday was added; the form closes. */
    data object Saved : HolidayFormEvent
}

/**
 * @property firstDay tomorrow on the company's calendar, the first day the calendar offers.
 * @property isDayTaken the chosen day already is a holiday, which the form refuses.
 * @property titleError the message under the title, once the user has typed in it.
 * @property dayMissing "Continue" was tapped before a day was chosen.
 */
data class HolidayFormUiState(
    val canUse: Boolean = false,
    val day: LocalDate? = null,
    val firstDay: LocalDate = LocalDate.MIN,
    val lastDay: LocalDate = HolidayRules.LAST_DAY,
    val isPickingDay: Boolean = false,
    val isDayTaken: Boolean = false,
    val titleError: TaskTextError? = null,
    val dayMissing: Boolean = false,
    val isSaving: Boolean = false,
    val canSave: Boolean = false,
)

/**
 * "Add Holiday" (Flutter `AddHolidayView`): a day from tomorrow on and the holiday's title.
 * The Flutter calendar greys out the days that already are holidays; here such a day can be
 * chosen but is refused with a message, so the user learns why.
 */
@HiltViewModel(assistedFactory = HolidayFormViewModel.Factory::class)
class HolidayFormViewModel @AssistedInject constructor(
    @Assisted takenDays: List<String>,
    private val repository: HolidayRepository,
    private val changes: HolidayChanges,
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
    private val time: TimeSource,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(takenDays: List<String>): HolidayFormViewModel
    }

    private val taken: Set<String> = takenDays.toSet()

    /** Letters and spaces only; the screen filters what is typed with [HolidayRules.titleCharacters]. */
    val title = TextFieldState()

    private val local = MutableStateFlow(Local())

    private val eventChannel = Channel<HolidayFormEvent>(Channel.BUFFERED)

    val events: Flow<HolidayFormEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<HolidayFormUiState> =
        combine(sessionManager.state, local, snapshotFlow { title.text.toString() }, ::describe)
            .stateIn(viewModelScope, SharingStarted.Eagerly, describe(sessionManager.state.value, local.value, ""))

    private fun describe(session: SessionState, local: Local, typed: String): HolidayFormUiState {
        val canUse = Access.of(session).allows(HolidayRules.UPDATE)
        val today = time.now().dayAt(CompanyTime.zoneOf(session.user))
        val isTaken = local.day?.toString() in taken
        val failure = HolidayRules.TITLE.check(typed)
        return HolidayFormUiState(
            canUse = canUse,
            day = local.day,
            firstDay = HolidayRules.firstDay(today),
            isPickingDay = local.isPickingDay,
            isDayTaken = isTaken,
            titleError = failure.takeIf { typed.isNotEmpty() || local.titleTouched },
            dayMissing = local.showsAllErrors && local.day == null,
            isSaving = local.isSaving,
            canSave = canUse && !local.isSaving && local.day != null && !isTaken && failure == null,
        )
    }

    init {
        viewModelScope.launch {
            snapshotFlow { title.text.isNotEmpty() }.collect { typed ->
                if (typed && !local.value.titleTouched) local.update { it.copy(titleTouched = true) }
            }
        }
    }

    fun openDayPicker() {
        if (state.value.canUse) local.update { it.copy(isPickingDay = true) }
    }

    fun dismissDayPicker() = local.update { it.copy(isPickingDay = false) }

    /** Keeps the day within the calendar's range, as the Flutter calendar does. */
    fun chooseDay(day: LocalDate) {
        val current = state.value
        val kept = day.coerceIn(current.firstDay, maxOf(current.firstDay, current.lastDay))
        local.update { it.copy(day = kept, isPickingDay = false) }
    }

    /** A tap on "Continue" before the form is finished: the day and the title say what they need. */
    fun showAllErrors() = local.update { it.copy(titleTouched = true, showsAllErrors = true) }

    fun save() {
        if (!state.value.canSave) return
        val day = local.value.day ?: return
        local.update { it.copy(isSaving = true) }
        viewModelScope.launch {
            try {
                repository.addHoliday(title.text.toString().trim(), day)
                changes.markChanged()
                messenger.showSuccess(uiText(R.string.holiday_success))
                eventChannel.trySend(HolidayFormEvent.Saved)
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
        val day: LocalDate? = null,
        val isPickingDay: Boolean = false,
        val titleTouched: Boolean = false,
        val showsAllErrors: Boolean = false,
        val isSaving: Boolean = false,
    )
}
