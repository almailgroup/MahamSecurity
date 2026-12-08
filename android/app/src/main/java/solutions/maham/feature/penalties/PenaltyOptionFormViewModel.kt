package solutions.maham.feature.penalties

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
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.PenaltyOption
import solutions.maham.core.model.Permission
import solutions.maham.core.penalty.PenaltyOptionRules
import solutions.maham.core.penalty.PenaltyOptionTitleError
import solutions.maham.core.penalty.PenaltyRecords
import solutions.maham.core.penalty.formatNumber
import solutions.maham.core.repository.PenaltyRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.settings.AppLanguage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText

/** What the form is for. */
enum class PenaltyOptionFormMode { ADD, EDIT, VIEW }

/**
 * @property allowed a company role needs `penalty_option_list` to view, `penalty_option_add` to
 *   add and `penalty_option_update` to edit.
 * @property missing the option is no longer known, for example after the app was restored.
 * @property titleError the problem of the selected language's title, once it was typed in or
 *   "Submit" was pressed.
 * @property invalidLanguages the languages whose title is refused, marked on their tabs.
 * @property isComplete every title and the amount are right, so the option can be sent.
 */
data class PenaltyOptionFormUiState(
    val mode: PenaltyOptionFormMode,
    val allowed: Boolean = true,
    val missing: Boolean = false,
    val language: AppLanguage = AppLanguage.ENGLISH,
    val titleError: PenaltyOptionTitleError? = null,
    val invalidLanguages: Set<AppLanguage> = emptySet(),
    val amountInvalid: Boolean = false,
    val isComplete: Boolean = false,
    val isSaving: Boolean = false,
) {
    val readOnly: Boolean
        get() = mode == PenaltyOptionFormMode.VIEW
}

sealed interface PenaltyOptionFormEvent {
    data object Saved : PenaltyOptionFormEvent
}

/**
 * "Add Penalty Option", "Edit Penalty Option" and "View Penalty Option": the title in the four
 * languages, all required, and an optional preset amount. A locked option only opens to read.
 */
@HiltViewModel(assistedFactory = PenaltyOptionFormViewModel.Factory::class)
class PenaltyOptionFormViewModel @AssistedInject constructor(
    @Assisted optionId: String?,
    @Assisted readOnly: Boolean,
    private val repository: PenaltyRepository,
    private val records: PenaltyRecords,
    sessionManager: SessionManager,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(optionId: String?, readOnly: Boolean): PenaltyOptionFormViewModel
    }

    private val option: PenaltyOption? = optionId?.let(records::option)
    private val missing = optionId != null && option == null
    private val mode = when {
        optionId == null -> PenaltyOptionFormMode.ADD
        readOnly || option?.let(PenaltyOptionRules::isLocked) == true -> PenaltyOptionFormMode.VIEW
        else -> PenaltyOptionFormMode.EDIT
    }
    private val allowed: Boolean = run {
        val access = Access.of(sessionManager.state.value)
        if (access.accountType != AccountType.COMPANY_ROLE) return@run access.isSignedIn
        access.allows(
            when (mode) {
                PenaltyOptionFormMode.VIEW -> Permission.PENALTY_OPTION_LIST
                PenaltyOptionFormMode.ADD -> Permission.PENALTY_OPTION_ADD
                PenaltyOptionFormMode.EDIT -> Permission.PENALTY_OPTION_UPDATE
            },
        )
    }

    /** The title in each language, one field each. */
    val titles: Map<AppLanguage, TextFieldState> = AppLanguage.entries.associateWith { language ->
        TextFieldState(option?.title?.exact(language.code)?.trim().orEmpty())
    }

    val amount = TextFieldState(option?.amount?.let(::formatNumber).orEmpty())

    private val local = MutableStateFlow(Local())

    private val texts = snapshotFlow { currentTitles() to amount.text.toString() }

    private val eventChannel = Channel<PenaltyOptionFormEvent>(Channel.BUFFERED)

    val events: Flow<PenaltyOptionFormEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<PenaltyOptionFormUiState> = combine(local, texts, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(local.value, currentTitles() to amount.text.toString()))

    init {
        titles.forEach { (language, field) ->
            viewModelScope.launch { snapshotFlow { field.text.toString() }.drop(1).collect { local.update { it.copy(touched = it.touched + language) } } }
        }
    }

    private fun currentTitles(): Map<AppLanguage, String> = titles.mapValues { it.value.text.toString() }

    private fun describe(local: Local, texts: Pair<Map<AppLanguage, String>, String>): PenaltyOptionFormUiState {
        val (titleTexts, amountText) = texts
        val errors = AppLanguage.entries.associateWith { PenaltyOptionRules.titleError(titleTexts[it].orEmpty()) }
        val shows = { language: AppLanguage -> local.submitted || language in local.touched }
        return PenaltyOptionFormUiState(
            mode = mode,
            allowed = allowed,
            missing = missing,
            language = local.language,
            titleError = errors[local.language]?.takeIf { shows(local.language) && mode != PenaltyOptionFormMode.VIEW },
            invalidLanguages = if (mode == PenaltyOptionFormMode.VIEW) emptySet() else errors.filter { it.value != null && shows(it.key) }.keys,
            amountInvalid = local.submitted && !PenaltyOptionRules.amountValid(amountText),
            isComplete = errors.values.all { it == null } && PenaltyOptionRules.amountValid(amountText),
            isSaving = local.isSaving,
        )
    }

    fun selectLanguage(language: AppLanguage) = local.update { it.copy(language = language) }

    /**
     * Turns on every message and opens the first language, in tab order, whose title is
     * refused, as a tap on the unfinished form does.
     */
    fun showAllErrors() {
        val invalid = PenaltyOptionRules.firstInvalid(currentTitles())
        local.update { it.copy(submitted = true, language = invalid ?: it.language) }
    }

    /** Checks every language in tab order and opens the first refused one; then the amount. */
    fun save() {
        if (mode == PenaltyOptionFormMode.VIEW || !allowed || missing || local.value.isSaving) return
        val texts = currentTitles()
        showAllErrors()
        if (PenaltyOptionRules.firstInvalid(texts) != null) return
        val amountText = amount.text.toString()
        if (!PenaltyOptionRules.amountValid(amountText)) return
        local.update { it.copy(isSaving = true) }
        viewModelScope.launch {
            try {
                val id = option?.id.takeIf { mode == PenaltyOptionFormMode.EDIT }
                repository.saveOption(id, PenaltyOptionRules.title(texts), PenaltyOptionRules.parseAmount(amountText))
                messenger.showSuccess(
                    uiText(if (id != null) R.string.penalty_option_updated_successfully else R.string.penalty_option_created_successfully),
                )
                records.markChanged()
                eventChannel.trySend(PenaltyOptionFormEvent.Saved)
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
        val language: AppLanguage = AppLanguage.ENGLISH,
        val touched: Set<AppLanguage> = emptySet(),
        val submitted: Boolean = false,
        val isSaving: Boolean = false,
    )
}
