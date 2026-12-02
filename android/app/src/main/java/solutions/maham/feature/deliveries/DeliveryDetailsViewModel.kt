package solutions.maham.feature.deliveries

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
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.delivery.DeliveryProofMode
import solutions.maham.core.delivery.DeliveryRecords
import solutions.maham.core.delivery.DeliverySteps
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.Delivery
import solutions.maham.core.model.DeliveryPerson
import solutions.maham.core.model.Permission
import solutions.maham.core.repository.DeliveryRepository
import solutions.maham.core.repository.UploadRepository
import solutions.maham.core.repository.uploadDeliveryFiles
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText

/** The steps that ask for a comment in a dialog. */
enum class DeliveryCommentStep {
    /** "Accept", with an optional comment. */
    ACCEPT,

    /** "Approve", with the handling instructions, which are required. */
    APPROVE,

    /** "Complete", with an optional comment. */
    COMPLETE;

    val commentRequired: Boolean
        get() = this == APPROVE
}

/** The comment dialog of a step while it is open. */
data class DeliveryCommentDialog(val step: DeliveryCommentStep, val missingComment: Boolean = false, val isSending: Boolean = false)

/** "Transfer delivery" while it is open: the guards it can go to and the one chosen. */
data class DeliveryTransferSheet(
    val guards: List<DeliveryPerson> = emptyList(),
    val isLoading: Boolean = true,
    val chosen: DeliveryPerson? = null,
    val missingGuard: Boolean = false,
    val isSending: Boolean = false,
)

/**
 * @property canView a company role needs `delivery_view`.
 * @property error why the delivery could not be read; shown while there is none.
 */
data class DeliveryDetailsUiState(
    val canView: Boolean = true,
    val delivery: Delivery? = null,
    val isLoading: Boolean = true,
    val error: Throwable? = null,
    val steps: DeliverySteps = DeliverySteps(),
    val dialog: DeliveryCommentDialog? = null,
    val transfer: DeliveryTransferSheet? = null,
    val proof: DeliveryProofSheet? = null,
    val zone: ZoneId = ZoneId.systemDefault(),
)

sealed interface DeliveryDetailsEvent {
    /** The delivery was completed; the screen closes, as in the Flutter app. */
    data object Close : DeliveryDetailsEvent
}

/**
 * "Delivery details": the facts and the history of one delivery, and the step the signed-in
 * account can take now. Each step answers with the delivery as it is afterwards.
 */
