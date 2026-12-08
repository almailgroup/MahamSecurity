package solutions.maham.feature.settings

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.core.legal.LegalChanges
import solutions.maham.core.legal.LegalPageRules
import solutions.maham.core.model.LegalDocumentType
import solutions.maham.core.model.Permission
import solutions.maham.core.repository.LegalRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.settings.AppLanguage
import solutions.maham.core.settings.LanguageManager

/** A company role needs `company_cms_page_view` to read the legal pages; everyone else may. */
internal fun Access.canReadLegalPages(): Boolean = allows(Permission.COMPANY_CMS_PAGE_VIEW)

/**
 * Who gets the way into the editor of a legal page: the company, and a company role with
 * `company_cms_update`. The Flutter app offered it to a site supervisor too, whose change the
 * server refuses.
 */
internal fun Access.canEditLegalPages(): Boolean = LegalPageRules.mayEdit(this)

/** The list of the legal pages. */
@HiltViewModel
class LegalViewModel @Inject constructor(sessionManager: SessionManager) : ViewModel() {

    /** Whether the account may read the pages; if not, the screen shows the access-denied view. */
    val state: StateFlow<Boolean> = sessionManager.state
        .map { Access.of(it).canReadLegalPages() }
        .stateIn(viewModelScope, SharingStarted.Eagerly, Access.of(sessionManager.state.value).canReadLegalPages())
}

/** What the page area shows for the selected language. */
sealed interface LegalContent {
    data object Loading : LegalContent

    /** @property html the page as the company wrote it; null or blank when it has not. */
    data class Loaded(val html: String?) : LegalContent

    data class Failed(val error: Throwable) : LegalContent
}

/**
 * @property language the language of the page on screen, one tab per language.
 * @property canEdit shows the way into the editor.
 */
data class LegalDocumentUiState(
    val type: LegalDocumentType,
    val language: AppLanguage,
    val content: LegalContent = LegalContent.Loading,
    val canView: Boolean = true,
    val canEdit: Boolean = false,
)

/**
 * One legal page of the company, in any of the four languages. It opens in the language of
 * the app, and every change of tab asks the server again, as does a save in the editor.
 */
@HiltViewModel(assistedFactory = LegalDocumentViewModel.Factory::class)
class LegalDocumentViewModel @AssistedInject constructor(
    @Assisted route: LegalDocumentRoute,
    private val legal: LegalRepository,
    private val sessionManager: SessionManager,
    languageManager: LanguageManager,
    changes: LegalChanges,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(route: LegalDocumentRoute): LegalDocumentViewModel
    }

    private val type = LegalDocumentType.fromValue(route.type)

    private val page = MutableStateFlow(Page(languageManager.language.value))

    val state: StateFlow<LegalDocumentUiState> =
        combine(sessionManager.state, page, ::describe)
            .stateIn(viewModelScope, SharingStarted.Eagerly, describe(sessionManager.state.value, page.value))

    private var loading: Job? = null

    init {
        // Also when the permission arrives while the screen is open: a role that has just been
        // given it sees the page without leaving and coming back.
        viewModelScope.launch {
            sessionManager.state
                .map { Access.of(it).canReadLegalPages() }
                .distinctUntilChanged()
                .collect { allowed -> if (allowed) load() }
        }
        viewModelScope.launch {
            changes.revision.drop(1).collect { load() }
        }
    }

    private fun describe(session: SessionState, page: Page): LegalDocumentUiState {
        val access = Access.of(session)
        return LegalDocumentUiState(
            type = type,
            language = page.language,
            content = page.content,
            canView = access.canReadLegalPages(),
            canEdit = access.canEditLegalPages(),
        )
    }

    fun selectLanguage(language: AppLanguage) {
        page.update { it.copy(language = language) }
        load()
    }

    fun retry() = load()

    private fun load() {
        if (!state.value.canView) return
        loading?.cancel()
        val language = page.value.language
        page.update { it.copy(content = LegalContent.Loading) }
        loading = viewModelScope.launch {
            val content = try {
                LegalContent.Loaded(legal.document(type, language.code).description)
            } catch (cancellation: CancellationException) {
                throw cancellation
            } catch (failure: Exception) {
                LegalContent.Failed(failure)
            }
            page.update { if (it.language == language) it.copy(content = content) else it }
        }
    }

    private data class Page(val language: AppLanguage, val content: LegalContent = LegalContent.Loading)
}
