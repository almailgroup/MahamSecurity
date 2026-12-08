package solutions.maham.feature.visitors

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
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Visitor
import solutions.maham.core.model.VisitorScan
import solutions.maham.core.network.ApiConfig
import solutions.maham.core.repository.VisitorCheckOut
import solutions.maham.core.repository.VisitorRepository
import solutions.maham.core.repository.checkOut
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.core.visitor.VisitorPass
import solutions.maham.core.visitor.VisitorRecords
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText

/**
 * @property isLoading the visitor and its scans are being read.
 * @property error why the visitor could not be read; only shown while there is no visitor.
 * @property canEdit a guard changes visitors.
 * @property canCheckOut a guard checks out a visitor still inside, in one tap.
 * @property isCheckingOut the check-out is being saved.
 * @property passAddress what the QR code of the pass holds.
 */
data class VisitorDetailsUiState(
    val visitor: Visitor? = null,
    val scans: List<VisitorScan> = emptyList(),
    val isLoading: Boolean = true,
    val error: Throwable? = null,
    val canEdit: Boolean = false,
    val canCheckOut: Boolean = false,
    val isCheckingOut: Boolean = false,
    val passAddress: String? = null,
    val zone: ZoneId = ZoneId.systemDefault(),
)

sealed interface VisitorDetailsEvent {
    /**
     * The edit form of [visitorId] with the check-out set to now: the check-out needs the
     * visitor's civil ID or passport completed first.
     */
    data class OpenFormToCheckOut(val visitorId: String) : VisitorDetailsEvent
}

/**
 * One visitor ("Visitor Entry"): the facts, who registered them where, the civil ID and passport
 * pages, the vehicles, the pass QR code and the scans of the pass. The row the log handed over
 * shows at once; the visitor is read again with its files filled in.
 */
@HiltViewModel(assistedFactory = VisitorDetailsViewModel.Factory::class)
class VisitorDetailsViewModel @AssistedInject constructor(
    @Assisted private val visitorId: String,
    private val repository: VisitorRepository,
    private val records: VisitorRecords,
    private val sessionManager: SessionManager,
    private val mediaUrls: MediaUrls,
    private val apiConfig: ApiConfig,
    private val time: TimeSource,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(visitorId: String): VisitorDetailsViewModel
    }

    private val local = MutableStateFlow(Local(visitor = records.visitor(visitorId)))

    private val eventChannel = Channel<VisitorDetailsEvent>(Channel.BUFFERED)

    val events: Flow<VisitorDetailsEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<VisitorDetailsUiState> = combine(local, sessionManager.state, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(local.value, sessionManager.state.value))

    init {
        load()
    }

    private fun describe(local: Local, session: SessionState): VisitorDetailsUiState {
        val guard = session.user?.accountType == AccountType.GUARD
        return VisitorDetailsUiState(
            visitor = local.visitor,
            scans = local.scans,
            isLoading = local.isLoading,
            error = local.error,
            canEdit = guard,
            canCheckOut = guard && local.visitor?.isCheckedIn == true,
            isCheckingOut = local.isCheckingOut,
            passAddress = local.visitor?.let { VisitorPass.address(apiConfig.baseUrl.toString(), it) },
            zone = CompanyTime.zoneOf(session.user),
        )
    }

    fun retry() = load()

    /**
     * "Check-out": saved at once, with no question, with the visitor's stored civil ID or passport
     * and its pages, which the server asks for on every change. Without a usable one nothing is
     * sent, and the edit form opens with the check-out set to now, to complete the visitor there.
     */
    fun checkOut() {
        if (!state.value.canCheckOut || local.value.isCheckingOut) return
        local.update { it.copy(isCheckingOut = true) }
        viewModelScope.launch {
            try {
                when (val result = repository.checkOut(visitorId, time.now(), state.value.zone)) {
                    VisitorCheckOut.Saved -> {
                        messenger.showSuccess(uiText(R.string.visitor_updated_successfully))
                        records.markChanged()
                        load()
                    }
                    VisitorCheckOut.Gone -> messenger.show(uiText(R.string.no_data_found), MessageKind.ERROR)
                    is VisitorCheckOut.Incomplete -> {
                        records.remember(result.visitor)
                        eventChannel.trySend(VisitorDetailsEvent.OpenFormToCheckOut(result.visitor.id))
                        messenger.show(uiText(R.string.visitor_check_out_needs_identity), MessageKind.INFO)
                    }
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isCheckingOut = false) }
            }
        }
    }

    private fun load() {
        local.update { it.copy(isLoading = true, error = null) }
        viewModelScope.launch {
            try {
                val history = repository.history(visitorId)
                val read = history.visitor
                local.update { now ->
                    val merged = read?.let { mergeFiles(it, now.visitor) } ?: now.visitor
                    merged?.let(records::remember)
                    now.copy(visitor = merged, scans = history.scans, error = if (merged == null) MissingVisitor() else null)
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                // The row from the log still shows; only the scans are missing, as in the Flutter screen.
                local.update { it.copy(error = failure) }
            } finally {
                local.update { it.copy(isLoading = false) }
            }
        }
    }

    // The files the server fills in win; where it sends none, those of the row stay.
    private fun mergeFiles(read: Visitor, shown: Visitor?): Visitor {
        if (shown == null) return read
        return read.copy(
            civilIdImages = read.civilIdImages.ifEmpty { shown.civilIdImages },
            passportImages = read.passportImages.ifEmpty { shown.passportImages },
            legacyDocuments = read.legacyDocuments.ifEmpty { shown.legacyDocuments },
        )
    }

    fun fileUrl(path: String): String? = mediaUrls.visitorFileUrl(path)

    /** The answer named no visitor. */
    private class MissingVisitor : IllegalStateException("No visitor")

    private data class Local(
        val visitor: Visitor?,
        val scans: List<VisitorScan> = emptyList(),
        val isLoading: Boolean = true,
        val error: Throwable? = null,
        val isCheckingOut: Boolean = false,
    )
}
