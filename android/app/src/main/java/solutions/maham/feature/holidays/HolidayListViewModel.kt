package solutions.maham.feature.holidays

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.ZoneId
import javax.inject.Inject
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.holiday.HolidayChanges
import solutions.maham.core.holiday.HolidayRules
import solutions.maham.core.model.Holiday
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.repository.HolidayRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText

sealed interface HolidayListEvent {
    /** "Add Holiday", with the days already taken by the holidays loaded so far. */
    data class OpenForm(val takenDays: List<String>) : HolidayListEvent
}

/**
 * @property zone the company's zone, in which each holiday's day is shown.
 * @property question the holiday the user asked to delete, waiting for the answer.
 * @property busyHolidayId the holiday being removed.
 */
data class HolidayListUiState(
    val canView: Boolean = false,
    val canChange: Boolean = false,
    val zone: ZoneId = ZoneId.systemDefault(),
    val list: PagedList<Holiday> = PagedList(),
    val question: Holiday? = null,
    val busyHolidayId: String? = null,
)

/**
 * "Holiday List" under Settings (Flutter `HolidayListView`): the company's holidays, latest
 * first, each with its delete button for whoever may change them, and "Add Holiday".
 */
@HiltViewModel
class HolidayListViewModel @Inject constructor(
    private val repository: HolidayRepository,
    private val changes: HolidayChanges,
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
) : ViewModel() {

    private val local = MutableStateFlow(Local())

    private val eventChannel = Channel<HolidayListEvent>(Channel.BUFFERED)

    val events: Flow<HolidayListEvent> = eventChannel.receiveAsFlow()

    private val pager = Pager { page, pageSize -> repository.holidays(page, pageSize) }

    val state: StateFlow<HolidayListUiState> =
        combine(pager.state, sessionManager.state, local, ::describe)
            .stateIn(viewModelScope, SharingStarted.Eagerly, describe(pager.state.value, sessionManager.state.value, local.value))

    init {
        viewModelScope.launch {
            sessionManager.state.map { Access.of(it).allows(HolidayRules.VIEW) }.distinctUntilChanged().collect { allowed ->
                if (allowed) pager.refresh()
            }
        }
        // A holiday added on the form shows when the list comes back.
        viewModelScope.launch { changes.version.drop(1).collect { refresh() } }
    }

    private fun describe(list: PagedList<Holiday>, session: SessionState, local: Local): HolidayListUiState {
        val access = Access.of(session)
        return HolidayListUiState(
            canView = access.allows(HolidayRules.VIEW),
            canChange = access.allows(HolidayRules.UPDATE),
            zone = CompanyTime.zoneOf(session.user),
            list = list,
            question = local.question,
            busyHolidayId = local.busyHolidayId,
        )
    }

    fun refresh() {
        if (!state.value.canView) return
        viewModelScope.launch { pager.refresh() }
    }

    fun loadMore() {
        viewModelScope.launch { pager.loadMore() }
    }

    fun retry() {
        viewModelScope.launch { pager.retry() }
    }

    /** Opens the form with the days of the holidays loaded so far, as the Flutter list passes them. */
    fun add() {
        val current = state.value
        if (!current.canChange) return
        val taken = current.list.items.mapNotNull { holiday -> holiday.date?.dayAt(current.zone)?.toString() }.distinct()
        eventChannel.trySend(HolidayListEvent.OpenForm(taken))
    }

    fun askDelete(holiday: Holiday) {
        if (state.value.canChange && holiday.id != null && local.value.busyHolidayId == null) {
            local.update { it.copy(question = holiday) }
        }
    }

    fun dismissQuestion() {
        if (local.value.busyHolidayId == null) local.update { it.copy(question = null) }
    }

    fun confirmDelete() {
        val id = local.value.question?.id ?: return
        if (local.value.busyHolidayId != null) return
        local.update { it.copy(busyHolidayId = id) }
        viewModelScope.launch {
            try {
                repository.deleteHoliday(id)
                pager.edit { rows -> rows.filterNot { it.id == id } }
                messenger.showSuccess(uiText(R.string.holiday_deleted_successfully))
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(busyHolidayId = null, question = null) }
            }
        }
    }

    private data class Local(val question: Holiday? = null, val busyHolidayId: String? = null)
}
