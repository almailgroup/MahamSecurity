package solutions.maham.feature.policy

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
import kotlinx.serialization.SerializationException
import solutions.maham.R
import solutions.maham.core.model.LocalizedText
import solutions.maham.core.model.Policy
import solutions.maham.core.model.PolicyTemplate
import solutions.maham.core.model.RoleTemplate
import solutions.maham.core.network.ApiJson
import solutions.maham.core.policy.PolicyAudience
import solutions.maham.core.policy.PolicyContent
import solutions.maham.core.policy.PolicyDraft
import solutions.maham.core.policy.PolicyRoles
import solutions.maham.core.repository.PolicyRepository
import solutions.maham.core.settings.AppLanguage
import solutions.maham.designsystem.component.RichTextFieldState
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText

/** Which of the form's pick lists is open. */
enum class PolicyFormPicker { TEMPLATE, AUDIENCE, ROLES }

/**
 * @property draft what the form holds now, which saving sends.
 * @property language the language whose title and description are on screen.
 * @property showsErrors true once a save was tried: every refused field then shows why.
 * @property templateTitle the chosen template, as the list or the edited policy names it.
 */
data class PolicyFormUiState(
    val draft: PolicyDraft = PolicyDraft(),
    val language: AppLanguage = AppLanguage.ENGLISH,
    val showsErrors: Boolean = false,
    val templates: List<PolicyTemplate> = emptyList(),
    val templateTitle: LocalizedText? = null,
    val roles: List<RoleTemplate> = emptyList(),
    val rolesLoading: Boolean = false,
    val picker: PolicyFormPicker? = null,
    val isSaving: Boolean = false,
) {
    val isEditing: Boolean
        get() = draft.isEditing

    /** The title's error is shown once the title was changed, or after a save was tried. */
    fun showsTitleError(language: AppLanguage): Boolean {
        val content = draft.content(language)
        return content.titleError != null && (content.titleTouched || showsErrors)
    }

    fun showsDescriptionError(language: AppLanguage): Boolean {
        val content = draft.content(language)
        return content.descriptionError != null && (content.descriptionTouched || showsErrors)
    }

    val showsRolesError: Boolean
        get() = showsErrors && !draft.hasRoles

    /** Every field passes, so the policy can be saved. */
    val canSave: Boolean
        get() = draft.isValid

    /** The role names of the choice, for the roles field. */
    val roleSummary: List<String>
        get() = when {
            PolicyRoles.ALL in draft.roleIds -> listOf(PolicyRoles.ALL)
            draft.roleIds.isNotEmpty() -> roles.filter { it.id in draft.roleIds }.mapNotNull { it.name ?: it.roleCode }
            else -> draft.roleCodes
        }
}

sealed interface PolicyFormEvent {
    /** The policy was saved; the list behind the form loads again. */
    data object Saved : PolicyFormEvent
}

/**
 * The form that makes a policy or changes one: template, audience, roles for a company policy,
 * and the title and formatted description in each of the four languages, all of which are
 * required.
 */
