package solutions.maham.feature.instructions

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.runtime.snapshotFlow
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
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.employee.EmployeeSite
import solutions.maham.core.instruction.Instruction
import solutions.maham.core.instruction.InstructionChanges
import solutions.maham.core.instruction.InstructionDraft
import solutions.maham.core.instruction.InstructionRules
import solutions.maham.core.instruction.InstructionText
import solutions.maham.core.repository.EmployeeRepository
import solutions.maham.core.repository.InstructionRepository
import solutions.maham.core.richtext.RichText
import solutions.maham.core.richtext.RichTextHtml
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.shifting.ShiftingPrerequisite
import solutions.maham.core.task.TaskTextError
import solutions.maham.core.task.TaskTextRule
import solutions.maham.designsystem.component.RichTextFieldState
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText

/**
 * @property titleError shown once the title was changed, or once a tap on the unfinished form
 *   asked for every message.
 * @property descriptionError the same for the text; measured on its plain text.
 * @property siteMissing no site is chosen, shown once a tap asked for it.
 * @property missing what has to exist first; null until the sites were read.
 */
data class InstructionFormUiState(
    val isEditing: Boolean = false,
    val canUse: Boolean = false,
    val loading: Boolean = false,
    val loadError: Throwable? = null,
    val isLoaded: Boolean = false,
    val sites: List<EmployeeSite> = emptyList(),
    val siteId: String? = null,
    val siteTitle: String? = null,
    val choosingSite: Boolean = false,
    val titleError: TaskTextError? = null,
    val descriptionError: TaskTextError? = null,
    val siteMissing: Boolean = false,
    val isSaving: Boolean = false,
    val missing: ShiftingPrerequisite? = null,
    val canSave: Boolean = false,
) {
    /** Only an active site can take a new instruction. */
    val activeSites: List<EmployeeSite>
        get() = sites.filter { it.isActiveSite }

    val canChooseSite: Boolean
        get() = !isEditing
}

sealed interface InstructionFormEvent {
    data object Saved : InstructionFormEvent
}

/**
 * "Add Instruction" and "Edit Instruction" (Flutter `AddInstructionView`): the site, a title and
 * the instruction as rich text. A change keeps the site. "Create" stays disabled until the site
 * is chosen and both texts pass their rules.
 */
