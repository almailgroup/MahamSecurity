package solutions.maham.feature.bulletins

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.runtime.snapshotFlow
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import java.io.File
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
import kotlinx.serialization.SerializationException
import solutions.maham.R
import solutions.maham.core.bulletin.BULLETIN_FILE_RULES
import solutions.maham.core.bulletin.BulletinContent
import solutions.maham.core.bulletin.BulletinDraft
import solutions.maham.core.bulletin.BulletinFileBody
import solutions.maham.core.bulletin.BulletinKind
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.AttachedFile
import solutions.maham.core.model.Bulletin
import solutions.maham.core.model.RoleTemplate
import solutions.maham.core.network.ApiJson
import solutions.maham.core.policy.PolicyAudience
import solutions.maham.core.policy.PolicyRoles
import solutions.maham.core.repository.BulletinRepository
import solutions.maham.core.repository.UploadRepository
import solutions.maham.core.richtext.RichText
import solutions.maham.core.settings.AppLanguage
import solutions.maham.core.task.LocalFile
import solutions.maham.designsystem.component.RichTextFieldState
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.message.reportFileUnavailable
import solutions.maham.designsystem.message.reportPick
import solutions.maham.designsystem.text.uiText

/** Which of the form's pick lists is open. */
enum class BulletinFormPicker { AUDIENCE, ROLES }

/**
 * @property draft what the form holds now, which saving sends.
 * @property language the language whose title and description are on screen.
 * @property showsErrors a tap on the unfinished form asked for every refused field's message.
 */
data class BulletinFormUiState(
    val kind: BulletinKind,
    val draft: BulletinDraft = BulletinDraft(),
    val language: AppLanguage = AppLanguage.ENGLISH,
    val roles: List<RoleTemplate> = emptyList(),
    val rolesLoading: Boolean = false,
    val picker: BulletinFormPicker? = null,
    val choosingFileSource: Boolean = false,
    val showsErrors: Boolean = false,
    val isSaving: Boolean = false,
) {
    val isEditing: Boolean
        get() = draft.isEditing

    /** As in the Flutter form, "Create" and "Update" wait until every field passes. */
    val canSave: Boolean
        get() = draft.isValid && !isSaving

    val canAddFiles: Boolean
        get() = BULLETIN_FILE_RULES.hasRoom(draft.fileCount)

    /** A field's error shows once the user has changed it, or once a tap asked for every message. */
    fun showsTitleError(language: AppLanguage): Boolean {
        val content = draft.content(language)
        return (content.titleTouched || showsErrors) && content.titleError != null
    }

    fun showsDescriptionError(language: AppLanguage): Boolean {
        val content = draft.content(language)
        return (content.descriptionTouched || showsErrors) && content.descriptionError != null
    }

    val showsRolesError: Boolean
        get() = showsErrors && !draft.hasRoles

    /** The role names of the choice, for the roles field. */
    val roleSummary: List<String>
        get() = when {
            PolicyRoles.ALL in draft.roleIds -> listOf(PolicyRoles.ALL)
            draft.roleIds.isNotEmpty() -> roles.filter { it.id in draft.roleIds }.mapNotNull { it.name ?: it.roleCode }
            else -> draft.roleCodes
        }
}

sealed interface BulletinFormEvent {
    /** The item was saved; the list behind the form loads again. */
    data object Saved : BulletinFormEvent
}

/**
 * The form that writes a news item or an announcement, or changes one: the title and formatted
 * description in each of the four languages, all of them required, who it is for, the roles of
 * a company item, and up to six files.
 */
