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
import solutions.maham.core.country.Country
import solutions.maham.core.profile.ProfilePhone
import solutions.maham.core.repository.RoleRepository
import solutions.maham.core.role.CompanyRole
import solutions.maham.core.role.RoleChanges
import solutions.maham.core.role.RoleRules
import solutions.maham.core.role.StaffDraft
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.validation.ValidationError
import solutions.maham.core.validation.Validators
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText

/** The typed fields of the staff form. */
enum class StaffField { NAME, EMAIL, MOBILE, PASSWORD }

/** A staff account the form changes, as its card on the list showed it; the server has no call that reads one. */
data class StaffFormInput(
    val staffId: String,
    val name: String?,
    val email: String?,
    val mobile: String?,
    val roleId: String?,
    val roleName: String?,
)

sealed interface StaffFormEvent {
    /** The account was saved, or a change changed nothing; the form closes. */
    data object Saved : StaffFormEvent
}

/**
 * @property roles the active roles to choose from.
 * @property errors the messages under the fields the user has changed, or under every field
 *   once a tap on the unfinished form asked for them.
 * @property roleMissing that tap found no role chosen.
 * @property isPickingRole the role list is open.
 */
data class StaffFormUiState(
    val isEditing: Boolean = false,
    val canUse: Boolean = false,
    val loading: Boolean = false,
    val loadError: Throwable? = null,
    val isLoaded: Boolean = false,
    val roles: List<CompanyRole> = emptyList(),
    val roleId: String? = null,
    val roleTitle: String? = null,
    val mobileCountry: Country = ProfilePhone().country,
    val errors: Map<StaffField, ValidationError> = emptyMap(),
    val roleMissing: Boolean = false,
    val isPickingRole: Boolean = false,
    val isPickingCountry: Boolean = false,
    val isSaving: Boolean = false,
    val canSave: Boolean = false,
) {
    /** The roles are read and nothing is being sent, so a tap on the unfinished form can say what is missing. */
    val canAskForMissing: Boolean
        get() = canUse && isLoaded && !isSaving
}

/**
 * "Add Member" and "Edit Member" (Flutter `AddSupervisorView`): full name, email address,
 * mobile number, a password for a new account, and the role. The roles are read in full,
 * not only the first page as the Flutter form did, and a change keeps the account's role even
 * when the list does not offer it. "Create" stays off until every field passes.
 */