@HiltViewModel(assistedFactory = InstructionFormViewModel.Factory::class)
class InstructionFormViewModel @AssistedInject constructor(
    @Assisted private val edited: Instruction?,
    private val repository: InstructionRepository,
    private val employees: EmployeeRepository,
    private val changes: InstructionChanges,
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(edited: Instruction?): InstructionFormViewModel
    }

    private val isEditing = edited != null

    val title = TextFieldState(edited?.title.orEmpty())

    val description = RichTextFieldState(RichTextHtml.parse(edited?.description))

    private val local = MutableStateFlow(Local(siteId = edited?.site?.id?.takeIf { it.isNotEmpty() }))

    private val texts = snapshotFlow { title.text.toString() to description.document }

    private val eventChannel = Channel<InstructionFormEvent>(Channel.BUFFERED)

    val events: Flow<InstructionFormEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<InstructionFormUiState> = combine(sessionManager.state, local, texts) { session, local, texts ->
        describe(session, local, texts.first, texts.second)
    }.stateIn(
        viewModelScope,
        SharingStarted.Eagerly,
        describe(sessionManager.state.value, local.value, title.text.toString(), description.document),
    )

    init {
        viewModelScope.launch {
            snapshotFlow { title.text.toString() }.drop(1).collect { local.update { it.copy(touchedTitle = true) } }
        }
        viewModelScope.launch {
            snapshotFlow { description.document }.drop(1).collect { local.update { it.copy(touchedDescription = true) } }
        }
        if (state.value.canUse) load()
    }

    /** The stored texts are checked with the Flutter defaults until they are touched. */
    private fun titleRule(local: Local): TaskTextRule = if (local.touchedTitle) InstructionText.TITLE else TaskTextRule.UNTOUCHED

    private fun descriptionRule(local: Local): TaskTextRule = if (local.touchedDescription) InstructionText.DESCRIPTION else TaskTextRule.UNTOUCHED

    private fun describe(session: SessionState, local: Local, titleText: String, document: RichText): InstructionFormUiState {
        val canUse = Access.of(session).allows(if (isEditing) InstructionRules.UPDATE else InstructionRules.ADD_FORM)
        val sites = local.sites
        val titleFailure = titleRule(local).check(titleText)
        val descriptionFailure = descriptionRule(local).check(document.text)
        val missing = if (local.isLoaded) {
            InstructionRules.missingPrerequisite(
                hasActiveSite = sites.any { it.isActiveSite },
                isEditing = isEditing,
                siteIsActive = sites.firstOrNull { it.id == local.siteId }?.isActiveSite == true,
            )
        } else {
            null
        }
        val canSave = canUse && local.isLoaded && !local.isSaving && missing == null && !local.siteId.isNullOrEmpty() &&
            titleFailure == null && descriptionFailure == null
        return InstructionFormUiState(
            isEditing = isEditing,
            canUse = canUse,
            loading = local.loading,
            loadError = local.loadError,
            isLoaded = local.isLoaded,
            sites = sites,
            siteId = local.siteId,
            siteTitle = local.siteId?.let { id ->
                sites.firstOrNull { it.id == id }?.label?.ifEmpty { null } ?: edited?.site?.name?.trim()?.takeIf { it.isNotEmpty() }
            },
            choosingSite = local.choosingSite,
            titleError = titleFailure.takeIf { local.touchedTitle || local.showsAllErrors },
            descriptionError = descriptionFailure.takeIf { local.touchedDescription || local.showsAllErrors },
            siteMissing = local.showsAllErrors && local.siteId.isNullOrEmpty(),
            isSaving = local.isSaving,
            missing = missing,
            canSave = canSave,
        )
    }

    /** Reads the sites the instruction can be for. */
    fun load() {
        if (!state.value.canUse || local.value.loading) return
        local.update { it.copy(loading = true, loadError = null) }
        viewModelScope.launch {
            try {
                val sites = employees.sites()
                local.update { it.copy(loading = false, isLoaded = true, sites = sites) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                local.update { it.copy(loading = false, loadError = failure) }
            }
        }
    }

    fun openSites() {
        if (!isEditing && !local.value.isSaving) local.update { it.copy(choosingSite = true) }
    }

    fun closeSites() = local.update { it.copy(choosingSite = false) }

    fun chooseSite(site: EmployeeSite) {
        val id = site.id ?: return
        if (isEditing || !site.isActiveSite) return
        local.update { it.copy(siteId = id, choosingSite = false) }
    }

    /** A tap on the button of the unfinished form: the site and both texts say what they need. */
    fun showAllErrors() = local.update { it.copy(showsAllErrors = true) }

    /** Sends the instruction. On success the screen goes back to the list, which loads again. */
    fun save() {
        if (!state.value.canSave) return
        val current = local.value
        val siteId = current.siteId ?: return
        val draft = InstructionDraft(
            siteId = siteId,
            title = title.text.toString().trim(),
            description = InstructionText.html(edited?.description, description.document, current.touchedDescription),
        )
        local.update { it.copy(isSaving = true) }
        viewModelScope.launch {
            try {
                val id = edited?.id
                if (id != null) {
                    repository.update(id, draft)
                    messenger.showSuccess(uiText(R.string.instruction_updated_successfully))
                } else {
                    repository.create(draft)
                    messenger.showSuccess(uiText(R.string.instruction_created_successfully))
                }
                changes.markChanged()
                eventChannel.send(InstructionFormEvent.Saved)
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
        val siteId: String? = null,
        val loading: Boolean = false,
        val loadError: Throwable? = null,
        val isLoaded: Boolean = false,
        val sites: List<EmployeeSite> = emptyList(),
        val choosingSite: Boolean = false,
        val touchedTitle: Boolean = false,
        val touchedDescription: Boolean = false,
        val showsAllErrors: Boolean = false,
        val isSaving: Boolean = false,
    )
}
