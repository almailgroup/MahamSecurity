package solutions.maham.feature.payroll

import androidx.annotation.StringRes
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.setTextAndPlaceCursorAtEnd
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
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
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.PayrollPerson
import solutions.maham.core.model.PayrollSalaryData
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.payroll.PayrollAccess
import solutions.maham.core.payroll.PayrollAmountText
import solutions.maham.core.payroll.PayrollBankField
import solutions.maham.core.payroll.PayrollBankUpdate
import solutions.maham.core.payroll.PayrollBonusRules
import solutions.maham.core.payroll.PayrollBonusUpdate
import solutions.maham.core.payroll.PayrollMonth
import solutions.maham.core.payroll.PayrollRecords
import solutions.maham.core.repository.PayrollRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.designsystem.component.onSearchSettled
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText

/** What the bank and bonus editors show of their list. */
data class PayrollPeopleUiState(
    val canUse: Boolean = false,
    val period: PayrollMonth,
    val list: PagedList<PayrollPerson> = PagedList(),
    val selectedIds: Set<String> = emptySet(),
    val isSaving: Boolean = false,
) {
    private val selectableIds: List<String>
        get() = list.items.filter { !it.isPayslipReleased }.mapNotNull { it.id }

    val canSelectAll: Boolean
        get() = selectableIds.isNotEmpty()

    val isAllSelected: Boolean
        get() = selectableIds.let { ids -> ids.isNotEmpty() && ids.all { it in selectedIds } }

    val canSave: Boolean
        get() = canUse && !isSaving && selectedIds.isNotEmpty()
}

/**
 * What the month's bank and bonus editors (Flutter `BankBonusOvertimeScreen`) share: the
 * month's people (`payroll/guard-list`) searched by name, and the people chosen to be edited.
 * Only people whose payslip is not released yet can be chosen; choosing one starts their
 * [D]raft from what they have, and leaving them throws it away.
 */
