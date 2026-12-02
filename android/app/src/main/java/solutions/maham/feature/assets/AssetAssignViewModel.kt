package solutions.maham.feature.assets

import androidx.compose.foundation.text.input.TextFieldState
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
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.asset.AssetAssignDraft
import solutions.maham.core.asset.AssetAssignProblem
import solutions.maham.core.asset.AssetAssignTarget
import solutions.maham.core.asset.AssetPerson
import solutions.maham.core.asset.AssetRecords
import solutions.maham.core.asset.AssetRights
import solutions.maham.core.asset.AssetTextRules
import solutions.maham.core.model.Asset
import solutions.maham.core.model.SiteOption
import solutions.maham.core.repository.AssetRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.user
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText

/** Which pick list of the form is open. */
enum class AssetAssignPicker { SITE, TARGET, PERSON, ASSETS }

/**
 * @property allowed assigning needs `asset_assign` (everybody but a guard); moving an asset is
 *   for the company, a company role with `asset_assign` and a site supervisor.
 * @property missing the asset the form was opened for is no longer known.
 * @property people the supervisors or the employees to pick from, without the current holder.
 * @property assets the assets that may be given in this step.
 */
data class AssetAssignUiState(
    val draft: AssetAssignDraft,
    val allowed: Boolean = true,
    val missing: Boolean = false,
    val sites: List<SiteOption> = emptyList(),
    val sitesLoading: Boolean = false,
    val people: List<AssetPerson> = emptyList(),
    val peopleLoading: Boolean = false,
    val assets: List<Asset> = emptyList(),
    val assetsLoading: Boolean = false,
    val picker: AssetAssignPicker? = null,
    val isSaving: Boolean = false,
) {
    /** The people's field is shown: for a supervisor once a site is picked, for an employee too. */
    val showsPeople: Boolean
        get() = if (draft.toEmployee) draft.siteActor || draft.hasSite else draft.hasSite

    val selectedSite: SiteOption?
        get() = sites.firstOrNull { it.id == draft.siteId }

    val selectedPerson: AssetPerson?
        get() = people.firstOrNull { it.id == draft.userId }

    val selectedAssets: List<Asset>
        get() = assets.filter { it.id in draft.assetIds }

    val notesTooLong: Boolean
        get() = draft.submitted && AssetTextRules.notesTooLong(draft.notes)
}

sealed interface AssetAssignEvent {
    data object Saved : AssetAssignEvent
}

/**
 * "Assign Asset", "Assign to employee" and "Reassign Asset". The company picks a site and gives
 * assets of the pool to a site supervisor, or assets of the pool or of that site to an employee;
 * a site supervisor gives the assets of their sites to employees; moving an asset keeps it and
 * picks another person.
 */
