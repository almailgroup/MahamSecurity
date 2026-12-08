package solutions.maham.feature.broadcasts

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.runtime.snapshotFlow
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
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
import solutions.maham.core.broadcast.BroadcastRules
import solutions.maham.core.broadcast.BroadcastTarget
import solutions.maham.core.broadcast.NotificationChanges
import solutions.maham.core.broadcast.NotificationDraft
import solutions.maham.core.policy.PolicyTextError
import solutions.maham.core.policy.PolicyTextRule
import solutions.maham.core.repository.BroadcastRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.settings.AppLanguage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText

sealed interface NotificationFormEvent {
    /** The notification was sent; the form closes. */
    data object Sent : NotificationFormEvent
}

/** A refused title or description of one language, with the rule it was checked by. */
data class LanguageTextError(val error: PolicyTextError, val rule: PolicyTextRule)

/**
 * @property titleErrors the languages whose title the user typed in and that is refused, or every
 *   refused one once a tap on the unfinished form asked for them; [descriptionErrors] likewise.
 * @property recipientsMissing nobody is chosen, shown once a tap asked for it.
 */
data class NotificationFormUiState(
    val canUse: Boolean = false,
    val language: AppLanguage = AppLanguage.ENGLISH,
    val audience: AudienceState = AudienceState(),
    val titleErrors: Map<AppLanguage, LanguageTextError> = emptyMap(),
    val descriptionErrors: Map<AppLanguage, LanguageTextError> = emptyMap(),
    val recipientsMissing: Boolean = false,
    val isSending: Boolean = false,
    val canSend: Boolean = false,
) {
    fun hasError(language: AppLanguage): Boolean = language in titleErrors || language in descriptionErrors
}

/**
 * Sending a notification from Settings (Flutter `AddSendNotificationView`): who it goes to, the
 * roles or people of that audience, and a title and a text in each of the four languages.
 * "Send" stays off until every language passes its rules and someone is chosen.
 */
@HiltViewModel
class NotificationFormViewModel @Inject constructor(
    private val repository: BroadcastRepository,
    private val changes: NotificationChanges,
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
) : ViewModel() {

    val titles: Map<AppLanguage, TextFieldState> = AppLanguage.entries.associateWith { TextFieldState() }
    val descriptions: Map<AppLanguage, TextFieldState> = AppLanguage.entries.associateWith { TextFieldState() }

    private val audience = BroadcastAudience(viewModelScope, repository, messenger, BroadcastKind.NOTIFICATION)

    private val local = MutableStateFlow(Local())

    private val eventChannel = Channel<NotificationFormEvent>(Channel.BUFFERED)

    val events: Flow<NotificationFormEvent> = eventChannel.receiveAsFlow()

    private val texts = snapshotFlow { currentTexts() }

    val state: StateFlow<NotificationFormUiState> =
        combine(sessionManager.state, audience.state, local, texts, ::describe)
            .stateIn(viewModelScope, SharingStarted.Eagerly, describe(sessionManager.state.value, audience.state.value, local.value, Texts()))

    init {
        viewModelScope.launch {
            texts.collect { current ->
                val typedTitles = current.titles.filterValues { it.isNotEmpty() }.keys
                val typedDescriptions = current.descriptions.filterValues { it.isNotEmpty() }.keys
                local.update { it.copy(titlesTouched = it.titlesTouched + typedTitles, descriptionsTouched = it.descriptionsTouched + typedDescriptions) }
            }
        }
        if (state.value.canUse) audience.start()
    }

    private fun describe(session: SessionState, audience: AudienceState, local: Local, texts: Texts): NotificationFormUiState {
        val canUse = Access.of(session).allows(BroadcastRules.NOTIFICATION_FORM)
        val titleFailures = failures(texts.titles, local.titlesTouched, BroadcastRules.NOTIFICATION_TITLE)
        val descriptionFailures = failures(texts.descriptions, local.descriptionsTouched, BroadcastRules.NOTIFICATION_DESCRIPTION)
        return NotificationFormUiState(
            canUse = canUse,
            language = local.language,
            audience = audience,
            titleErrors = if (local.showsAllErrors) titleFailures else titleFailures.filterKeys { it in local.titlesTouched },
            descriptionErrors = if (local.showsAllErrors) descriptionFailures else descriptionFailures.filterKeys { it in local.descriptionsTouched },
            recipientsMissing = local.showsAllErrors && audience.selectedIds.isEmpty(),
            isSending = local.isSending,
            canSend = canUse && !local.isSending && audience.selectedIds.isNotEmpty() && titleFailures.isEmpty() && descriptionFailures.isEmpty(),
        )
    }

    /** A language the user has not typed in is checked with the defaults of `ExtraInput.pure`. */
    private fun failures(values: Map<AppLanguage, String>, touched: Set<AppLanguage>, rule: PolicyTextRule): Map<AppLanguage, LanguageTextError> =
        AppLanguage.entries.mapNotNull { language ->
            val checkedBy = if (language in touched) rule else PolicyTextRule.UNTOUCHED
            checkedBy.check(values[language].orEmpty())?.let { language to LanguageTextError(it, checkedBy) }
        }.toMap()

    private fun currentTexts() = Texts(titles.mapValues { it.value.text.toString() }, descriptions.mapValues { it.value.text.toString() })

    /**
     * A tap on "Send" while the form is unfinished: every refused text and an empty audience say
     * so, and the first language with a refused text comes on screen, as a tab shows only its own
     * fields.
     */
    fun showAllErrors() = local.update { now ->
        val texts = currentTexts()
        val refused = failures(texts.titles, now.titlesTouched, BroadcastRules.NOTIFICATION_TITLE).keys +
            failures(texts.descriptions, now.descriptionsTouched, BroadcastRules.NOTIFICATION_DESCRIPTION).keys
        now.copy(showsAllErrors = true, language = AppLanguage.entries.firstOrNull { it in refused } ?: now.language)
    }

    fun selectLanguage(language: AppLanguage) = local.update { it.copy(language = language) }

    fun openTargets() = audience.openTargets()

    fun chooseTarget(target: BroadcastTarget) = audience.chooseTarget(target)

    fun openPicker() = audience.openPicker()

    fun togglePick(id: String) = audience.togglePick(id)

    fun togglePickAll() = audience.togglePickAll()

    fun applyPick() = audience.applyPick()

    fun dismissPicker() = audience.dismiss()

    fun send() {
        if (!state.value.canSend) return
        val draft = NotificationDraft(
            recipients = audience.recipients(),
            titles = titles.mapValues { it.value.text.toString().trim() },
            descriptions = descriptions.mapValues { it.value.text.toString().trim() },
        )
        local.update { it.copy(isSending = true) }
        viewModelScope.launch {
            try {
                repository.sendNotification(draft)
                messenger.showSuccess(uiText(R.string.notification_sent_successfully))
                changes.markChanged()
                eventChannel.trySend(NotificationFormEvent.Sent)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isSending = false) }
            }
        }
    }

    private data class Texts(val titles: Map<AppLanguage, String> = emptyMap(), val descriptions: Map<AppLanguage, String> = emptyMap())

    private data class Local(
        val language: AppLanguage = AppLanguage.ENGLISH,
        val titlesTouched: Set<AppLanguage> = emptySet(),
        val descriptionsTouched: Set<AppLanguage> = emptySet(),
        val showsAllErrors: Boolean = false,
        val isSending: Boolean = false,
    )
}
