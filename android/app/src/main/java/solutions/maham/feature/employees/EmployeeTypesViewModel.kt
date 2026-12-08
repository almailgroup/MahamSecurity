package solutions.maham.feature.employees

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.compose.foundation.text.input.setTextAndPlaceCursorAtEnd
import androidx.compose.runtime.snapshotFlow
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.employee.EmployeeFieldError
import solutions.maham.core.employee.EmployeeRules
import solutions.maham.core.employee.EmployeeType
import solutions.maham.core.model.ACTIVE_STATUS
import solutions.maham.core.model.ActiveStatusFilter
import solutions.maham.core.model.INACTIVE_STATUS
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.repository.EmployeeRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.designsystem.component.onSearchSettled
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText

/**
 * The add or rename sheet of a type while it is open.
 *
 * @property type the type being renamed; null for a new one.
 * @property showsAllErrors the button was tapped before the title was right: an empty title says so too.
 */
data class EmployeeTypeForm(val type: EmployeeType? = null, val isSaving: Boolean = false, val showsAllErrors: Boolean = false) {
    val isEditing: Boolean
        get() = type != null
}

/** A question the list asks before it changes a type. */
sealed interface EmployeeTypeQuestion {
    val type: EmployeeType

    data class Toggle(override val type: EmployeeType) : EmployeeTypeQuestion

    data class Delete(override val type: EmployeeType) : EmployeeTypeQuestion
}

/**
 * @property canView a company role needs `employee_type_list`; [canAdd] also `employee_type_add`;
 *   [canUpdate] (rename, switch on or off) `employee_type_update`; [canDelete] `employee_type_delete`.
 * @property titleError the title's problem while it is typed; nothing while it is empty, until the
 *   button asks for it.
 */
data class EmployeeTypesUiState(
    val canView: Boolean = false,
    val canAdd: Boolean = false,
    val canUpdate: Boolean = false,
    val canDelete: Boolean = false,
    val list: PagedList<EmployeeType> = PagedList(),
    val status: ActiveStatusFilter = ActiveStatusFilter.ALL,
    val statusDraft: ActiveStatusFilter? = null,
    val form: EmployeeTypeForm? = null,
    val titleError: EmployeeFieldError? = null,
    val canSave: Boolean = false,
    val question: EmployeeTypeQuestion? = null,
    val isBusy: Boolean = false,
)

/**
 * "Employee Type": the company's employee types, searched and narrowed to active or inactive
 * ones; created, renamed, switched on or off and deleted.
 */