abstract class PayrollPeopleEditorViewModel<D>(
    protected val period: PayrollMonth,
    repository: PayrollRepository,
    protected val records: PayrollRecords,
    private val sessionManager: SessionManager,
    private val mediaUrls: MediaUrls,
    protected val messenger: AppMessenger,
) : ViewModel() {

    val search = TextFieldState()

    protected val pager = Pager { page, size ->
        repository.people(page, size, period.month, period.year, period.workforce, search.text.toString().trim().takeIf { it.isNotEmpty() })
    }

    protected val selection = MutableStateFlow<Set<String>>(emptySet())

    protected val saving = MutableStateFlow(false)

    /** The drafts of the chosen people, by person id. */
    protected val drafts = HashMap<String, D>()

    private val scrollChannel = Channel<String>(Channel.BUFFERED)

    /** A person's row to bring into view, such as the first with a mistake. */
    val scrollRequests: Flow<String> = scrollChannel.receiveAsFlow()

    val people: StateFlow<PayrollPeopleUiState> = combine(pager.state, sessionManager.state, selection, saving) { list, session, selected, saving ->
        PayrollPeopleUiState(Access.of(session).allows(PayrollAccess.MANAGE), period, list, selected, saving)
    }.stateIn(viewModelScope, SharingStarted.Eagerly, PayrollPeopleUiState(period = period))

    init {
        viewModelScope.launch {
            search.onSearchSettled {
                pager.refresh()
                onReloaded()
            }
        }
    }

    /** Each editor calls this once its own state is set up, as [onReloaded] may use it. */
    protected fun start() = refresh()

    protected fun canUse() = Access.of(sessionManager.state.value).allows(PayrollAccess.MANAGE)

    fun imageUrl(path: String?): String? = mediaUrls.url(path?.trim())

    fun refresh() {
        if (!canUse()) return
        viewModelScope.launch {
            pager.refresh()
            onReloaded()
        }
    }

    fun loadMore() {
        viewModelScope.launch { pager.loadMore() }
    }

    fun retry() {
        viewModelScope.launch { pager.retry() }
    }

    /** Called after the list was loaded again from its first page. */
    protected open fun onReloaded() = Unit

    protected abstract fun newDraft(person: PayrollPerson): D

    protected open fun onDeselected(id: String) = Unit

    fun draft(person: PayrollPerson): D? = person.id?.let { drafts[it] }

    fun toggle(person: PayrollPerson) {
        val id = person.id ?: return
        if (person.isPayslipReleased) return
        if (id in selection.value) deselect(id) else select(person)
    }

    fun toggleAll() {
        val state = people.value
        val rows = state.list.items.filter { !it.isPayslipReleased && it.id != null }
        if (state.isAllSelected) rows.forEach { deselect(it.id!!) } else rows.forEach(::select)
    }

    private fun select(person: PayrollPerson) {
        val id = person.id ?: return
        drafts.getOrPut(id) { newDraft(person) }
        selection.update { it + id }
    }

    private fun deselect(id: String) {
        drafts.remove(id)
        selection.update { it - id }
        onDeselected(id)
    }

    /** The chosen people in list order, then those the current search hides. */
    protected fun chosenInOrder(): List<String> {
        val selected = selection.value
        val listed = pager.state.value.items.mapNotNull { it.id }
        return listed.filter { it in selected } + (selected - listed.toSet()).sorted()
    }

    protected fun scrollTo(id: String) {
        scrollChannel.trySend(id)
    }

    protected fun isListed(id: String): Boolean = pager.state.value.items.any { it.id == id }

    protected fun setSearch(text: String) = search.setTextAndPlaceCursorAtEnd(text)

    /** Saves the chosen people with [send]; on success the drafts go and the list is read again. */
    protected fun launchSave(@StringRes successMessage: Int, send: suspend () -> Unit) {
        saving.value = true
        viewModelScope.launch {
            try {
                send()
                drafts.clear()
                selection.value = emptySet()
                afterSaved()
                messenger.showSuccess(uiText(successMessage))
                records.markChanged()
                pager.refresh()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                saving.value = false
            }
        }
    }

    protected open fun afterSaved() = Unit

    /**
     * Whether a chosen row would be refused on save. It reads the typed texts, so a composition
     * that asks follows the typing.
     */
    abstract val hasMistakes: Boolean

    /** Marks the chosen rows with a mistake and brings the first into view, as a tap on "Save" before they are right does. */
    abstract fun showMistakes()
}

/** One chosen person's bank details as typed. */
class PayrollBankDraft internal constructor(bank: Map<PayrollBankField, String>) {
    val fields: Map<PayrollBankField, TextFieldState> = PayrollBankField.entries.associateWith { TextFieldState(bank[it].orEmpty()) }

    internal fun text(field: PayrollBankField): String = fields.getValue(field).text.toString()

    internal val hasError: Boolean
        get() = PayrollBankField.entries.any { it.error(text(it)) != null }
}

/**
 * "Bank Details" of a payroll month: the month's people with their bank account. The chosen
 * people's details are checked together on save; the first row with a mistake is brought into
 * view and nothing is sent until every chosen row is right.
 */
