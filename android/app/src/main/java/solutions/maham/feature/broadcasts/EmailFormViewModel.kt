package solutions.maham.feature.broadcasts

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.runtime.snapshotFlow
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import java.io.File
import javax.inject.Inject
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
import solutions.maham.core.broadcast.BroadcastRules
import solutions.maham.core.broadcast.BroadcastTarget
import solutions.maham.core.broadcast.EmailAttachmentDraft
import solutions.maham.core.broadcast.EmailChanges
import solutions.maham.core.broadcast.EmailDraft
import solutions.maham.core.policy.PolicyTextRule
import solutions.maham.core.repository.BroadcastRepository
import solutions.maham.core.repository.UploadRepository
import solutions.maham.core.richtext.RichTextHtml
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.settings.AppLanguage
import solutions.maham.core.task.LocalFile
import solutions.maham.designsystem.component.RichTextFieldState
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.message.reportPick
import solutions.maham.designsystem.text.uiText

sealed interface EmailFormEvent {
    /** The email was sent; the form closes. */
    data object Sent : EmailFormEvent
}

/**
 * @property subjectErrors the languages whose subject the user typed in and that is refused, or
 *   every refused one once a tap on the unfinished form asked for them; [descriptionErrors] likewise.
 * @property recipientsMissing nobody is chosen, shown once a tap asked for it.
 * @property choosingFileSource the camera-or-files sheet is open.
 */
data class EmailFormUiState(
    val canUse: Boolean = false,
    val language: AppLanguage = AppLanguage.ENGLISH,
    val audience: AudienceState = AudienceState(kind = BroadcastKind.EMAIL),
    val subjectErrors: Map<AppLanguage, LanguageTextError> = emptyMap(),
    val descriptionErrors: Map<AppLanguage, LanguageTextError> = emptyMap(),
    val recipientsMissing: Boolean = false,
    val files: List<LocalFile> = emptyList(),
    val choosingFileSource: Boolean = false,
    val isSending: Boolean = false,
    val canSend: Boolean = false,
) {
    fun hasError(language: AppLanguage): Boolean = language in subjectErrors || language in descriptionErrors

    val canAddFiles: Boolean
        get() = BroadcastRules.EMAIL_FILE_RULES.hasRoom(files.size)
}

/**
 * Sending an email from Settings (Flutter `SendEmailFormView`): who it goes to, the roles or
 * people of that audience, a subject and a formatted text in each of the four languages, and up
 * to six files. "Send" stays off until every language passes its rules and someone is chosen;
 * the files are stored first, then the email is sent.
 */