@HiltViewModel
class EmployeeTypesViewModel @Inject constructor(
    private val repository: EmployeeRepository,
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
) : ViewModel() {

    val search = TextFieldState()

    /** The title in the open sheet; letters of any script and spaces, at most 50. */
    val title = TextFieldState()

    private val remembered = sessionManager.filterMemory.forList(EmployeeTypesViewModel::class, ActiveStatusFilter.ALL)

    private val local = MutableStateFlow(Local(status = remembered.initial))

    private val pager = Pager { page, pageSize ->
        // The Flutter list trims and lower-cases what is typed.
        val text = search.text.toString().trim().lowercase().takeIf { it.isNotEmpty() }
        repository.types(page, pageSize, text, local.value.status.isActive)
    }

    val state: StateFlow<EmployeeTypesUiState> = combine(pager.state, sessionManager.state, local, snapshotFlow { title.text.toString() }, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(pager.state.value, sessionManager.state.value, local.value, ""))

    init {
        viewModelScope.launch {
            sessionManager.state.map { Access.of(it).allows(EmployeeRules.TYPE_LIST) }.distinctUntilChanged().collect { allowed ->
                if (allowed) refresh()
            }
        }
        viewModelScope.launch { search.onSearchSettled { if (state.value.canView) pager.refresh() } }
    }

    private fun describe(list: PagedList<EmployeeType>, session: SessionState, local: Local, titleText: String): EmployeeTypesUiState {
        val access = Access.of(session)
        val canView = access.allows(EmployeeRules.TYPE_LIST)
        val form = local.form
        return EmployeeTypesUiState(
            canView = canView,
            canAdd = access.allows(EmployeeRules.TYPE_ADD),
            canUpdate = canView && access.allows(EmployeeRules.TYPE_UPDATE),
            canDelete = canView && access.allows(EmployeeRules.TYPE_DELETE),
            list = list,
            status = local.status,
            statusDraft = local.statusDraft,
            form = form,
            titleError = form?.let {
                EmployeeRules.typeTitleError(titleText) ?: EmployeeFieldError.Required.takeIf { form.showsAllErrors && titleText.isBlank() }
            },
            canSave = form != null && !form.isSaving && EmployeeRules.isValidTypeTitle(titleText),
            question = local.question,
            isBusy = local.isBusy,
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

    // Status filter

    fun openStatusFilter() = local.update { it.copy(statusDraft = it.status) }

    fun chooseStatus(status: ActiveStatusFilter) = local.update { it.copy(statusDraft = status) }

    fun dismissStatusFilter() = local.update { it.copy(statusDraft = null) }

    fun applyStatusFilter() {
        val draft = local.value.statusDraft ?: return
        local.update { it.copy(status = draft, statusDraft = null) }
        remembered.keep(draft)
        refresh()
    }

    fun clearStatusFilter() {
        local.update { it.copy(status = ActiveStatusFilter.ALL, statusDraft = null) }
        remembered.keep(ActiveStatusFilter.ALL)
        refresh()
    }

    /** "Clear" on a list that nothing matches: the filter and the search come out, and the list loads once. */
    fun clearFilterAndSearch() {
        local.update { it.copy(status = ActiveStatusFilter.ALL, statusDraft = null) }
        remembered.keep(ActiveStatusFilter.ALL)
        if (search.text.isNotEmpty()) search.clearText() else refresh()
    }

    // Add and rename

    fun add() {
        if (!state.value.canAdd) return
        open(EmployeeTypeForm(), "")
    }

    fun edit(type: EmployeeType) {
        if (!state.value.canUpdate) return
        open(EmployeeTypeForm(type = type), EmployeeRules.typeTitleInput(type.title.orEmpty()))
    }

    private fun open(form: EmployeeTypeForm, text: String) {
        title.setTextAndPlaceCursorAtEnd(text)
        local.update { it.copy(form = form) }
    }

    fun closeForm() = local.update { if (it.form?.isSaving == true) it else it.copy(form = null) }

    /** A tap on the button before the title is right: its message shows, empty or not, and nothing is sent. */
    fun showFormErrors() = local.update { current -> current.copy(form = current.form?.copy(showsAllErrors = true)) }

    fun saveForm() {
        val form = local.value.form ?: return
        if (!state.value.canSave) return
        val text = title.text.toString().trim()
        local.update { it.copy(form = form.copy(isSaving = true)) }
        viewModelScope.launch {
            try {
                val type = form.type
                if (type == null) {
                    repository.createType(text)
                    messenger.showSuccess(uiText(R.string.employee_type_created_successfully))
                    local.update { it.copy(form = null) }
                    pager.refresh()
                } else {
                    repository.renameType(type, text)
                    messenger.showSuccess(uiText(R.string.employee_type_updated_successfully))
                    local.update { it.copy(form = null) }
                    pager.edit { types -> types.map { if (it.id == type.id) it.copy(title = text) else it } }
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
                local.update { now -> now.copy(form = now.form?.copy(isSaving = false)) }
            }
        }
    }

    // Switch and delete

    fun askToToggle(type: EmployeeType) {
        if (state.value.canUpdate) local.update { it.copy(question = EmployeeTypeQuestion.Toggle(type)) }
    }

    fun askToDelete(type: EmployeeType) {
        if (state.value.canDelete) local.update { it.copy(question = EmployeeTypeQuestion.Delete(type)) }
    }

    fun dismissQuestion() {
        if (!local.value.isBusy) local.update { it.copy(question = null) }
    }

    fun confirmQuestion() {
        val question = local.value.question ?: return
        val id = question.type.id ?: return
        if (local.value.isBusy) return
        local.update { it.copy(isBusy = true) }
        viewModelScope.launch {
            try {
                when (question) {
                    is EmployeeTypeQuestion.Toggle -> {
                        repository.toggleType(id)
                        val flipped = if (question.type.isActiveType) INACTIVE_STATUS else ACTIVE_STATUS
                        pager.edit { types -> types.map { if (it.id == id) it.copy(isActive = flipped) else it } }
                    }
                    is EmployeeTypeQuestion.Delete -> {
                        repository.deleteType(id)
                        pager.edit { types -> types.filterNot { it.id == id } }
                        messenger.showSuccess(uiText(R.string.employee_type_deleted_successfully))
                    }
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isBusy = false, question = null) }
            }
        }
    }

    private data class Local(
        val status: ActiveStatusFilter = ActiveStatusFilter.ALL,
        val statusDraft: ActiveStatusFilter? = null,
        val form: EmployeeTypeForm? = null,
        val question: EmployeeTypeQuestion? = null,
        val isBusy: Boolean = false,
    )
}