@HiltViewModel(assistedFactory = PayrollBankDetailsViewModel.Factory::class)
class PayrollBankDetailsViewModel @AssistedInject constructor(
    @Assisted route: PayrollBankDetailsRoute,
    private val repository: PayrollRepository,
    records: PayrollRecords,
    sessionManager: SessionManager,
    mediaUrls: MediaUrls,
    messenger: AppMessenger,
) : PayrollPeopleEditorViewModel<PayrollBankDraft>(
    payrollMonth(route.month, route.year, route.userType),
    repository,
    records,
    sessionManager,
    mediaUrls,
    messenger,
) {

    @AssistedFactory
    interface Factory {
        fun create(route: PayrollBankDetailsRoute): PayrollBankDetailsViewModel
    }

    private val checked = MutableStateFlow<Set<String>>(emptySet())

    /** The rows whose mistakes show: those a save found wrong, kept up to date while typing. */
    val checkedIds: StateFlow<Set<String>> = checked

    override fun newDraft(person: PayrollPerson): PayrollBankDraft {
        val bank = person.bank
        return PayrollBankDraft(
            mapOf(
                PayrollBankField.ACCOUNT_HOLDER_NAME to bank?.accountHolderName.orEmpty().trim(),
                PayrollBankField.ACCOUNT_NUMBER to bank?.accountNumber.orEmpty().trim(),
                PayrollBankField.BANK_NAME to bank?.bankName.orEmpty().trim(),
                PayrollBankField.SWIFT_CODE to bank?.swiftCode.orEmpty().trim(),
            ),
        )
    }

    init {
        start()
    }

    override fun onDeselected(id: String) = checked.update { it - id }

    override fun afterSaved() {
        checked.value = emptySet()
    }

    private fun invalidRows(): List<String> = chosenInOrder().filter { drafts[it]?.hasError == true }

    override val hasMistakes: Boolean
        get() = selection.value.any { drafts[it]?.hasError == true }

    override fun showMistakes() {
        val invalid = invalidRows()
        if (invalid.isEmpty()) return
        checked.value = invalid.toSet()
        scrollTo(invalid.first())
    }

    fun save() {
        if (!people.value.canSave) return
        if (hasMistakes) {
            showMistakes()
            return
        }
        val ordered = chosenInOrder()
        val updates = ordered.mapNotNull { id ->
            val draft = drafts[id] ?: return@mapNotNull null
            PayrollBankUpdate(
                personId = id,
                accountNumber = draft.text(PayrollBankField.ACCOUNT_NUMBER).trim(),
                accountHolderName = draft.text(PayrollBankField.ACCOUNT_HOLDER_NAME).trim(),
                bankName = draft.text(PayrollBankField.BANK_NAME).trim(),
                swiftCode = draft.text(PayrollBankField.SWIFT_CODE).trim(),
            )
        }
        launchSave(R.string.bank_details_updated_successfully) { repository.updateBankDetails(period.month, period.year, updates) }
    }
}

/** One chosen person's bonus and note as typed, with what they had. */
class PayrollBonusDraft internal constructor(person: PayrollPerson) {
    val bonus = TextFieldState(PayrollAmountText.editable(person.salary?.bonus))
    val note = TextFieldState(person.salary?.bonusNote.orEmpty().take(PayrollBonusRules.NOTE_MAX_LENGTH))
    internal val original: PayrollSalaryData? = person.salary
    internal val name: String = person.name?.trim().orEmpty()
    internal val email: String = person.email?.trim().orEmpty()

    /** Whether the bonus as typed goes with a note. */
    val hasNote: Boolean
        get() = PayrollBonusRules.hasNote(PayrollAmountText.parse(bonus.text.toString()), note.text.toString())
}

/** A chosen person whose bonus has no note, as the list of mistakes names them. */
data class PayrollBonusIssue(val id: String, val name: String, val email: String)

data class PayrollBonusUiState(
    val issues: List<PayrollBonusIssue> = emptyList(),
    val noteErrorIds: Set<String> = emptySet(),
    val highlightedId: String? = null,
)

/**
 * "Bonus and Penalty Deductions" of a payroll month: the month's people with their bonus, its
 * note, their penalties and the pay that follows. Only changed bonuses are sent, each with the
 * penalties as they were. A bonus without a note lists the people concerned; each name brings
 * that row into view, searching for a person the current search hides.
 */
