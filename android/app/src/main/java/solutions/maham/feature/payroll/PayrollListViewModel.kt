package solutions.maham.feature.payroll

import androidx.compose.foundation.text.input.TextFieldState
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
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
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.PayrollBankDetails
import solutions.maham.core.model.PayrollSetting
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.payroll.PayrollRecords
import solutions.maham.core.payroll.PayrollRights
import solutions.maham.core.payroll.PayrollSettingForm
import solutions.maham.core.repository.PayrollRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.task.TaskWorkforce
import solutions.maham.designsystem.component.onSearchSettled

/** What a row of the payroll list offers, in the Flutter card's order. */
enum class PayrollRowAction { BANK_DETAILS, HISTORY, EDIT, PAYSLIPS }

/** @property bankDetails the details the bank dialog shows; null while it is closed. */
data class PayrollListUiState(
    val rights: PayrollRights = PayrollRights(),
    val workforce: TaskWorkforce = TaskWorkforce.EMPLOYEES,
    val list: PagedList<PayrollSetting> = PagedList(),
    val bankDetails: PayrollBankDetails? = null,
) {
    /** What a card offers. Bank details open only when the person has some. */
    fun actions(setting: PayrollSetting): List<PayrollRowAction> = buildList {
        if (setting.bank != null) add(PayrollRowAction.BANK_DETAILS)
        val hasPerson = !setting.personId.isNullOrEmpty()
        if (rights.canSeeHistory && hasPerson) add(PayrollRowAction.HISTORY)
        if (rights.canUpdate && PayrollSettingForm.isEditable(setting)) add(PayrollRowAction.EDIT)
        if (rights.canSeePayslips && hasPerson) add(PayrollRowAction.PAYSLIPS)
    }
}

sealed interface PayrollListEvent {
    data class OpenHistory(val personId: String) : PayrollListEvent

    data class Edit(val settingId: String, val workforce: TaskWorkforce) : PayrollListEvent

    data class OpenPayslips(val personId: String, val workforce: TaskWorkforce) : PayrollListEvent

    data class ManagePayslips(val workforce: TaskWorkforce) : PayrollListEvent
}

/**
 * "Payroll List" (Flutter `PayrollListScreen`): the wage and bank settings of the company's
 * employees or site supervisors, searched by name. A card opens the person's bank details,
 * wage history, the wage form and their payslips; the top bar opens the month dashboard.
 */
@HiltViewModel
class PayrollListViewModel @Inject constructor(
    private val repository: PayrollRepository,
    private val records: PayrollRecords,
    private val sessionManager: SessionManager,
    private val mediaUrls: MediaUrls,
) : ViewModel() {

    val search = TextFieldState()

    private val local = MutableStateFlow(Local())

    private val pager = Pager { page, size ->
        // The Flutter list trims and lower-cases what is typed.
        val query = search.text.toString().trim().lowercase().takeIf { it.isNotEmpty() }
        repository.settings(page, size, local.value.workforce, query)
    }

    private val eventChannel = Channel<PayrollListEvent>(Channel.BUFFERED)

    val events: Flow<PayrollListEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<PayrollListUiState> = combine(pager.state, sessionManager.state, local) { list, session, local ->
        PayrollListUiState(rights = PayrollRights.of(Access.of(session)), workforce = local.workforce, list = list, bankDetails = local.bank)
    }.stateIn(viewModelScope, SharingStarted.Eagerly, PayrollListUiState(rights = rights()))

    init {
        viewModelScope.launch {
            sessionManager.state.map { PayrollRights.of(Access.of(it)).canList }.distinctUntilChanged().collect { allowed ->
                if (allowed) pager.refresh()
            }
        }
        viewModelScope.launch { search.onSearchSettled { refresh() } }
        // Wages saved on the form, or bank details changed under the dashboard, show at once.
        viewModelScope.launch { records.version.drop(1).collect { refresh() } }
    }

    private fun rights() = PayrollRights.of(Access.of(sessionManager.state.value))

    fun imageUrl(path: String?): String? = mediaUrls.url(path?.trim())

    fun refresh() {
        if (!rights().canList) return
        viewModelScope.launch { pager.refresh() }
    }

    fun loadMore() {
        viewModelScope.launch { pager.loadMore() }
    }

    fun retry() {
        viewModelScope.launch { pager.retry() }
    }

    fun selectWorkforce(workforce: TaskWorkforce) {
        if (local.value.workforce == workforce) return
        local.update { it.copy(workforce = workforce) }
        refresh()
    }

    fun perform(action: PayrollRowAction, setting: PayrollSetting) {
        val state = state.value
        if (action !in state.actions(setting)) return
        val personId = setting.personId.orEmpty()
        when (action) {
            PayrollRowAction.BANK_DETAILS -> local.update { it.copy(bank = setting.bank) }
            PayrollRowAction.HISTORY -> eventChannel.trySend(PayrollListEvent.OpenHistory(personId))
            PayrollRowAction.EDIT -> {
                val id = setting.id ?: return
                // An old record without its own type belongs to the tab it is listed under.
                records.remember(if (setting.employeeUserType == null) setting.copy(employeeUserType = state.workforce.userType) else setting)
                eventChannel.trySend(PayrollListEvent.Edit(id, state.workforce))
            }
            PayrollRowAction.PAYSLIPS -> eventChannel.trySend(PayrollListEvent.OpenPayslips(personId, state.workforce))
        }
    }

    fun dismissBankDetails() = local.update { it.copy(bank = null) }

    fun manage() {
        val state = state.value
        if (state.rights.canManage) eventChannel.trySend(PayrollListEvent.ManagePayslips(state.workforce))
    }

    private data class Local(val workforce: TaskWorkforce = TaskWorkforce.EMPLOYEES, val bank: PayrollBankDetails? = null)
}
