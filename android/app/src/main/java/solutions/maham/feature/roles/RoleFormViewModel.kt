package solutions.maham.feature.roles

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
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.repository.RoleRepository
import solutions.maham.core.role.PermissionChoice
import solutions.maham.core.role.PermissionGroup
import solutions.maham.core.role.PermissionSelection
import solutions.maham.core.role.RoleChanges
import solutions.maham.core.role.RoleRules
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.task.TaskTextError
import solutions.maham.core.task.TaskTextRule
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText

sealed interface RoleFormEvent {
    /** The role was saved; the form closes. */
    data object Saved : RoleFormEvent
}

/**
 * @property nameError the message under the name, once the user has changed it.
 * @property nameRule the rule [nameError] was found with, for the numbers in its message.
 * @property permissionsMissing the button was tapped before any permission was ticked.
 */
data class RoleFormUiState(
    val isEditing: Boolean = false,
    val canUse: Boolean = false,
    val loading: Boolean = false,
    val loadError: Throwable? = null,
    val isLoaded: Boolean = false,
    val selection: PermissionSelection = PermissionSelection(),
    val nameError: TaskTextError? = null,
    val nameRule: TaskTextRule = RoleRules.ROLE_NAME,
    val permissionsMissing: Boolean = false,
    val isSaving: Boolean = false,
    val canSave: Boolean = false,
) {
    /** The permissions are read and nothing is being sent, so a tap on the unfinished form can say what is missing. */
    val canAskForMissing: Boolean
        get() = canUse && isLoaded && !isSaving

    val groups: List<PermissionGroup>
        get() = selection.catalog.groups
}

/**
 * "Add Role" and "Edit Role" (Flutter `AddRoleView`): the role's name and its permissions,
 * grouped by module, with a tick for every permission, one for each module of several, and
 * "Select All Permission". "Create" stays off until the name passes and a permission is ticked.
 */
@HiltViewModel(assistedFactory = RoleFormViewModel.Factory::class)
class RoleFormViewModel @AssistedInject constructor(
    @Assisted("roleId") private val roleId: String?,
    @Assisted("roleName") roleName: String?,
    private val repository: RoleRepository,
    private val changes: RoleChanges,
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(@Assisted("roleId") roleId: String?, @Assisted("roleName") roleName: String?): RoleFormViewModel
    }

    private val isEditing = roleId != null

    private val initialName = roleName.orEmpty()

    val name = TextFieldState(initialName)

    private val local = MutableStateFlow(Local())

    private val eventChannel = Channel<RoleFormEvent>(Channel.BUFFERED)

    val events: Flow<RoleFormEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<RoleFormUiState> =
        combine(sessionManager.state, local, snapshotFlow { name.text.toString() }, ::describe)
            .stateIn(viewModelScope, SharingStarted.Eagerly, describe(sessionManager.state.value, local.value, initialName))

    init {
        // Once changed, the name stays checked by the stricter rule, as a dirty Flutter input does.
        viewModelScope.launch {
            snapshotFlow { name.text.toString() }.collect { typed ->
                if (typed != initialName && !local.value.nameTouched) local.update { it.copy(nameTouched = true) }
            }
        }
        if (state.value.canUse) load()
    }

    private fun describe(session: SessionState, local: Local, typed: String): RoleFormUiState {
        val access = Access.of(session)
        val canUse = access.allows(if (isEditing) RoleRules.ROLE_UPDATE else RoleRules.ROLE_ADD_FORM)
        // Until it is changed, the stored name is held to the looser rule of `ExtraInput.pure`.
        val touched = local.nameTouched || local.showsAllErrors || typed != initialName
        val rule = if (touched) RoleRules.ROLE_NAME else TaskTextRule.UNTOUCHED
        val failure = rule.check(typed)
        return RoleFormUiState(
            isEditing = isEditing,
            canUse = canUse,
            loading = local.loading,
            loadError = local.loadError,
            isLoaded = local.isLoaded,
            selection = local.selection,
            nameError = failure.takeIf { touched },
            nameRule = rule,
            permissionsMissing = local.showsAllErrors && local.selection.selected.isEmpty(),
            isSaving = local.isSaving,
            canSave = canUse && local.isLoaded && !local.isSaving && failure == null && local.selection.selected.isNotEmpty(),
        )
    }

    /** Reads every permission and, for a change, the ones the role holds; also the retry. */
    fun load() {
        if (!state.value.canUse || local.value.loading) return
        local.update { it.copy(loading = true, loadError = null) }
        viewModelScope.launch {
            try {
                val catalog = repository.permissionCatalog()
                val held = roleId?.let { repository.roleDetails(it).permissionIds.toSet() }.orEmpty()
                local.update { it.copy(loading = false, isLoaded = true, selection = PermissionSelection(catalog, held)) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                local.update { it.copy(loading = false, loadError = failure) }
            }
        }
    }

    fun toggle(permission: PermissionChoice) = local.update { it.copy(selection = it.selection.toggle(permission)) }

    fun toggleModule(group: PermissionGroup) = local.update { it.copy(selection = it.selection.toggleModule(group)) }

    fun toggleAll() = local.update { it.copy(selection = it.selection.toggleAll()) }

    /** A tap on the button of an unfinished form: the name and the permissions say what they need. */
    fun showAllErrors() = local.update { it.copy(showsAllErrors = true) }

    /** Sends the role; on success the list loads again and the form closes. */
    fun save() {
        if (!state.value.canSave) return
        local.update { it.copy(isSaving = true) }
        val roleName = name.text.toString().trim()
        val ids = local.value.selection.idsToSend
        viewModelScope.launch {
            try {
                if (roleId != null) {
                    repository.updateRole(roleId, roleName, ids)
                    messenger.showSuccess(uiText(R.string.role_updated_successfully))
                } else {
                    repository.createRole(roleName, ids)
                    messenger.showSuccess(uiText(R.string.role_created_successfully))
                }
                changes.markChanged()
                eventChannel.trySend(RoleFormEvent.Saved)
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
        val loading: Boolean = false,
        val loadError: Throwable? = null,
        val isLoaded: Boolean = false,
        val selection: PermissionSelection = PermissionSelection(),
        val isSaving: Boolean = false,
        val nameTouched: Boolean = false,
        val showsAllErrors: Boolean = false,
    )
}