@HiltViewModel(assistedFactory = StaffFormViewModel.Factory::class)
class StaffFormViewModel @AssistedInject constructor(
    @Assisted private val editing: StaffFormInput?,
    private val repository: RoleRepository,
    private val changes: RoleChanges,
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(editing: StaffFormInput?): StaffFormViewModel
    }

    private val isEditing = editing != null

    private val storedPhone = ProfilePhone.parse(editing?.mobile)

    private val inputs: Map<StaffField, TextFieldState> = mapOf(
        StaffField.NAME to TextFieldState(editing?.name.orEmpty()),
        StaffField.EMAIL to TextFieldState(editing?.email.orEmpty()),
        StaffField.MOBILE to TextFieldState(storedPhone.number),
        StaffField.PASSWORD to TextFieldState(),
    )

    fun input(field: StaffField): TextFieldState = inputs.getValue(field)

    private val filledWith: Map<StaffField, String> = inputs.mapValues { it.value.text.toString() }

    private val texts = snapshotFlow { inputs.mapValues { it.value.text.toString() } }

    private val local = MutableStateFlow(Local(roleId = editing?.roleId?.takeIf { it.isNotEmpty() }, country = storedPhone.country))

    private val eventChannel = Channel<StaffFormEvent>(Channel.BUFFERED)

    val events: Flow<StaffFormEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<StaffFormUiState> =
        combine(sessionManager.state, local, texts, ::describe)
            .stateIn(viewModelScope, SharingStarted.Eagerly, describe(sessionManager.state.value, local.value, filledWith))

    init {
        viewModelScope.launch {
            texts.collect { current ->
                val changed = current.filter { (field, text) -> text != filledWith[field] }.keys
                if (!local.value.touched.containsAll(changed)) local.update { it.copy(touched = it.touched + changed) }
            }
        }
        if (state.value.canUse) load()
    }

    private fun describe(session: SessionState, local: Local, texts: Map<StaffField, String>): StaffFormUiState {
        val canUse = Access.of(session).allows(if (isEditing) RoleRules.STAFF_UPDATE else RoleRules.STAFF_ADD_FORM)
        val failures = StaffField.entries.mapNotNull { field -> failure(field, texts, local.country)?.let { field to it } }.toMap()
        return StaffFormUiState(
            isEditing = isEditing,
            canUse = canUse,
            loading = local.loading,
            loadError = local.loadError,
            isLoaded = local.isLoaded,
            roles = local.roles,
            roleId = local.roleId,
            roleTitle = roleTitle(local),
            mobileCountry = local.country,
            errors = if (local.showsAllErrors) failures else failures.filterKeys { it in local.touched },
            roleMissing = local.showsAllErrors && local.roleId.isNullOrEmpty(),
            isPickingRole = local.isPickingRole,
            isPickingCountry = local.isPickingCountry,
            isSaving = local.isSaving,
            canSave = canUse && local.isLoaded && !local.isSaving && failures.isEmpty() && !local.roleId.isNullOrEmpty(),
        )
    }

    private fun failure(field: StaffField, texts: Map<StaffField, String>, country: Country): ValidationError? {
        val text = texts[field].orEmpty()
        return when (field) {
            StaffField.NAME -> Validators.personName(text)
            StaffField.EMAIL -> Validators.email(text)
            StaffField.MOBILE -> Validators.mobile(text, country.phoneRule)
            StaffField.PASSWORD -> if (isEditing) null else Validators.newPassword(text)
        }
    }

    /** The chosen role's name; on a change, the account's own role even when the list does not offer it. */
    private fun roleTitle(local: Local): String? {
        val id = local.roleId ?: return null
        local.roles.firstOrNull { it.id == id }?.roleName?.trim()?.takeIf { it.isNotEmpty() }?.let { return it }
        return editing?.roleName?.trim()?.takeIf { it.isNotEmpty() && id == editing.roleId }
    }

    /** Reads the roles to choose from; also the retry after a failure. */
    fun load() {
        if (!state.value.canUse || local.value.loading) return
        local.update { it.copy(loading = true, loadError = null) }
        viewModelScope.launch {
            try {
                val roles = repository.allRoles().filter { it.isActiveRole }
                local.update { it.copy(loading = false, isLoaded = true, roles = roles) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                local.update { it.copy(loading = false, loadError = failure) }
            }
        }
    }

    fun openRolePicker() {
        if (state.value.isLoaded) local.update { it.copy(isPickingRole = true) }
    }

    fun chooseRole(role: CompanyRole) {
        val id = role.id ?: return
        local.update { it.copy(roleId = id, isPickingRole = false) }
    }

    fun openCountryPicker() = local.update { it.copy(isPickingCountry = true) }

    fun chooseCountry(country: Country) = local.update {
        val touched = if (inputs.getValue(StaffField.MOBILE).text.isNotEmpty()) it.touched + StaffField.MOBILE else it.touched
        it.copy(country = country, isPickingCountry = false, touched = touched)
    }

    fun dismissPicker() = local.update { it.copy(isPickingRole = false, isPickingCountry = false) }

    private fun text(field: StaffField): String = inputs.getValue(field).text.toString()

    private fun phone(): ProfilePhone = ProfilePhone(local.value.country, text(StaffField.MOBILE))

    /** What is sent: the name, email and password trimmed, the number as `+<code> <number>`. */
    internal fun draft(): StaffDraft? {
        val roleId = local.value.roleId ?: return null
        return StaffDraft(
            name = text(StaffField.NAME).trim(),
            email = text(StaffField.EMAIL).trim(),
            mobile = phone().formatted,
            roleId = roleId,
            password = if (isEditing) null else text(StaffField.PASSWORD).trim(),
        )
    }

    /** Whether a change differs from the account as it was (Flutter `isGuardDataEdited`). */
    private fun hasChanges(): Boolean {
        val stored = editing ?: return true
        return stored.name != text(StaffField.NAME) ||
            stored.email != text(StaffField.EMAIL) ||
            stored.mobile != phone().formatted ||
            stored.roleId != local.value.roleId
    }

    /** A tap on the button of an unfinished form: every field and the role say what they need, and nothing is sent. */
    fun showAllErrors() = local.update { it.copy(showsAllErrors = true) }

    /** Sends the account. A change that changes nothing is not sent, and the form closes as if it had been. */
    fun save() {
        if (!state.value.canSave) return
        val draft = draft() ?: return
        local.update { it.copy(isSaving = true) }
        viewModelScope.launch {
            try {
                if (editing != null) {
                    if (hasChanges()) {
                        repository.updateStaff(editing.staffId, draft)
                        changes.markChanged()
                    }
                    messenger.showSuccess(uiText(R.string.supervisor_updated_successfully))
                } else {
                    repository.createStaff(draft)
                    changes.markChanged()
                    messenger.showSuccess(uiText(R.string.supervisor_created_successfully))
                }
                eventChannel.trySend(StaffFormEvent.Saved)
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
        val roles: List<CompanyRole> = emptyList(),
        val roleId: String? = null,
        val country: Country,
        val touched: Set<StaffField> = emptySet(),
        val showsAllErrors: Boolean = false,
        val isPickingRole: Boolean = false,
        val isPickingCountry: Boolean = false,
        val isSaving: Boolean = false,
    )
}
