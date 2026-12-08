package solutions.maham.feature.bulletins

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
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
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.bulletin.BulletinKind
import solutions.maham.core.bulletin.BulletinListQuery
import solutions.maham.core.bulletin.BulletinRights
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.Bulletin
import solutions.maham.core.network.ApiJson
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.Pager
import solutions.maham.core.policy.PolicyAudience
import solutions.maham.core.policy.PolicyFilter
import solutions.maham.core.policy.PolicyListType
import solutions.maham.core.policy.PolicyStatusFilter
import solutions.maham.core.repository.BulletinRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.designsystem.component.onSearchSettled
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.reportFileUnavailable
import solutions.maham.designsystem.text.uiText

/** The search as the Flutter lists send it: trimmed, nothing when blank. */
internal fun bulletinSearchTerm(typed: CharSequence): String? = typed.toString().trim().takeIf { it.isNotEmpty() }

/** @property zone the company's clock, on which the moment an item was made is shown. */
data class MyBulletinsUiState(
    val kind: BulletinKind,
    val list: PagedList<Bulletin> = PagedList(),
    val zone: ZoneId = ZoneId.systemDefault(),
)

/**
 * "My News" and "My Announcements": the active items addressed to the signed-in user, newest
 * first, searched by their English title and description.
 */
@HiltViewModel(assistedFactory = MyBulletinsViewModel.Factory::class)
class MyBulletinsViewModel @AssistedInject constructor(
    @Assisted private val kind: BulletinKind,
    private val repository: BulletinRepository,
    sessionManager: SessionManager,
    private val mediaUrls: MediaUrls,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(kind: BulletinKind): MyBulletinsViewModel
    }

    private val zone = CompanyTime.zoneOf(sessionManager.state.value.user)

    /** The search box; the list follows it once the user stops typing. */
    val search = TextFieldState()

    private val pager = Pager { page, pageSize ->
        repository.bulletins(kind, page, pageSize, BulletinListQuery(PolicyListType.ASSIGNED, search = bulletinSearchTerm(search.text)))
    }

    val state: StateFlow<MyBulletinsUiState> = pager.state
        .map { MyBulletinsUiState(kind = kind, list = it, zone = zone) }
        .stateIn(viewModelScope, SharingStarted.Eagerly, MyBulletinsUiState(kind = kind, zone = zone))

    init {
        refresh()
        viewModelScope.launch { search.onSearchSettled { pager.refresh() } }
    }

    fun refresh() {
        viewModelScope.launch { pager.refresh() }
    }

    fun loadMore() {
        viewModelScope.launch { pager.loadMore() }
    }

    fun retry() {
        viewModelScope.launch { pager.retry() }
    }

    /** The address of a stored file, or null when it has none. */
    fun fileUrl(path: String?): String? = mediaUrls.fileUrl(path)

    /** Nothing on the phone can open a file. */
    fun fileUnavailable() = messenger.reportFileUnavailable()
}

/** A change to one item that waits for the user to confirm it in a dialog. */
sealed interface BulletinConfirmation {
    val bulletin: Bulletin

    /** Make an active item inactive, or the other way round. */
    data class ChangeStatus(override val bulletin: Bulletin) : BulletinConfirmation

    data class Delete(override val bulletin: Bulletin) : BulletinConfirmation
}

/**
 * @property rights what the signed-in user may do; without [BulletinRights.canView] the screen is refused.
 * @property filterDraft the filter sheet while it is open, with what has been chosen so far.
 * @property confirmation the dialog on screen; [isWorking] while its change is being sent.
 */
data class CompanyBulletinsUiState(
    val kind: BulletinKind,
    val rights: BulletinRights,
    val list: PagedList<Bulletin> = PagedList(),
    val filter: PolicyFilter = PolicyFilter(),
    val filterDraft: PolicyFilter? = null,
    val confirmation: BulletinConfirmation? = null,
    val isWorking: Boolean = false,
    val zone: ZoneId = ZoneId.systemDefault(),
)

sealed interface CompanyBulletinsEvent {
    /** Opens the form, for a new item or for changing [bulletinJson], the item as JSON. */
    data class OpenForm(val bulletinJson: String?) : CompanyBulletinsEvent
}

/**
 * The company's own news or announcements ("Create News", "Create Announcement"): page by
 * page, newest first, searched, narrowed by audience and status, and made, changed, switched
 * on and off and deleted by those whose role allows it.
 */
