package solutions.maham.feature.assets

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.ZoneId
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
import solutions.maham.core.asset.AssetAction
import solutions.maham.core.asset.AssetRecords
import solutions.maham.core.asset.AssetRights
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.Asset
import solutions.maham.core.repository.AssetRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.designsystem.message.AppMessenger

/**
 * @property asset the asset as the server has it now; shown only once it was read, as in Flutter.
 * @property error why the asset could not be read.
 */
data class AssetDetailsUiState(
    val asset: Asset? = null,
    val loading: Boolean = false,
    val error: Throwable? = null,
    val rights: AssetRights = AssetRights(),
    val zone: ZoneId = ZoneId.systemDefault(),
) {
    val actions: List<AssetAction>
        get() = asset?.let(rights::detailActions).orEmpty()
}

sealed interface AssetDetailsEvent {
    data class OpenForm(val assetId: String) : AssetDetailsEvent

    data class OpenAssign(val assetId: String, val reassign: Boolean) : AssetDetailsEvent

    /** The asset was deleted. */
    data object Close : AssetDetailsEvent
}

/**
 * "Asset details": the asset with its photos and history, and at its foot the steps the viewer
 * may take. A guard cannot open it.
 */
@HiltViewModel(assistedFactory = AssetDetailsViewModel.Factory::class)
class AssetDetailsViewModel @AssistedInject constructor(
    @Assisted private val assetId: String,
    private val repository: AssetRepository,
    private val records: AssetRecords,
    private val sessionManager: SessionManager,
    private val mediaUrls: MediaUrls,
    messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(assetId: String): AssetDetailsViewModel
    }

    private val local = MutableStateFlow(Local())

    private val eventChannel = Channel<AssetDetailsEvent>(Channel.BUFFERED)

    val events: Flow<AssetDetailsEvent> = eventChannel.receiveAsFlow()

    val steps = AssetSteps(repository, messenger, viewModelScope, { state.value.rights }) { step, _ ->
        records.markChanged()
        if (step == AssetStep.DELETE) eventChannel.trySend(AssetDetailsEvent.Close) else load()
    }

    val state: StateFlow<AssetDetailsUiState> = combine(sessionManager.state, local, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(sessionManager.state.value, local.value))

    init {
        if (state.value.rights.canOpen) load()
        // A change made in the edit or the assign form is read again here.
        viewModelScope.launch { records.version.drop(1).collect { if (state.value.rights.canOpen) load() } }
    }

    private fun describe(session: SessionState, local: Local) = AssetDetailsUiState(
        asset = local.asset,
        loading = local.loading,
        error = local.error,
        rights = AssetRights.of(Access.of(session), session.user),
        zone = CompanyTime.zoneOf(session.user),
    )

    fun load() {
        local.update { it.copy(loading = true, error = null) }
        viewModelScope.launch {
            try {
                val asset = repository.asset(assetId)
                records.remember(asset)
                local.update { it.copy(asset = asset) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                local.update { it.copy(error = failure) }
            } finally {
                local.update { it.copy(loading = false) }
            }
        }
    }

    fun photoUrl(path: String?): String? = mediaUrls.fileUrl(path?.trim()?.ifEmpty { null })

    fun act(action: AssetAction) {
        val asset = local.value.asset ?: return
        if (action !in state.value.actions) return
        when (action) {
            AssetAction.EDIT -> eventChannel.trySend(AssetDetailsEvent.OpenForm(assetId))
            AssetAction.ASSIGN -> eventChannel.trySend(AssetDetailsEvent.OpenAssign(assetId, reassign = false))
            AssetAction.REASSIGN -> eventChannel.trySend(AssetDetailsEvent.OpenAssign(assetId, reassign = true))
            AssetAction.HISTORY -> steps.open(asset, AssetStep.HISTORY)
            AssetAction.RETURN -> steps.open(asset, AssetStep.RETURN)
            AssetAction.TOGGLE -> steps.open(asset, AssetStep.TOGGLE)
            AssetAction.DELETE -> steps.open(asset, AssetStep.DELETE)
            AssetAction.VIEW_DETAILS -> Unit
        }
    }

    private data class Local(val asset: Asset? = null, val loading: Boolean = false, val error: Throwable? = null)
}