@HiltViewModel(assistedFactory = AssetAssignViewModel.Factory::class)
class AssetAssignViewModel @AssistedInject constructor(
    @Assisted assetId: String?,
    @Assisted reassign: Boolean,
    private val repository: AssetRepository,
    private val records: AssetRecords,
    sessionManager: SessionManager,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(assetId: String?, reassign: Boolean): AssetAssignViewModel
    }

    private val preset: Asset? = assetId?.let(records::asset)
    private val missing = assetId != null && preset == null || (reassign && preset == null)
    private val rights = AssetRights.of(Access.of(sessionManager.state.value), sessionManager.state.value.user)
    private val allowed = !rights.isGuard && if (reassign) rights.canReassign else rights.canAssign

    val notes = TextFieldState()

    private val local = MutableStateFlow(Local(draft = AssetAssignDraft.start(rights.isSiteActor, reassign, preset)))

    private val eventChannel = Channel<AssetAssignEvent>(Channel.BUFFERED)

    val events: Flow<AssetAssignEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<AssetAssignUiState> = combine(local, snapshotFlow { notes.text.toString() }, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(local.value, ""))

    private var reloadJob: Job? = null

    init {
        if (allowed && !missing) {
            if (rights.isSiteActor) reload() else loadSites()
        }
    }

    private fun describe(local: Local, notesText: String) = AssetAssignUiState(
        draft = local.draft.copy(notes = notesText),
        allowed = allowed,
        missing = missing,
        sites = local.sites,
        sitesLoading = local.sitesLoading,
        people = local.people,
        peopleLoading = local.peopleLoading,
        assets = local.assets,
        assetsLoading = local.assetsLoading,
        picker = local.picker,
        isSaving = local.isSaving,
    )

    private fun loadSites() {
        local.update { it.copy(sitesLoading = true) }
        viewModelScope.launch {
            try {
                val sites = repository.sites()
                local.update { it.copy(sites = sites) }
                reload()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(sitesLoading = false) }
            }
        }
    }

    /** Reads the people and the assets the draft asks for; the newest request wins. */
    private fun reload() {
        val draft = local.value.draft
        reloadJob?.cancel()
        local.update { it.copy(peopleLoading = draft.loadsPeople, assetsLoading = draft.loadsAssets, people = emptyList()) }
        reloadJob = viewModelScope.launch {
            try {
                val people = when {
                    !draft.loadsPeople -> emptyList()
                    draft.toSupervisor -> repository.siteSupervisors(draft.siteId.orEmpty())
                    else -> repository.employees(draft.employeeSiteId)
                }
                val assets = if (draft.loadsAssets) repository.assignableAssets(draft.assetStatus) else null
                local.update { now ->
                    val offered = assets?.let(now.draft::offered)
                    now.copy(
                        people = now.draft.offeredPeople(people),
                        assets = offered ?: now.assets,
                        draft = offered?.let(now.draft::keepingAssets) ?: now.draft,
                    )
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(peopleLoading = false, assetsLoading = false) }
            }
        }
    }

    // Pickers

    fun openPicker(picker: AssetAssignPicker) {
        val state = state.value
        val ready = when (picker) {
            AssetAssignPicker.SITE -> !state.sitesLoading
            AssetAssignPicker.TARGET -> state.draft.hasSite
            AssetAssignPicker.PERSON -> !state.peopleLoading && state.people.isNotEmpty()
            AssetAssignPicker.ASSETS -> !state.draft.reassign && !state.assetsLoading && (state.draft.siteActor || state.draft.hasSite)
        }
        if (ready) local.update { it.copy(picker = picker) }
    }

    fun closePicker() = local.update { it.copy(picker = null) }

    fun chooseSite(site: SiteOption) {
        local.update { it.copy(draft = it.draft.withSite(site.id), picker = null, assets = if (it.draft.reassign) it.assets else emptyList()) }
        reload()
    }

    fun chooseTarget(target: AssetAssignTarget) {
        val changed = local.value.draft.target != target
        local.update { it.copy(draft = it.draft.withTarget(target), picker = null, assets = if (it.draft.reassign || !changed) it.assets else emptyList()) }
        if (changed) reload()
    }

    fun choosePerson(person: AssetPerson) = local.update { it.copy(draft = it.draft.copy(userId = person.id), picker = null) }

    fun toggleAsset(asset: Asset) {
        val id = asset.id ?: return
        local.update { it.copy(draft = it.draft.toggleAsset(id)) }
    }

    // Submit

    /**
     * The fields show their problems first, as the Flutter form validates; a step that passes
     * them but still lacks something says so in a message.
     */
    fun submit() {
        if (!allowed || missing || local.value.isSaving) return
        local.update { it.copy(draft = it.draft.copy(submitted = true)) }
        val state = state.value
        val draft = state.draft
        val fieldFails = (!draft.siteActor && !draft.hasSite) ||
            (state.showsPeople && !state.peopleLoading && state.people.isNotEmpty() && draft.userId.isNullOrEmpty()) ||
            (!draft.reassign && draft.assetIds.isEmpty()) ||
            AssetTextRules.notesTooLong(draft.notes)
        if (fieldFails) return
        val problem = when (draft.problem()) {
            AssetAssignProblem.ASSETS -> R.string.asset_please_select_assets
            AssetAssignProblem.SITE -> R.string.please_select_site
            AssetAssignProblem.PERSON -> if (draft.toEmployee) R.string.asset_please_select_employee else R.string.asset_please_select_supervisor
            AssetAssignProblem.NOTES, null -> null
        }
        if (problem != null) {
            messenger.show(uiText(problem), MessageKind.ERROR)
            return
        }
        val body = draft.body() ?: return
        local.update { it.copy(isSaving = true) }
        viewModelScope.launch {
            try {
                repository.assign(body)
                messenger.showSuccess(uiText(if (draft.reassign) R.string.asset_reassigned_successfully else R.string.asset_assigned_successfully))
                records.markChanged()
                eventChannel.trySend(AssetAssignEvent.Saved)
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
        val draft: AssetAssignDraft,
        val sites: List<SiteOption> = emptyList(),
        val sitesLoading: Boolean = false,
        val people: List<AssetPerson> = emptyList(),
        val peopleLoading: Boolean = false,
        val assets: List<Asset> = emptyList(),
        val assetsLoading: Boolean = false,
        val picker: AssetAssignPicker? = null,
        val isSaving: Boolean = false,
    )
}
