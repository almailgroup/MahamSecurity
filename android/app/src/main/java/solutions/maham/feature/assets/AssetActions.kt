package solutions.maham.feature.assets

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.asset.ASSET_ACTIVE
import solutions.maham.core.asset.ASSET_INACTIVE
import solutions.maham.core.asset.AssetHandoverBody
import solutions.maham.core.asset.AssetPerson
import solutions.maham.core.asset.AssetReturnBody
import solutions.maham.core.asset.AssetReturnTarget
import solutions.maham.core.asset.AssetRights
import solutions.maham.core.asset.AssetTextRules
import solutions.maham.core.asset.isActiveAsset
import solutions.maham.core.model.Asset
import solutions.maham.core.model.AssetHistoryEntry
import solutions.maham.core.repository.AssetRepository
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText

/** The step a dialog or a sheet of an asset takes. */
enum class AssetStep { RETURN, HANDOVER, TOGGLE, DELETE, HISTORY }

/**
 * An open dialog or sheet of one asset.
 *
 * @property showsReturnTarget a guard chooses whether the asset goes to the company or the site.
 * @property colleagues the employees a guard can hand the asset to; read when the sheet opens.
 * @property history the asset's events, read again when the sheet opens.
 * @property notesTooLong the notes were refused, once the step was confirmed.
 */
data class AssetStepDialog(
    val asset: Asset,
    val step: AssetStep,
    val showsReturnTarget: Boolean = false,
    val returnTarget: AssetReturnTarget = AssetReturnTarget.COMPANY,
    val colleagues: List<AssetPerson> = emptyList(),
    val colleaguesLoading: Boolean = false,
    val colleague: AssetPerson? = null,
    val history: List<AssetHistoryEntry> = emptyList(),
    val historyLoading: Boolean = false,
    val historyError: Throwable? = null,
    val notesTooLong: Boolean = false,
    val isWorking: Boolean = false,
)

/**
 * The steps the asset list and the asset details share: return, hand over to a colleague (a
 * guard), switch on or off, delete, and the history. After a step [onDone] is told which one,
 * for which asset.
 */
class AssetSteps(
    private val repository: AssetRepository,
    private val messenger: AppMessenger,
    private val scope: CoroutineScope,
    private val rights: () -> AssetRights,
    private val onDone: suspend (AssetStep, Asset) -> Unit,
) {
    /** The notes of a return or a handover. */
    val notes = TextFieldState()

    private val current = MutableStateFlow<AssetStepDialog?>(null)

    val dialog: StateFlow<AssetStepDialog?> = current.asStateFlow()

    private var loadJob: Job? = null

    fun open(asset: Asset, step: AssetStep) {
        notes.clearText()
        loadJob?.cancel()
        current.value = AssetStepDialog(asset = asset, step = step, showsReturnTarget = step == AssetStep.RETURN && rights().isGuard)
        when (step) {
            AssetStep.HANDOVER -> loadColleagues(asset)
            AssetStep.HISTORY -> loadHistory()
            else -> Unit
        }
    }

    // The guard's colleagues on the same site, without the one who holds the asset.
    private fun loadColleagues(asset: Asset) {
        current.update { it?.copy(colleaguesLoading = true) }
        loadJob = scope.launch {
            try {
                val people = repository.handoverColleagues().filter { it.id != asset.guardId }
                current.update { it?.copy(colleagues = people) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                current.update { it?.copy(colleaguesLoading = false) }
            }
        }
    }

    /** Reads the history again, as the Flutter sheet does each time it opens. */
    fun loadHistory() {
        val id = current.value?.asset?.id ?: return
        current.update { it?.copy(historyLoading = true, historyError = null) }
        loadJob = scope.launch {
            try {
                val asset = repository.asset(id)
                current.update { it?.copy(history = asset.history) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                current.update { it?.copy(historyError = failure) }
            } finally {
                current.update { it?.copy(historyLoading = false) }
            }
        }
    }

    fun chooseReturnTarget(target: AssetReturnTarget) = current.update { it?.copy(returnTarget = target) }

    fun chooseColleague(person: AssetPerson) = current.update { it?.copy(colleague = person) }

    fun dismiss() {
        if (current.value?.isWorking == true) return
        loadJob?.cancel()
        current.value = null
    }

    fun confirm() {
        val dialog = current.value ?: return
        val id = dialog.asset.id ?: return
        if (dialog.isWorking) return
        val text = notes.text.toString()
        val send: suspend () -> Unit = when (dialog.step) {
            AssetStep.RETURN -> {
                if (AssetTextRules.notesTooLong(text)) {
                    current.update { it?.copy(notesTooLong = true) }
                    return
                }
                val body = AssetReturnBody(
                    returnTo = dialog.returnTarget.value.takeIf { dialog.showsReturnTarget },
                    notes = text.trim().ifEmpty { null },
                )
                suspend { repository.returnAsset(id, body) }
            }
            AssetStep.HANDOVER -> {
                val colleague = dialog.colleague
                if (colleague == null) {
                    messenger.show(uiText(R.string.asset_please_select_employee), MessageKind.ERROR)
                    return
                }
                if (AssetTextRules.notesTooLong(text)) {
                    current.update { it?.copy(notesTooLong = true) }
                    return
                }
                val from = dialog.asset.guardId ?: return
                suspend { repository.handOver(id, AssetHandoverBody(fromGuardId = from, toGuardId = colleague.id, notes = text.trim().ifEmpty { null })) }
            }
            AssetStep.TOGGLE -> {
                val next = if (dialog.asset.isActiveAsset) ASSET_INACTIVE else ASSET_ACTIVE
                suspend { repository.setActive(id, next) }
            }
            AssetStep.DELETE -> suspend { repository.delete(id) }
            AssetStep.HISTORY -> return
        }
        current.update { it?.copy(isWorking = true, notesTooLong = false) }
        scope.launch {
            try {
                send()
                current.value = null
                dialog.step.successText?.let { messenger.showSuccess(uiText(it)) }
                onDone(dialog.step, dialog.asset)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
                current.update { it?.copy(isWorking = false) }
            }
        }
    }

    private val AssetStep.successText: Int?
        get() = when (this) {
            AssetStep.RETURN -> R.string.asset_returned_successfully
            AssetStep.HANDOVER -> R.string.asset_reassigned_successfully
            AssetStep.DELETE -> R.string.asset_deleted_successfully
            AssetStep.TOGGLE, AssetStep.HISTORY -> null
        }
}