@HiltViewModel(assistedFactory = CompanyBulletinsViewModel.Factory::class)
class CompanyBulletinsViewModel @AssistedInject constructor(
    @Assisted private val kind: BulletinKind,
    private val repository: BulletinRepository,
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
    private val mediaUrls: MediaUrls,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(kind: BulletinKind): CompanyBulletinsViewModel
    }

    private val zone = CompanyTime.zoneOf(sessionManager.state.value.user)

    /** The search box; the list follows it once the user stops typing. */
    val search = TextFieldState()

    // News and announcements each keep their own filter.
    private val remembered = sessionManager.filterMemory.forList(CompanyBulletinsViewModel::class, PolicyFilter(), context = kind.name)

    private val choices = MutableStateFlow(Choices(filter = remembered.initial))

    private val pager = Pager { page, pageSize ->
        repository.bulletins(
            kind,
            page,
            pageSize,
            BulletinListQuery(PolicyListType.CREATED, search = bulletinSearchTerm(search.text), filter = choices.value.filter),
        )
    }

    private val eventChannel = Channel<CompanyBulletinsEvent>(Channel.BUFFERED)

    val events: Flow<CompanyBulletinsEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<CompanyBulletinsUiState> = combine(pager.state, sessionManager.state, choices, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(pager.state.value, sessionManager.state.value, choices.value))

    init {
        // Also when the permission arrives while the screen is open.
        viewModelScope.launch {
            sessionManager.state.map { rightsOf(it).canView }.distinctUntilChanged().collect { allowed -> if (allowed) refresh() }
        }
        viewModelScope.launch { search.onSearchSettled { if (state.value.rights.canView) pager.refresh() } }
    }

    private fun rightsOf(session: SessionState) = BulletinRights.of(kind, Access.of(session))

    private fun describe(list: PagedList<Bulletin>, session: SessionState, choices: Choices) = CompanyBulletinsUiState(
        kind = kind,
        rights = rightsOf(session),
        list = list,
        filter = choices.filter,
        filterDraft = choices.draft,
        confirmation = choices.confirmation,
        isWorking = choices.isWorking,
        zone = zone,
    )

    fun refresh() {
        if (!state.value.rights.canView) return
        viewModelScope.launch { pager.refresh() }
    }

    fun loadMore() {
        viewModelScope.launch { pager.loadMore() }
    }

    fun retry() {
        viewModelScope.launch { pager.retry() }
    }

    fun fileUrl(path: String?): String? = mediaUrls.fileUrl(path)

    /** Nothing on the phone can open a file. */
    fun fileUnavailable() = messenger.reportFileUnavailable()

    fun add() {
        if (!state.value.rights.canAdd) return
        eventChannel.trySend(CompanyBulletinsEvent.OpenForm(bulletinJson = null))
    }

    fun edit(bulletin: Bulletin) {
        if (!state.value.rights.canEdit || bulletin.id.isNullOrEmpty()) return
        eventChannel.trySend(CompanyBulletinsEvent.OpenForm(ApiJson.encodeToString(Bulletin.serializer(), bulletin)))
    }

    fun askToChangeStatus(bulletin: Bulletin) {
        if (!state.value.rights.canChangeStatus) return
        choices.update { it.copy(confirmation = BulletinConfirmation.ChangeStatus(bulletin)) }
    }

    fun askToDelete(bulletin: Bulletin) {
        if (!state.value.rights.canDelete) return
        choices.update { it.copy(confirmation = BulletinConfirmation.Delete(bulletin)) }
    }

    fun dismissConfirmation() {
        if (choices.value.isWorking) return
        choices.update { it.copy(confirmation = null) }
    }

    /** Sends the confirmed change and shows it in the list without loading the list again. */
    fun confirm() {
        val confirmation = choices.value.confirmation ?: return
        val id = confirmation.bulletin.id ?: return
        if (choices.value.isWorking) return
        choices.update { it.copy(isWorking = true) }
        viewModelScope.launch {
            try {
                when (confirmation) {
                    is BulletinConfirmation.ChangeStatus -> {
                        repository.toggleStatus(kind, id)
                        pager.edit { items -> items.map { if (it.id == id) it.toggled() else it } }
                        messenger.showSuccess(uiText(R.string.status_changed))
                    }
                    is BulletinConfirmation.Delete -> {
                        repository.delete(kind, id)
                        pager.edit { items -> items.filterNot { it.id == id } }
                        messenger.showSuccess(uiText(kind.deletedMessage))
                    }
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                choices.update { it.copy(confirmation = null, isWorking = false) }
            }
        }
    }

    fun openFilter() {
        choices.update { it.copy(draft = it.filter) }
    }

    fun dismissFilter() {
        choices.update { it.copy(draft = null) }
    }

    fun chooseAudience(audience: PolicyAudience?) {
        choices.update { now -> now.copy(draft = now.draft?.copy(audience = audience)) }
    }

    fun chooseStatus(status: PolicyStatusFilter) {
        choices.update { now -> now.copy(draft = now.draft?.copy(status = status)) }
    }

    fun applyFilter() {
        val draft = choices.value.draft ?: return
        choices.update { it.copy(filter = draft, draft = null) }
        remembered.keep(choices.value.filter)
        refresh()
    }

    fun clearFilter() {
        choices.update { it.copy(filter = PolicyFilter(), draft = null) }
        remembered.keep(choices.value.filter)
        refresh()
    }

    /** "Clear" on a list that nothing matches: the filter and the search come out, and the list loads once. */
    fun clearFilterAndSearch() {
        choices.update { it.copy(filter = PolicyFilter(), draft = null) }
        remembered.keep(choices.value.filter)
        if (search.text.isNotEmpty()) search.clearText() else refresh()
    }

    private data class Choices(
        val filter: PolicyFilter = PolicyFilter(),
        val draft: PolicyFilter? = null,
        val confirmation: BulletinConfirmation? = null,
        val isWorking: Boolean = false,
    )
}