@HiltViewModel
class EmailFormViewModel @Inject constructor(
    private val repository: BroadcastRepository,
    private val uploads: UploadRepository,
    private val changes: EmailChanges,
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
) : ViewModel() {

    val subjects: Map<AppLanguage, TextFieldState> = AppLanguage.entries.associateWith { TextFieldState() }
    val descriptions: Map<AppLanguage, RichTextFieldState> = AppLanguage.entries.associateWith { RichTextFieldState() }

    private val audience = BroadcastAudience(viewModelScope, repository, messenger, BroadcastKind.EMAIL)

    private val local = MutableStateFlow(Local())

    private val eventChannel = Channel<EmailFormEvent>(Channel.BUFFERED)

    val events: Flow<EmailFormEvent> = eventChannel.receiveAsFlow()

    // The rules count the text without its formats, trimmed, as the Flutter form does.
    private val texts = snapshotFlow { currentTexts() }

    val state: StateFlow<EmailFormUiState> =
        combine(sessionManager.state, audience.state, local, texts, ::describe)
            .stateIn(viewModelScope, SharingStarted.Eagerly, describe(sessionManager.state.value, audience.state.value, local.value, Texts()))

    init {
        AppLanguage.entries.forEach { language ->
            viewModelScope.launch {
                snapshotFlow { subjects.getValue(language).text.toString() }.drop(1).collect {
                    local.update { it.copy(subjectsTouched = it.subjectsTouched + language) }
                }
            }
            viewModelScope.launch {
                snapshotFlow { descriptions.getValue(language).document }.drop(1).collect {
                    local.update { it.copy(descriptionsTouched = it.descriptionsTouched + language) }
                }
            }
        }
        if (state.value.canUse) audience.start()
    }

    private fun describe(session: SessionState, audience: AudienceState, local: Local, texts: Texts): EmailFormUiState {
        val canUse = Access.of(session).allows(BroadcastRules.EMAIL_FORM)
        val subjectFailures = failures(texts.subjects, local.subjectsTouched, BroadcastRules.EMAIL_SUBJECT)
        val descriptionFailures = failures(texts.descriptions, local.descriptionsTouched, BroadcastRules.EMAIL_DESCRIPTION)
        return EmailFormUiState(
            canUse = canUse,
            language = local.language,
            audience = audience,
            subjectErrors = if (local.showsAllErrors) subjectFailures else subjectFailures.filterKeys { it in local.subjectsTouched },
            descriptionErrors = if (local.showsAllErrors) descriptionFailures else descriptionFailures.filterKeys { it in local.descriptionsTouched },
            recipientsMissing = local.showsAllErrors && audience.selectedIds.isEmpty(),
            files = local.files,
            choosingFileSource = local.choosingFileSource,
            isSending = local.isSending,
            canSend = canUse && !local.isSending && audience.selectedIds.isNotEmpty() && subjectFailures.isEmpty() && descriptionFailures.isEmpty(),
        )
    }

    /** A language the user has not typed in is checked with the defaults of `ExtraInput.pure`. */
    private fun failures(values: Map<AppLanguage, String>, touched: Set<AppLanguage>, rule: PolicyTextRule): Map<AppLanguage, LanguageTextError> =
        AppLanguage.entries.mapNotNull { language ->
            val checkedBy = if (language in touched) rule else PolicyTextRule.UNTOUCHED
            checkedBy.check(values[language].orEmpty())?.let { language to LanguageTextError(it, checkedBy) }
        }.toMap()

    private fun currentTexts() = Texts(subjects.mapValues { it.value.text.toString() }, descriptions.mapValues { it.value.document.text.trim() })

    /**
     * A tap on "Send" while the form is unfinished: every refused text and an empty audience say
     * so, and the first language with a refused text comes on screen, as a tab shows only its own
     * fields.
     */
    fun showAllErrors() = local.update { now ->
        val texts = currentTexts()
        val refused = failures(texts.subjects, now.subjectsTouched, BroadcastRules.EMAIL_SUBJECT).keys +
            failures(texts.descriptions, now.descriptionsTouched, BroadcastRules.EMAIL_DESCRIPTION).keys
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

    // Files

    fun addFiles() {
        if (!state.value.canAddFiles) {
            messenger.show(uiText(R.string.file_count_limit, BroadcastRules.EMAIL_FILE_RULES.maxCount), MessageKind.ERROR)
            return
        }
        local.update { it.copy(choosingFileSource = true) }
    }

    fun closeFileSource() = local.update { it.copy(choosingFileSource = false) }

    fun onFilesPicked(picked: List<LocalFile>) {
        val result = BroadcastRules.EMAIL_FILE_RULES.check(picked, local.value.files.size)
        reportPick(messenger, result, BroadcastRules.EMAIL_FILE_RULES)
        if (result.accepted.isNotEmpty()) local.update { it.copy(files = it.files + result.accepted) }
    }

    fun removeFile(file: LocalFile) = local.update { it.copy(files = it.files - file) }

    fun send() {
        if (!state.value.canSend) return
        val recipients = audience.recipients()
        val subjectTexts = subjects.mapValues { it.value.text.toString().trim() }
        val htmlTexts = descriptions.mapValues { RichTextHtml.write(it.value.document) }
        val files = local.value.files
        local.update { it.copy(isSending = true) }
        viewModelScope.launch {
            try {
                val attachments = files.map { file ->
                    EmailAttachmentDraft(
                        path = uploads.uploadFile(File(file.path), file.mimeType, BroadcastRules.EMAIL_UPLOAD_FOLDER),
                        fileName = file.name,
                        mimeType = file.mimeType,
                        size = file.size,
                    )
                }
                repository.sendEmail(EmailDraft(recipients, subjectTexts, htmlTexts, attachments))
                messenger.showSuccess(uiText(R.string.email_sent_successfully))
                changes.markChanged()
                eventChannel.trySend(EmailFormEvent.Sent)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isSending = false) }
            }
        }
    }

    private data class Texts(val subjects: Map<AppLanguage, String> = emptyMap(), val descriptions: Map<AppLanguage, String> = emptyMap())

    private data class Local(
        val language: AppLanguage = AppLanguage.ENGLISH,
        val subjectsTouched: Set<AppLanguage> = emptySet(),
        val descriptionsTouched: Set<AppLanguage> = emptySet(),
        val showsAllErrors: Boolean = false,
        val files: List<LocalFile> = emptyList(),
        val choosingFileSource: Boolean = false,
        val isSending: Boolean = false,
    )
}