@HiltViewModel(assistedFactory = PayrollBonusesViewModel.Factory::class)
class PayrollBonusesViewModel @AssistedInject constructor(
    @Assisted route: PayrollBonusesRoute,
    private val repository: PayrollRepository,
    records: PayrollRecords,
    sessionManager: SessionManager,
    mediaUrls: MediaUrls,
    messenger: AppMessenger,
) : PayrollPeopleEditorViewModel<PayrollBonusDraft>(
    payrollMonth(route.month, route.year, route.userType),
    repository,
    records,
    sessionManager,
    mediaUrls,
    messenger,
) {

    @AssistedFactory
    interface Factory {
        fun create(route: PayrollBonusesRoute): PayrollBonusesViewModel
    }

    private val local = MutableStateFlow(PayrollBonusUiState())

    val bonusState: StateFlow<PayrollBonusUiState> = local

    /** A person the search was asked to find, brought into view once the list shows them. */
    private var pendingFocusId: String? = null

    init {
        start()
    }

    override fun newDraft(person: PayrollPerson) = PayrollBonusDraft(person)

    override fun onDeselected(id: String) = clearIssue(id)

    override fun afterSaved() {
        local.value = PayrollBonusUiState()
        pendingFocusId = null
    }

    override fun onReloaded() {
        val id = pendingFocusId ?: return
        if (!isListed(id)) return
        pendingFocusId = null
        local.update { it.copy(highlightedId = id) }
        scrollTo(id)
    }

    /** Whether the person's note mistake shows: a save found it and the note still does not go with the bonus. */
    fun showsNoteError(person: PayrollPerson): Boolean {
        val id = person.id ?: return false
        return id in local.value.noteErrorIds && drafts[id]?.hasNote == false
    }

    /** The people still without a note; one fixed while typing leaves the list. */
    fun openIssues(issues: List<PayrollBonusIssue>): List<PayrollBonusIssue> = issues.filter { drafts[it.id]?.hasNote == false }

    /** Brings a person with a mistake into view; one the search hides is searched for by email, or by name without one. */
    fun focus(issue: PayrollBonusIssue) {
        local.update { it.copy(highlightedId = issue.id) }
        if (isListed(issue.id)) {
            scrollTo(issue.id)
            return
        }
        pendingFocusId = issue.id
        setSearch(issue.email.ifEmpty { issue.name })
    }

    fun dismissIssues() = local.update { it.copy(issues = emptyList(), highlightedId = null) }

    private fun clearIssue(id: String) = local.update { state ->
        state.copy(
            noteErrorIds = state.noteErrorIds - id,
            issues = state.issues.filterNot { it.id == id },
            highlightedId = state.highlightedId.takeUnless { it == id },
        )
    }

    /** The changed bonuses of the chosen people, in list order. */
    private fun changes(ids: Collection<String> = chosenInOrder()): List<PayrollBonusUpdate> = ids.mapNotNull { id ->
        val draft = drafts[id] ?: return@mapNotNull null
        PayrollBonusRules.change(id, draft.bonus.text.toString(), draft.note.text.toString(), draft.original)
    }

    private fun PayrollBonusUpdate.lacksNote(): Boolean = !PayrollBonusRules.hasNote(bonus, bonusNote)

    override val hasMistakes: Boolean
        get() = changes(selection.value).any { it.lacksNote() }

    /** Lists the people whose bonus has no note and brings the first into view. */
    override fun showMistakes() {
        val issues = changes().filter { it.lacksNote() }.map { change ->
            val draft = drafts[change.personId]
            PayrollBonusIssue(change.personId, draft?.name?.ifEmpty { null } ?: change.personId, draft?.email.orEmpty())
        }
        if (issues.isEmpty()) return
        local.value = PayrollBonusUiState(issues = issues, noteErrorIds = issues.map { it.id }.toSet())
        focus(issues.first())
    }

    fun save() {
        if (!people.value.canSave) return
        val changes = changes()
        if (changes.isEmpty()) {
            messenger.show(uiText(R.string.nothing_changed), MessageKind.INFO)
            return
        }
        if (changes.any { it.lacksNote() }) {
            showMistakes()
            return
        }
        launchSave(R.string.bonus_updated_successfully) { repository.updateBonuses(period.month, period.year, changes) }
    }
}