@HiltViewModel(assistedFactory = PolicyFormViewModel.Factory::class)
class PolicyFormViewModel @AssistedInject constructor(
    @Assisted route: PolicyFormRoute,
    private val repository: PolicyRepository,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(route: PolicyFormRoute): PolicyFormViewModel
    }

    private val edited: Policy? = route.policyJson?.let(::decode)
    private val initial: PolicyDraft = edited?.let(PolicyDraft::of) ?: PolicyDraft()

    /** The title field of each language. */
    val titles: Map<AppLanguage, TextFieldState> = AppLanguage.entries.associateWith { TextFieldState(initial.content(it).title) }

    /** The description field of each language. */
    val descriptions: Map<AppLanguage, RichTextFieldState> =
        AppLanguage.entries.associateWith { RichTextFieldState(initial.content(it).description) }

    private val form = MutableStateFlow(
        Form(
            audience = initial.audience,
            templateId = initial.templateId,
            roleCodes = initial.roleCodes,
            roleIds = initial.roleIds,
        ),
    )

    // The texts as the fields hold them, read as one value whenever any of them changes.
    private val texts = snapshotFlow {
        AppLanguage.entries.associateWith { titles.getValue(it).text.toString() to descriptions.getValue(it).document }
    }

    private val eventChannel = Channel<PolicyFormEvent>(Channel.BUFFERED)

    val events: Flow<PolicyFormEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<PolicyFormUiState> = combine(texts, form, ::describe)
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
        viewModelScope.launch { loadTemplates() }
        loadRoles()
    }

    private fun currentTexts() = AppLanguage.entries.associateWith { titles.getValue(it).text.toString() to descriptions.getValue(it).document }

    private fun describe(texts: Map<AppLanguage, Pair<String, solutions.maham.core.richtext.RichText>>, form: Form): PolicyFormUiState {
        val draft = initial.copy(
            contents = texts.mapValues { (language, text) ->
                PolicyContent(
                    title = text.first,
                    description = text.second,
                    titleTouched = language in form.touchedTitles,
                    descriptionTouched = language in form.touchedDescriptions,
                )
            },
            audience = form.audience,
            templateId = form.templateId,
            roleCodes = form.roleCodes,
            roleIds = form.roleIds,
        )
        val template = form.templates.firstOrNull { it.id == form.templateId }?.title
            ?: edited?.policyTemplate?.takeIf { it.id == form.templateId && form.templateId.isNotEmpty() }?.title
        return PolicyFormUiState(
            draft = draft,
            language = form.language,
            showsErrors = form.showsErrors,
            templates = form.templates,
            templateTitle = template,
            roles = form.roles,
            rolesLoading = form.rolesLoading,
            picker = form.picker,
            isSaving = form.isSaving,
        )
    }

    // A form that cannot offer templates still works without one, as in the Flutter form.
    private suspend fun loadTemplates() {
        try {
            val templates = repository.templates()
            form.update { it.copy(templates = templates) }
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (_: Exception) {
            return
        }
    }

    private fun loadRoles() {
        if (form.value.rolesLoading) return
        form.update { it.copy(rolesLoading = true) }
        viewModelScope.launch {
            try {
                val roles = repository.roles()
                form.update { now ->
                    // The stored roles are matched to the list once, until the user picks roles.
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

    fun openPicker(picker: PolicyFormPicker) {
        form.update { it.copy(picker = picker) }
        if (picker == PolicyFormPicker.ROLES && form.value.roles.isEmpty()) loadRoles()
    }

    fun dismissPicker() {
        form.update { it.copy(picker = null) }
    }

    fun chooseTemplate(template: PolicyTemplate) {
        val id = template.id ?: return
        form.update { it.copy(templateId = id, picker = null) }
    }

    /** A new audience; the roles are kept only for a company policy. */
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

    /**
     * Turns on every refused field's message and brings the first language with a refused text
     * on screen, as a tap on the unfinished form does.
     */
    fun showAllErrors() {
        val first = state.value.draft.firstInvalidLanguage
        form.update { it.copy(showsErrors = true, language = first ?: it.language) }
    }

    /**
     * Saves the policy when every field passes. Otherwise every refused field shows why, and
     * the first language with a refused text is brought on screen.
     */
    fun save() {
        val now = state.value
        if (now.isSaving) return
        val draft = now.draft
        if (!draft.isValid) {
            showAllErrors()
            return
        }
        form.update { it.copy(isSaving = true) }
        viewModelScope.launch {
            try {
                repository.save(draft.request(now.roles))
                messenger.showSuccess(uiText(if (draft.isEditing) R.string.updated_successfully else R.string.created_successfully))
                eventChannel.send(PolicyFormEvent.Saved)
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
        val templateId: String,
        val roleCodes: List<String>,
        val roleIds: List<String>,
        val language: AppLanguage = AppLanguage.ENGLISH,
        val touchedTitles: Set<AppLanguage> = emptySet(),
        val touchedDescriptions: Set<AppLanguage> = emptySet(),
        val showsErrors: Boolean = false,
        val templates: List<PolicyTemplate> = emptyList(),
        val roles: List<RoleTemplate> = emptyList(),
        val rolesLoading: Boolean = false,
        val picker: PolicyFormPicker? = null,
        val isSaving: Boolean = false,
    )

    private companion object {
        fun decode(json: String): Policy? = try {
            ApiJson.decodeFromString(Policy.serializer(), json)
        } catch (_: SerializationException) {
            null
        } catch (_: IllegalArgumentException) {
            null
        }
    }
}