@HiltViewModel(assistedFactory = BulletinFormViewModel.Factory::class)
class BulletinFormViewModel @AssistedInject constructor(
    @Assisted route: BulletinFormRoute,
    private val repository: BulletinRepository,
    private val uploads: UploadRepository,
    private val mediaUrls: MediaUrls,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(route: BulletinFormRoute): BulletinFormViewModel
    }

    private val kind = route.kind
    private val initial: BulletinDraft = route.bulletinJson?.let(::decode)?.let(BulletinDraft::of) ?: BulletinDraft()

    /** The title field of each language. */
    val titles: Map<AppLanguage, TextFieldState> = AppLanguage.entries.associateWith { TextFieldState(initial.content(it).title) }

    /** The description field of each language. */
    val descriptions: Map<AppLanguage, RichTextFieldState> =
        AppLanguage.entries.associateWith { RichTextFieldState(initial.content(it).description) }

    private val form = MutableStateFlow(
        Form(
            audience = initial.audience,
            roleCodes = initial.roleCodes,
            roleIds = initial.roleIds,
            storedFiles = initial.storedFiles,
        ),
    )

    // The texts as the fields hold them, read as one value whenever any of them changes.
    private val texts = snapshotFlow { currentTexts() }

    private val eventChannel = Channel<BulletinFormEvent>(Channel.BUFFERED)

    val events: Flow<BulletinFormEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<BulletinFormUiState> = combine(texts, form, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(currentTexts(), form.value))

    init {
        AppLanguage.entries.forEach { language ->
            viewModelScope.launch {
                snapshotFlow { titles.getValue(language).text.toString() }.drop(1).collect {
                    form.update { it.copy(touchedTitles = it.touchedTitles + language) }
                }
            }
            viewModelScope.launch {
                snapshotFlow { descriptions.getValue(language).document }.drop(1).collect {
                    form.update { it.copy(touchedDescriptions = it.touchedDescriptions + language) }
                }
            }
        }
        loadRoles()
    }

    private fun currentTexts(): Map<AppLanguage, Pair<String, RichText>> =
        AppLanguage.entries.associateWith { titles.getValue(it).text.toString() to descriptions.getValue(it).document }

    private fun describe(texts: Map<AppLanguage, Pair<String, RichText>>, form: Form): BulletinFormUiState {
        val draft = initial.copy(
            contents = texts.mapValues { (language, text) ->
                BulletinContent(
                    title = text.first,
                    description = text.second,
                    titleTouched = language in form.touchedTitles,
                    descriptionTouched = language in form.touchedDescriptions,
                    storedHtml = initial.content(language).storedHtml,
                )
            },
            audience = form.audience,
            roleCodes = form.roleCodes,
            roleIds = form.roleIds,
            storedFiles = form.storedFiles,
            newFiles = form.newFiles,
        )
        return BulletinFormUiState(
            kind = kind,
            draft = draft,
            language = form.language,
            roles = form.roles,
            rolesLoading = form.rolesLoading,
            picker = form.picker,
            choosingFileSource = form.choosingFileSource,
            showsErrors = form.showsErrors,
            isSaving = form.isSaving,
        )
    }

    private fun loadRoles() {
        if (form.value.rolesLoading) return
        form.update { it.copy(rolesLoading = true) }
        viewModelScope.launch {
            try {
                val roles = repository.roles()
                form.update { now ->
                    // The stored roles are matched to the list once, by id, code or name, until the user picks roles.
                    val ids = if (now.roleIds.isEmpty() || now.roleIds == initial.roleIds) PolicyRoles.idsFor(now.roleCodes, roles) else now.roleIds
                    now.copy(roles = roles, rolesLoading = false, roleIds = ids)
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                form.update { it.copy(rolesLoading = false) }
                messenger.showError(failure)
            }
        }
    }

    fun selectLanguage(language: AppLanguage) {
        form.update { it.copy(language = language) }
    }

    fun openPicker(picker: BulletinFormPicker) {
        form.update { it.copy(picker = picker) }
        if (picker == BulletinFormPicker.ROLES && form.value.roles.isEmpty()) loadRoles()
    }

    fun dismissPicker() {
        form.update { it.copy(picker = null) }
    }

    /** A new audience; the roles are kept only for a company item. */
    fun chooseAudience(audience: PolicyAudience) {
        form.update { now ->
            if (audience == PolicyAudience.COMPANY) {
                now.copy(audience = audience, picker = null)
            } else {
                now.copy(audience = audience, roleCodes = emptyList(), roleIds = emptyList(), picker = null)
            }
        }
        if (audience == PolicyAudience.COMPANY && form.value.roles.isEmpty()) loadRoles()
    }

    /** Ticks or unticks a role, or [PolicyRoles.ALL]. */
    fun toggleRole(id: String) {
        form.update { now ->
            val ids = PolicyRoles.toggled(now.roleIds, id)
            now.copy(roleIds = ids, roleCodes = PolicyRoles.codesFor(ids, now.roles))
        }
    }

    // Files

    fun fileUrl(path: String?): String? = mediaUrls.fileUrl(path)

    fun fileUnavailable() = messenger.reportFileUnavailable()

    fun addFiles() {
        if (!state.value.canAddFiles) {
            messenger.show(uiText(R.string.file_count_limit, BULLETIN_FILE_RULES.maxCount), MessageKind.ERROR)
            return
        }
        form.update { it.copy(choosingFileSource = true) }
    }

    fun closeFileSource() = form.update { it.copy(choosingFileSource = false) }

    fun onFilesPicked(picked: List<LocalFile>) {
        val result = BULLETIN_FILE_RULES.check(picked, state.value.draft.fileCount)
        reportPick(messenger, result, BULLETIN_FILE_RULES)
        if (result.accepted.isNotEmpty()) form.update { it.copy(newFiles = it.newFiles + result.accepted) }
    }

    fun removeNewFile(file: LocalFile) = form.update { it.copy(newFiles = it.newFiles - file) }

    fun removeStoredFile(file: AttachedFile) = form.update { it.copy(storedFiles = it.storedFiles - file) }

    /**
     * A tap on the button of the unfinished form: every refused field shows why, and the first
     * language with a refused text comes on screen, as its fields are the only ones a tab shows.
     */
    fun showAllErrors() {
        val draft = state.value.draft
        form.update { it.copy(showsErrors = true, language = draft.firstInvalidLanguage ?: it.language) }
    }

    /** Uploads the picked files, then saves the item. */
    fun save() {
        val now = state.value
        if (!now.canSave) return
        val draft = now.draft
        form.update { it.copy(isSaving = true) }
        viewModelScope.launch {
            try {
                val uploaded = draft.newFiles.map { file ->
                    BulletinFileBody.uploaded(uploads.uploadFile(File(file.path), file.mimeType, kind.uploadFolder), file)
                }
                repository.save(kind, draft.request(now.roles, uploaded))
                messenger.showSuccess(uiText(if (draft.isEditing) kind.updatedMessage else kind.addedMessage))
                eventChannel.send(BulletinFormEvent.Saved)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                form.update { it.copy(isSaving = false) }
            }
        }
    }

    private data class Form(
        val audience: PolicyAudience,
        val roleCodes: List<String>,
        val roleIds: List<String>,
        val storedFiles: List<AttachedFile>,
        val newFiles: List<LocalFile> = emptyList(),
        val language: AppLanguage = AppLanguage.ENGLISH,
        val touchedTitles: Set<AppLanguage> = emptySet(),
        val touchedDescriptions: Set<AppLanguage> = emptySet(),
        val roles: List<RoleTemplate> = emptyList(),
        val rolesLoading: Boolean = false,
        val picker: BulletinFormPicker? = null,
        val choosingFileSource: Boolean = false,
        val showsErrors: Boolean = false,
        val isSaving: Boolean = false,
    )

    private companion object {
        fun decode(json: String): Bulletin? = try {
            ApiJson.decodeFromString(Bulletin.serializer(), json)
        } catch (_: SerializationException) {
            null
        } catch (_: IllegalArgumentException) {
            null
        }
    }
}
