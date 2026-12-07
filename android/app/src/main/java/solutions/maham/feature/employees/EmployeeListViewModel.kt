package solutions.maham.feature.employees

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.compose.runtime.snapshotFlow
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.ZoneId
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
import solutions.maham.core.employee.Employee
import solutions.maham.core.employee.EmployeeAction
import solutions.maham.core.employee.EmployeeChanges
import solutions.maham.core.employee.EmployeeFilters
import solutions.maham.core.employee.EmployeeListRules
import solutions.maham.core.employee.EmployeeRules
import solutions.maham.core.employee.EmployeeSite
import solutions.maham.core.employee.EmployeeType
import solutions.maham.core.employee.SelfieReminderSettings
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.ACTIVE_STATUS
import solutions.maham.core.model.ActiveStatusFilter
import solutions.maham.core.model.INACTIVE_STATUS
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.repository.AccountRepository
import solutions.maham.core.repository.EmployeeRepository
import solutions.maham.core.repository.SelfieReminderRepository
import solutions.maham.core.selfie.SelfieSendBody
import solutions.maham.core.selfie.SelfieSendTarget
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.validation.Validators
import solutions.maham.designsystem.component.onSearchSettled
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText

/** The page of the filter sheet on show. */
enum class EmployeeFilterPage { FORM, SITE, TYPE, STATUS }

/**
 * The filter sheet while it is open.
 *
 * @property showsSiteFilter the company side chooses a site, unless the list is of one site.
 */
data class EmployeeFilterSheet(
    val draft: EmployeeFilters,
    val sites: List<EmployeeSite> = emptyList(),
    val types: List<EmployeeType> = emptyList(),
    val showsSiteFilter: Boolean = false,
    val canClear: Boolean = false,
    val page: EmployeeFilterPage = EmployeeFilterPage.FORM,
    val loading: Boolean = false,
) {
    val siteLabel: String?
        get() = draft.siteId?.let { id -> sites.firstOrNull { it.id == id }?.label }

    val typeTitle: String?
        get() = draft.employeeTypeId?.let { id -> types.firstOrNull { it.id == id }?.displayTitle?.ifEmpty { null } }
}

/** A question the list asks before it does something to an employee. */
data class EmployeeQuestion(val action: EmployeeAction, val employee: Employee)

/** Who gets the new password. */
data class PasswordTarget(val userId: String, val name: String)

/**
 * The steps before another account's password can be changed: two-factor must be on for the
 * signed-in account, and a code from the authenticator app proves who is asking.
 */
data class PasswordGate(val target: PasswordTarget, val needsTwoFactor: Boolean, val isVerifying: Boolean = false)

sealed interface EmployeeListEvent {
    data class OpenDetails(val employeeId: String) : EmployeeListEvent

    data class OpenForm(val employeeId: String?) : EmployeeListEvent

    data class OpenPeerVerification(val employeeId: String, val name: String?) : EmployeeListEvent

    data object OpenTwoFactorSetup : EmployeeListEvent

    data class OpenPasswordReset(val target: PasswordTarget) : EmployeeListEvent
}

/**
 * @property fixedSiteName the site the list is of, when it was opened from a site.
 * @property busyEmployeeId the employee an action runs for.
 */
data class EmployeeListUiState(
    val canView: Boolean = false,
    val canAdd: Boolean = false,
    val canViewDetails: Boolean = false,
    val fixedSiteName: String? = null,
    val list: PagedList<Employee> = PagedList(),
    val filters: EmployeeFilters = EmployeeFilters(),
    val isFilterApplied: Boolean = false,
    val filterSheet: EmployeeFilterSheet? = null,
    val question: EmployeeQuestion? = null,
    val busyEmployeeId: String? = null,
    val passwordGate: PasswordGate? = null,
    val canVerifyCode: Boolean = false,
    val zone: ZoneId = ZoneId.systemDefault(),
    private val access: Access = Access.NONE,
    private val selfieSettings: SelfieReminderSettings? = null,
) {
    fun actions(employee: Employee): List<EmployeeAction> = EmployeeListRules.actions(access, employee, selfieSettings, filters.expiredOnly)
}