@HiltViewModel(assistedFactory = DeliveryDetailsViewModel.Factory::class)
class DeliveryDetailsViewModel @AssistedInject constructor(
    @Assisted private val deliveryId: String,
    private val repository: DeliveryRepository,
    private val uploads: UploadRepository,
    private val records: DeliveryRecords,
    private val sessionManager: SessionManager,
    private val mediaUrls: MediaUrls,
    time: TimeSource,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(deliveryId: String): DeliveryDetailsViewModel
    }

    /** The comment of the step dialog and of the transfer. */
    val comment = TextFieldState()

    private val local = MutableStateFlow(Local(delivery = records.delivery(deliveryId)))

    /** The "Received" form. */
    val proofForm = DeliveryProofForm(viewModelScope, repository, messenger, time) { state.value.zone }

    private val eventChannel = Channel<DeliveryDetailsEvent>(Channel.BUFFERED)

    val events: Flow<DeliveryDetailsEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<DeliveryDetailsUiState> = combine(local, sessionManager.state, proofForm.sheet, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(local.value, sessionManager.state.value, proofForm.sheet.value))

    init {
        if (state.value.canView) load()
    }

    private fun describe(local: Local, session: SessionState, proof: DeliveryProofSheet?): DeliveryDetailsUiState {
        val user = session.user
        return DeliveryDetailsUiState(
            canView = Access.of(session).allows(Permission.DELIVERY_VIEW),
            delivery = local.delivery,
            isLoading = local.isLoading,
            error = local.error,
            steps = local.delivery?.let { DeliverySteps.of(user?.accountType, user?.id, it) } ?: DeliverySteps(),
            dialog = local.dialog,
            transfer = local.transfer,
            proof = proof,
            zone = CompanyTime.zoneOf(user),
        )
    }

    fun retry() = load()

    private fun load() {
        local.update { it.copy(isLoading = true, error = null) }
        viewModelScope.launch {
            try {
                val delivery = repository.delivery(deliveryId)
                records.remember(delivery)
                local.update { it.copy(delivery = delivery) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                local.update { it.copy(error = failure) }
                if (local.value.delivery != null) messenger.showError(failure)
            } finally {
                local.update { it.copy(isLoading = false) }
            }
        }
    }

    fun fileUrl(path: String): String? = mediaUrls.fileUrl(path)

    // Accept, approve, complete

    fun openStep(step: DeliveryCommentStep) {
        val steps = state.value.steps
        val allowed = when (step) {
            DeliveryCommentStep.ACCEPT -> steps.canAccept
            DeliveryCommentStep.APPROVE -> steps.canApprove
            DeliveryCommentStep.COMPLETE -> steps.canComplete
        }
        if (!allowed) return
        comment.clearText()
        local.update { it.copy(dialog = DeliveryCommentDialog(step)) }
    }

    fun closeStep() = local.update { if (it.dialog?.isSending == true) it else it.copy(dialog = null) }

    fun sendStep() {
        val dialog = local.value.dialog ?: return
        if (dialog.isSending) return
        val text = comment.text.toString().trim()
        if (dialog.step.commentRequired && text.isEmpty()) {
            local.update { it.copy(dialog = dialog.copy(missingComment = true)) }
            return
        }
        local.update { it.copy(dialog = dialog.copy(isSending = true, missingComment = false)) }
        viewModelScope.launch {
            try {
                val updated = when (dialog.step) {
                    DeliveryCommentStep.ACCEPT -> repository.accept(deliveryId, text)
                    DeliveryCommentStep.APPROVE -> repository.approve(deliveryId, text)
                    DeliveryCommentStep.COMPLETE -> repository.complete(deliveryId, text)
                }
                changed(updated)
                local.update { it.copy(dialog = null) }
                val message = when (dialog.step) {
                    DeliveryCommentStep.ACCEPT -> R.string.delivery_accepted_message
                    DeliveryCommentStep.APPROVE -> R.string.delivery_approved_message
                    DeliveryCommentStep.COMPLETE -> R.string.delivery_closed_message
                }
                messenger.showSuccess(uiText(message))
                if (dialog.step == DeliveryCommentStep.COMPLETE) eventChannel.trySend(DeliveryDetailsEvent.Close)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
                local.update { now -> now.copy(dialog = now.dialog?.copy(isSending = false)) }
            }
        }
    }

    private fun changed(delivery: Delivery) {
        records.remember(delivery)
        records.markChanged()
        local.update { it.copy(delivery = delivery) }
    }

    // Received

    fun openReceived() {
        if (state.value.steps.canReceive) proofForm.open(DeliveryProofMode.MARK_RECEIVED)
    }

    fun saveReceived() = proofForm.submit { draft ->
        val documents = uploads.uploadDeliveryFiles(draft.files)
        changed(repository.markReceived(deliveryId, draft.comment, documents))
        messenger.showSuccess(uiText(R.string.delivery_received_message))
    }

    // Transfer

    fun openTransfer() {
        if (!state.value.steps.canTransfer) return
        comment.clearText()
        local.update { it.copy(transfer = DeliveryTransferSheet()) }
        viewModelScope.launch {
            val guards = try {
                repository.assignableGuards(deliveryId)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (_: Exception) {
                // As the Flutter sheet: no list reads as "no other employee".
                emptyList()
            }
            local.update { now -> now.copy(transfer = now.transfer?.copy(guards = guards, isLoading = false)) }
        }
    }

    fun chooseGuard(guard: DeliveryPerson) = local.update { now -> now.copy(transfer = now.transfer?.copy(chosen = guard, missingGuard = false)) }

    fun closeTransfer() = local.update { if (it.transfer?.isSending == true) it else it.copy(transfer = null) }

    fun sendTransfer() {
        val sheet = local.value.transfer ?: return
        if (sheet.isSending) return
        val guard = sheet.chosen
        if (guard == null) {
            local.update { it.copy(transfer = sheet.copy(missingGuard = true)) }
            return
        }
        local.update { it.copy(transfer = sheet.copy(isSending = true)) }
        viewModelScope.launch {
            try {
                changed(repository.assign(deliveryId, guard.id, comment.text.toString()))
                local.update { it.copy(transfer = null) }
                messenger.showSuccess(uiText(R.string.delivery_transferred_message))
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
                local.update { now -> now.copy(transfer = now.transfer?.copy(isSending = false)) }
            }
        }
    }

    private data class Local(
        val delivery: Delivery?,
        val isLoading: Boolean = true,
        val error: Throwable? = null,
        val dialog: DeliveryCommentDialog? = null,
        val transfer: DeliveryTransferSheet? = null,
    )
}
