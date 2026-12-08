package solutions.maham.feature.payroll

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.ZoneId
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.core.model.PayrollHistory
import solutions.maham.core.model.PayrollRevision
import solutions.maham.core.repository.PayrollRepository
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.designsystem.message.AppMessenger

sealed interface PayrollHistoryContent {
    data object Loading : PayrollHistoryContent

    data class Failed(val error: Throwable) : PayrollHistoryContent

    data class Loaded(val history: PayrollHistory) : PayrollHistoryContent
}

/** One wage revision as its card shows it; the one in force is marked "Current Salary". */
data class PayrollRevisionCard(val revision: PayrollRevision, val isCurrent: Boolean)

data class PayrollHistoryUiState(
    val content: PayrollHistoryContent = PayrollHistoryContent.Loading,
    val zone: ZoneId = ZoneId.systemDefault(),
    val isRefreshing: Boolean = false,
) {
    /** The server marks the revision in force; an older answer without the mark has it first. */
    val cards: List<PayrollRevisionCard>
        get() = (content as? PayrollHistoryContent.Loaded)?.history?.revisions.orEmpty().mapIndexed { index, revision ->
            PayrollRevisionCard(revision, isCurrent = revision.isCurrent ?: (index == 0))
        }
}

/**
 * "Payroll History" (Flutter `PayrollGuardDetailsScreen`): the person and the timeline of their
 * wage revisions. Opened from the payroll list and from an employee's details, which shows it to
 * every viewer, as the Flutter screen does.
 */
@HiltViewModel(assistedFactory = PayrollHistoryViewModel.Factory::class)
class PayrollHistoryViewModel @AssistedInject constructor(
    @Assisted private val personId: String,
    private val repository: PayrollRepository,
    sessionManager: SessionManager,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(personId: String): PayrollHistoryViewModel
    }

    private val local = MutableStateFlow(Local())

    val state: StateFlow<PayrollHistoryUiState> = combine(local, sessionManager.state) { local, session ->
        PayrollHistoryUiState(content = local.content, zone = CompanyTime.zoneOf(session.user), isRefreshing = local.isRefreshing)
    }.stateIn(viewModelScope, SharingStarted.Eagerly, PayrollHistoryUiState())

    init {
        load()
    }

    fun retry() = load()

    /** Pull to refresh keeps the timeline on screen while it loads again. */
    fun refresh() {
        if (local.value.content !is PayrollHistoryContent.Loaded) return load()
        local.update { it.copy(isRefreshing = true) }
        viewModelScope.launch { fetch() }
    }

    private fun load() {
        local.update { it.copy(content = PayrollHistoryContent.Loading) }
        viewModelScope.launch { fetch() }
    }

    private suspend fun fetch() {
        val content = try {
            PayrollHistoryContent.Loaded(repository.history(personId))
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (failure: Exception) {
            val shown = local.value.content
            if (shown is PayrollHistoryContent.Loaded) {
                messenger.showError(failure)
                shown
            } else {
                PayrollHistoryContent.Failed(failure)
            }
        }
        local.update { Local(content = content) }
    }

    private data class Local(val content: PayrollHistoryContent = PayrollHistoryContent.Loading, val isRefreshing: Boolean = false)
}