/**
 * "Employee List": the employees the account may see, searched and filtered by status, site,
 * type and expired documents, with the actions the account may take on each.
 *
 * @param siteId fixes the list to one site, as a site's details open it.
 */
@HiltViewModel(assistedFactory = EmployeeListViewModel.Factory::class)
class EmployeeListViewModel @AssistedInject constructor(
    @Assisted("siteId") private val siteId: String?,
    @Assisted("siteName") private val siteName: String?,
    private val repository: EmployeeRepository,
    private val selfieReminders: SelfieReminderRepository,
    private val accounts: AccountRepository,
    private val changes: EmployeeChanges,
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
    private val mediaUrls: MediaUrls,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(@Assisted("siteId") siteId: String?, @Assisted("siteName") siteName: String?): EmployeeListViewModel
    }

    val search = TextFieldState()

    /** The code from the authenticator app, before a password is changed. */
    val passwordCode = TextFieldState()

    private val fixedSiteId = siteId?.takeIf { it.isNotEmpty() }

    private val local = MutableStateFlow(Local(filters = EmployeeFilters(siteId = fixedSiteId)))

    private val eventChannel = Channel<EmployeeListEvent>(Channel.BUFFERED)

    val events: Flow<EmployeeListEvent> = eventChannel.receiveAsFlow()

    private val pager = Pager { page, pageSize ->
        // The Flutter list trims and lower-cases what is typed.
        val text = search.text.toString().trim().lowercase().takeIf { it.isNotEmpty() }
        val accountType = sessionManager.state.value.user?.accountType
        repository.employees(page, pageSize, local.value.filters.query(text, accountType))
    }

    val state: StateFlow<EmployeeListUiState> =
        combine(pager.state, sessionManager.state, local, snapshotFlow { passwordCode.text.toString() }, ::describe)
            .stateIn(viewModelScope, SharingStarted.Eagerly, describe(pager.state.value, sessionManager.state.value, local.value, ""))

    init {
        viewModelScope.launch {
            sessionManager.state.map { Access.of(it).allows(EmployeeRules.LIST) }.distinctUntilChanged().collect { allowed ->
                if (allowed) {
                    pager.refresh()
                    loadFilterData()
                }
            }
        }
        viewModelScope.launch { search.onSearchSettled { if (state.value.canView) pager.refresh() } }
        // A change made on the form or the details shows when the list comes back.
        viewModelScope.launch { changes.version.drop(1).collect { refresh() } }
    }

    private fun describe(list: PagedList<Employee>, session: SessionState, local: Local, code: String): EmployeeListUiState {
        val access = Access.of(session)
        val gate = local.passwordGate
        return EmployeeListUiState(
            canView = access.allows(EmployeeRules.LIST),
            canAdd = access.allows(EmployeeRules.ADD),
            canViewDetails = access.allows(EmployeeRules.VIEW),
            fixedSiteName = siteName.filled(),
            list = list,
            filters = local.filters,
            isFilterApplied = local.filters != EmployeeFilters(siteId = fixedSiteId),
            filterSheet = local.sheet,
            question = local.question,
            busyEmployeeId = local.busyEmployeeId,
            passwordGate = gate,
            canVerifyCode = gate != null && !gate.needsTwoFactor && !gate.isVerifying && Validators.authenticatorCode(code) == null,
            zone = CompanyTime.zoneOf(session.user),
            access = access,
            selfieSettings = local.selfieSettings,
        )
    }

    fun pictureUrl(path: String?): String? = mediaUrls.fileUrl(path)

    private val isCompanySide: Boolean
        get() = sessionManager.state.value.user?.accountType?.showsSiteFilterInLists == true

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

    /** The types, the sites and the selfie setting; each is read once it is first needed. */
    private suspend fun loadFilterData() {
        val now = local.value
        if (now.types == null) {
            runCatchingFailure { repository.allTypes(isActive = null) }?.let { found -> local.update { it.copy(types = found) } }
        }
        if (isCompanySide && now.sites == null) {
            runCatchingFailure { repository.sites() }?.let { found -> local.update { it.copy(sites = found) } }
        }
        val accountType = sessionManager.state.value.user?.accountType
        if (EmployeeListRules.readsSelfieSettings(accountType) && now.selfieSettings == null) {
            val skips = EmployeeListRules.selfieSettingsSkipPermission(Access.of(sessionManager.state.value))
            runCatchingFailure { repository.selfieReminderSettings(skips) }?.let { found -> local.update { it.copy(selfieSettings = found) } }
        }
    }

    // A list that could not be read leaves its filter empty, as the Flutter sheet does.
    private suspend fun <T> runCatchingFailure(block: suspend () -> T): T? = try {
        block()
    } catch (cancelled: CancellationException) {
        throw cancelled
    } catch (_: Exception) {
        null
    }

    // Filter

    fun openFilter() {
        if (!state.value.canView) return
        val showsSite = fixedSiteId == null && isCompanySide
        local.update { now ->
            now.copy(sheet = EmployeeFilterSheet(draft = now.filters, showsSiteFilter = showsSite, canClear = state.value.isFilterApplied, loading = true))
        }
        viewModelScope.launch {
            loadFilterData()
            local.update { now ->
                val sheet = now.sheet ?: return@update now
                now.copy(sheet = sheet.copy(sites = now.sites.orEmpty(), types = now.types.orEmpty(), loading = false))
            }
        }
    }

    fun dismissFilter() = local.update { it.copy(sheet = null) }

    fun showFilterPage(page: EmployeeFilterPage) = editSheet { it.copy(page = page) }

    fun setExpiredOnly(expiredOnly: Boolean) = editSheet { it.copy(draft = it.draft.copy(expiredOnly = expiredOnly)) }

    fun chooseSite(site: EmployeeSite?) = editDraft { it.copy(siteId = site?.id) }

    fun chooseType(type: EmployeeType?) = editDraft { it.copy(employeeTypeId = type?.id) }

    fun chooseStatus(status: ActiveStatusFilter) = editDraft { it.copy(status = status) }

    private fun editDraft(change: (EmployeeFilters) -> EmployeeFilters) =
        editSheet { it.copy(draft = change(it.draft), page = EmployeeFilterPage.FORM) }

    private fun editSheet(change: (EmployeeFilterSheet) -> EmployeeFilterSheet) =
        local.update { now -> now.sheet?.let { now.copy(sheet = change(it)) } ?: now }

    fun applyFilter() {
        val sheet = local.value.sheet ?: return
        val chosen = if (sheet.showsSiteFilter) sheet.draft else sheet.draft.copy(siteId = fixedSiteId)
        local.update { it.copy(filters = chosen, sheet = null) }
        refresh()
    }

    fun clearFilter() {
        local.update { it.copy(filters = EmployeeFilters(siteId = fixedSiteId), sheet = null) }
        refresh()
    }

    // Opening

    fun add() {
        if (state.value.canAdd) eventChannel.trySend(EmployeeListEvent.OpenForm(null))
    }

    fun open(employee: Employee) {
        val id = employee.id ?: return
        if (state.value.canViewDetails) eventChannel.trySend(EmployeeListEvent.OpenDetails(id))
    }

    /** A button of a card: the ones that change something ask first. */
    fun act(employee: Employee, action: EmployeeAction) {
        val id = employee.id ?: return
        if (action !in state.value.actions(employee) || local.value.busyEmployeeId != null) return
        when (action) {
            EmployeeAction.PEER_VERIFICATION -> eventChannel.trySend(EmployeeListEvent.OpenPeerVerification(id, employee.name.filled()))
            EmployeeAction.EDIT -> eventChannel.trySend(EmployeeListEvent.OpenForm(id))
            EmployeeAction.CHANGE_PASSWORD -> beginPasswordChange(PasswordTarget(id, employee.name.orEmpty()))
            EmployeeAction.SELFIE_REMINDER,
            EmployeeAction.DOCUMENT_NOTIFICATION,
            EmployeeAction.TOGGLE_STATUS,
            EmployeeAction.DELETE,
            -> local.update { it.copy(question = EmployeeQuestion(action, employee)) }
        }
    }

    fun dismissQuestion() {
        if (local.value.busyEmployeeId == null) local.update { it.copy(question = null) }
    }

    fun confirmQuestion() {
        val question = local.value.question ?: return
        val employee = question.employee
        val id = employee.id ?: return
        if (local.value.busyEmployeeId != null) return
        local.update { it.copy(busyEmployeeId = id) }
        viewModelScope.launch {
            try {
                when (question.action) {
                    EmployeeAction.SELFIE_REMINDER -> {
                        SelfieSendBody.of(SelfieSendTarget.GUARD, id, emptyList(), emptyList())?.let { selfieReminders.send(it) }
                        messenger.showSuccess(uiText(R.string.selfie_reminder_sent_to, employee.name.orEmpty()))
                    }
                    EmployeeAction.DOCUMENT_NOTIFICATION -> {
                        repository.sendDocumentNotification(id)
                        messenger.showSuccess(uiText(R.string.notification_sent_successfully))
                    }
                    EmployeeAction.TOGGLE_STATUS -> {
                        repository.toggleStatus(id)
                        val flipped = if (employee.isActiveEmployee) INACTIVE_STATUS else ACTIVE_STATUS
                        pager.edit { rows -> rows.map { if (it.id == id) it.copy(isActive = flipped) else it } }
                    }
                    EmployeeAction.DELETE -> {
                        repository.delete(id)
                        pager.edit { rows -> rows.filterNot { it.id == id } }
                        messenger.showSuccess(uiText(R.string.employee_deleted_successfully))
                    }
                    EmployeeAction.PEER_VERIFICATION, EmployeeAction.EDIT, EmployeeAction.CHANGE_PASSWORD -> Unit
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(busyEmployeeId = null, question = null) }
            }
        }
    }

    // Password

    private fun beginPasswordChange(target: PasswordTarget) {
        if (local.value.passwordGate != null) return
        passwordCode.clearText()
        val hasTwoFactor = sessionManager.state.value.user?.isTwoFactorEnabled == true
        local.update { it.copy(passwordGate = PasswordGate(target, needsTwoFactor = !hasTwoFactor)) }
    }

    fun openTwoFactorSetup() {
        if (local.value.passwordGate?.needsTwoFactor != true) return
        local.update { it.copy(passwordGate = null) }
        eventChannel.trySend(EmployeeListEvent.OpenTwoFactorSetup)
    }

    fun cancelPasswordChange() {
        if (local.value.passwordGate?.isVerifying == true) return
        passwordCode.clearText()
        local.update { it.copy(passwordGate = null) }
    }

    fun verifyCode() {
        val gate = local.value.passwordGate ?: return
        if (!state.value.canVerifyCode) return
        val code = Validators.normalizedAuthenticatorCode(passwordCode.text.toString())
        local.update { it.copy(passwordGate = gate.copy(isVerifying = true)) }
        viewModelScope.launch {
            try {
                accounts.verifyTwoFactorCode(code)
                passwordCode.clearText()
                local.update { it.copy(passwordGate = null) }
                eventChannel.trySend(EmployeeListEvent.OpenPasswordReset(gate.target))
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                // A refused code ends the flow, as in the Flutter app; the button starts it again.
                messenger.showError(failure)
                passwordCode.clearText()
                local.update { it.copy(passwordGate = null) }
            }
        }
    }

    private data class Local(
        val filters: EmployeeFilters,
        val sheet: EmployeeFilterSheet? = null,
        val types: List<EmployeeType>? = null,
        val sites: List<EmployeeSite>? = null,
        val selfieSettings: SelfieReminderSettings? = null,
        val question: EmployeeQuestion? = null,
        val busyEmployeeId: String? = null,
        val passwordGate: PasswordGate? = null,
    )
}
