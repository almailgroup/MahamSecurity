package solutions.maham.feature.companysettings

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.setTextAndPlaceCursorAtEnd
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
import solutions.maham.core.companysettings.CommonSettingField
import solutions.maham.core.companysettings.CommonSettings
import solutions.maham.core.companysettings.CompanySettingsRules
import solutions.maham.core.companysettings.NumberError
import solutions.maham.core.repository.CompanySettingsRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText

sealed interface CommonSettingEvent {
    data object Saved : CommonSettingEvent
}

/**
 * @property errors the refused fields; the loaded values count as typed, as in the Flutter form.
 * @property askingAssetReturn "Save" asks whom a changed asset return switch applies to.
 */
data class CommonSettingUiState(
    val canView: Boolean = false,
    val canUpdate: Boolean = false,
    val isLoading: Boolean = false,
    val loadError: Throwable? = null,
    val isLoaded: Boolean = false,
    val assetReturn: Boolean = false,
    val leavePolicyVisible: Boolean = false,
    val errors: Map<CommonSettingField, NumberError> = emptyMap(),
    val askingAssetReturn: Boolean = false,
    val isSaving: Boolean = false,
    val canSave: Boolean = false,
)

/**
 * "Common Setting" (Flutter `CommonSettingView` and `CommonSettingBloc`): the company's
 * allowances, thresholds and reminder intervals, and two switches for employees. A changed asset
 * return switch asks whether it applies to every employee or to new ones only.
 */
@HiltViewModel
class CommonSettingViewModel @Inject constructor(
    private val repository: CompanySettingsRepository,
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
) : ViewModel() {

    val fields: Map<CommonSettingField, TextFieldState> = CommonSettingField.entries.associateWith { TextFieldState() }

    private val local = MutableStateFlow(Local())

    private val eventChannel = Channel<CommonSettingEvent>(Channel.BUFFERED)

    val events: Flow<CommonSettingEvent> = eventChannel.receiveAsFlow()

    private val texts = snapshotFlow { fields.mapValues { it.value.text.toString() } }

    val state: StateFlow<CommonSettingUiState> = combine(sessionManager.state, local, texts, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(sessionManager.state.value, local.value, emptyMap()))

    init {
        load()
    }

    private fun describe(session: SessionState, local: Local, texts: Map<CommonSettingField, String>): CommonSettingUiState {
        val access = Access.of(session)
        val canUpdate = access.allows(CompanySettingsRules.COMMON_UPDATE)
        val failures = CommonSettingField.entries.mapNotNull { field -> field.rule.check(texts[field].orEmpty())?.let { field to it } }.toMap()
        return CommonSettingUiState(
            canView = access.allows(CompanySettingsRules.COMMON_VIEW),
            canUpdate = canUpdate,
            isLoading = local.isLoading,
            loadError = local.loadError,
            isLoaded = local.loaded != null,
            assetReturn = local.assetReturn,
            leavePolicyVisible = local.leavePolicyVisible,
            errors = if (canUpdate && local.loaded != null) failures else emptyMap(),
            askingAssetReturn = local.askingAssetReturn,
            isSaving = local.isSaving,
            canSave = canUpdate && local.loaded != null && !local.isSaving && failures.isEmpty(),
        )
    }

    /** Reads the settings; also the retry after a failure. */
    fun load() {
        if (!state.value.canView || local.value.isLoading) return
        local.update { it.copy(isLoading = true, loadError = null) }
        viewModelScope.launch {
            try {
                val loaded = repository.commonSettings()
                fields.forEach { (field, input) -> input.setTextAndPlaceCursorAtEnd(field.valueIn(loaded).toString()) }
                local.update {
                    it.copy(
                        isLoading = false,
                        loaded = loaded,
                        assetReturn = loaded.guardAssetReturnEnabled == true,
                        leavePolicyVisible = loaded.guardLeavePolicyVisible == true,
                    )
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                local.update { it.copy(isLoading = false, loadError = failure) }
            }
        }
    }

    fun setAssetReturn(on: Boolean) {
        if (state.value.canUpdate) local.update { it.copy(assetReturn = on) }
    }

    fun setLeavePolicyVisible(on: Boolean) {
        if (state.value.canUpdate) local.update { it.copy(leavePolicyVisible = on) }
    }

    /** Saves at once, or first asks whom a changed asset return switch applies to. */
    fun save() {
        if (!state.value.canSave) return
        val loaded = local.value.loaded ?: return
        if (local.value.assetReturn != (loaded.guardAssetReturnEnabled == true)) {
            local.update { it.copy(askingAssetReturn = true) }
        } else {
            send(applyToAll = false)
        }
    }

    fun dismissAssetReturn() = local.update { it.copy(askingAssetReturn = false) }

    /** The answer to the asset return question: every employee, or new ones only. */
    fun answerAssetReturn(applyToAll: Boolean) {
        local.update { it.copy(askingAssetReturn = false) }
        send(applyToAll)
    }

    private fun send(applyToAll: Boolean) {
        val current = local.value
        val loaded = current.loaded ?: return
        if (current.isSaving) return
        val draft = CommonSettingField.draft(
            loaded = loaded,
            texts = fields.mapValues { it.value.text.toString() },
            applyTo = if (applyToAll) 1 else 0,
            assetReturn = current.assetReturn,
            leavePolicyVisible = current.leavePolicyVisible,
        )
        local.update { it.copy(isSaving = true) }
        viewModelScope.launch {
            try {
                repository.saveCommonSettings(draft)
                messenger.showSuccess(uiText(R.string.setting_updated_successfully))
                eventChannel.trySend(CommonSettingEvent.Saved)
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
        val isLoading: Boolean = false,
        val loadError: Throwable? = null,
        val loaded: CommonSettings? = null,
        val assetReturn: Boolean = false,
        val leavePolicyVisible: Boolean = false,
        val askingAssetReturn: Boolean = false,
        val isSaving: Boolean = false,
    )
}
