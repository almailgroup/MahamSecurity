package solutions.maham.feature.settings

import androidx.compose.runtime.snapshotFlow
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.legal.LegalChanges
import solutions.maham.core.legal.LegalPageRules
import solutions.maham.core.legal.LegalTextError
import solutions.maham.core.model.LegalDocumentType
import solutions.maham.core.repository.LegalRepository
import solutions.maham.core.richtext.RichText
import solutions.maham.core.richtext.RichTextHtml
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.settings.AppLanguage
import solutions.maham.designsystem.component.RichTextFieldState
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText
import solutions.maham.navigation.EditLegalDocumentRoute

/** What the editor shows below its title. */
sealed interface LegalEditorContent {
    data object Loading : LegalEditorContent

    /** The four languages are in their fields. */
    data object Loaded : LegalEditorContent

    data class Failed(val error: Throwable) : LegalEditorContent
}

/**
 * @property canEdit false shows the access-denied view instead of the editor.
 * @property language the language whose text is on screen, one tab per language.
 * @property errors why a language cannot be saved, for each language that shows it: one the user
 *   changed, or every language once saving was tried.
 */
data class LegalEditorUiState(
    val type: LegalDocumentType,
    val canEdit: Boolean = true,
    val language: AppLanguage = AppLanguage.ENGLISH,
    val content: LegalEditorContent = LegalEditorContent.Loading,
    val errors: Map<AppLanguage, LegalTextError> = emptyMap(),
    val isSaving: Boolean = false,
) {
    val canSave: Boolean
        get() = canEdit && content == LegalEditorContent.Loaded && !isSaving
}

sealed interface LegalEditorEvent {
    /** The page was saved; the editor closes and the page behind it loads again. */
    data object Saved : LegalEditorEvent
}

/**
 * The editor of one legal page (Flutter `AddLegalDataView`): the page's formatted text in each
 * of the four languages, behind language tabs, saved together.
 *
 * The Flutter editor sends one language at a time, which the server no longer takes: it wants
 * the four languages in one request, each with something to read and at most
 * [LegalPageRules.MAX_LENGTH] characters of text. The editor follows the server.
 */
@HiltViewModel(assistedFactory = LegalDocumentEditorViewModel.Factory::class)
class LegalDocumentEditorViewModel @AssistedInject constructor(
    @Assisted route: EditLegalDocumentRoute,
    private val legal: LegalRepository,
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
    private val changes: LegalChanges,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(route: EditLegalDocumentRoute): LegalDocumentEditorViewModel
    }

    private val type = LegalDocumentType.fromValue(route.type)

    /** The text field of each language. */
    val texts: Map<AppLanguage, RichTextFieldState> = AppLanguage.entries.associateWith { RichTextFieldState() }

    private val form = MutableStateFlow(Form())

    private val documents = snapshotFlow { currentDocuments() }

    private val eventChannel = Channel<LegalEditorEvent>(Channel.BUFFERED)

    val events: Flow<LegalEditorEvent> = eventChannel.receiveAsFlow()

    // The fields are read as they are now, not as the last change notice had them: a load fills
    // them and the form together, and the two must not be seen apart.
    val state: StateFlow<LegalEditorUiState> = combine(sessionManager.state, form, documents) { session, form, _ ->
        describe(session, form, currentDocuments())
    }
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(sessionManager.state.value, form.value, currentDocuments()))

    private var loading: Job? = null

    init {
        // Also when the permission arrives while the screen is open.
        viewModelScope.launch {
            sessionManager.state
                .map { mayEdit(it) }
                .distinctUntilChanged()
                .collect { allowed -> if (allowed && form.value.content != LegalEditorContent.Loaded) load() }
        }
    }

    private fun mayEdit(session: SessionState): Boolean = LegalPageRules.mayOpenEditor(Access.of(session))

    private fun currentDocuments(): Map<AppLanguage, RichText> = texts.mapValues { it.value.document }

    private fun describe(session: SessionState, form: Form, documents: Map<AppLanguage, RichText>): LegalEditorUiState {
        val errors = if (form.content == LegalEditorContent.Loaded) {
            AppLanguage.entries
                .filter { form.triedSaving || form.isEdited(it, documents.getValue(it)) }
                .mapNotNull { language -> LegalPageRules.error(form.html(language, documents.getValue(language)))?.let { language to it } }
                .toMap()
        } else {
            emptyMap()
        }
        return LegalEditorUiState(
            type = type,
            canEdit = mayEdit(session),
            language = form.language,
            content = form.content,
            errors = errors,
            isSaving = form.isSaving,
        )
    }

    fun selectLanguage(language: AppLanguage) {
        form.update { it.copy(language = language) }
    }

    fun retry() = load()

    private fun load() {
        if (!mayEdit(sessionManager.state.value)) return
        loading?.cancel()
        form.update { it.copy(content = LegalEditorContent.Loading) }
        loading = viewModelScope.launch {
            try {
                val translations = legal.translations(type)
                val originals = AppLanguage.entries.associateWith { translations.description(it.code) }
                originals.forEach { (language, html) -> texts.getValue(language).setDocument(RichTextHtml.parse(html)) }
                form.update {
                    it.copy(
                        content = LegalEditorContent.Loaded,
                        originals = originals,
                        loaded = currentDocuments(),
                        triedSaving = false,
                    )
                }
            } catch (cancellation: CancellationException) {
                throw cancellation
            } catch (failure: Exception) {
                form.update { it.copy(content = LegalEditorContent.Failed(failure)) }
            }
        }
    }

    /**
     * Sends the four languages when each passes the server's rules. Otherwise every language shows
     * why it cannot be saved, and the first of them is brought on screen.
     */
    fun save() {
        if (!state.value.canSave) return
        val now = form.value
        val documents = currentDocuments()
        val htmls = AppLanguage.entries.associateWith { now.html(it, documents.getValue(it)) }
        val refused = AppLanguage.entries.firstOrNull { LegalPageRules.error(htmls.getValue(it)) != null }
        form.update { it.copy(triedSaving = true, language = refused ?: it.language) }
        if (refused != null) return

        form.update { it.copy(isSaving = true) }
        viewModelScope.launch {
            try {
                legal.save(type, htmls.mapKeys { it.key.code })
                messenger.showSuccess(uiText(R.string.successfully_updated_data))
                changes.recordChange()
                eventChannel.send(LegalEditorEvent.Saved)
            } catch (cancellation: CancellationException) {
                throw cancellation
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                form.update { it.copy(isSaving = false) }
            }
        }
    }

    /**
     * @property originals the HTML each language was loaded with.
     * @property loaded what the field of each language showed once loaded, to tell a changed text
     *   from an untouched one.
     */
    private data class Form(
        val language: AppLanguage = AppLanguage.ENGLISH,
        val content: LegalEditorContent = LegalEditorContent.Loading,
        val originals: Map<AppLanguage, String> = emptyMap(),
        val loaded: Map<AppLanguage, RichText> = emptyMap(),
        val triedSaving: Boolean = false,
        val isSaving: Boolean = false,
    ) {
        fun isEdited(language: AppLanguage, document: RichText): Boolean = loaded[language] != document

        /**
         * What is sent for a language: the HTML it was loaded with while the text is untouched, so
         * that formatting the editor cannot show (pictures, headings) is kept, else the field's text.
         */
        fun html(language: AppLanguage, document: RichText): String {
            val original = originals[language]
            return if (original != null && !isEdited(language, document)) original else RichTextHtml.write(document)
        }
    }
}
