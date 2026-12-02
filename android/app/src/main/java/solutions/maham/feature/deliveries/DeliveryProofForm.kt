package solutions.maham.feature.deliveries

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.core.delivery.DeliveryProofDraft
import solutions.maham.core.delivery.DeliveryProofError
import solutions.maham.core.delivery.DeliveryProofMode
import solutions.maham.core.model.DeliveryType
import solutions.maham.core.repository.DeliveryRepository
import solutions.maham.core.task.AttachmentRules
import solutions.maham.core.task.LocalFile
import solutions.maham.core.time.TimeSource
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.reportPick

/**
 * The delivery form while it is open: "Report delivery", "Expect delivery" or "Received".
 *
 * @property error why "Save" did not send, shown under the form.
 * @property tooManyFiles the form already has its five files.
 * @property earliestDay, [latestDay] the days the expected date offers: from today to the
 *   first day of next year, as the Flutter sheet.
 */
data class DeliveryProofSheet(
    val draft: DeliveryProofDraft,
    val types: List<DeliveryType> = emptyList(),
    val typesLoading: Boolean = false,
    val error: DeliveryProofError? = null,
    val tooManyFiles: Boolean = false,
    val pickingDate: Boolean = false,
    val pickingTime: Boolean = false,
    val isSaving: Boolean = false,
    val earliestDay: LocalDate = LocalDate.MIN,
    val latestDay: LocalDate = LocalDate.MAX,
) {
    val canAddFiles: Boolean
        get() = draft.files.size < DeliveryProofDraft.MAX_FILES
}

/**
 * The delivery form, shared by the list (report or expect) and the details (received). Its
 * owner passes what "Save" does with the checked form; the sheet stays open until that worked.
 */
class DeliveryProofForm(
    private val scope: CoroutineScope,
    private val repository: DeliveryRepository,
    private val messenger: AppMessenger,
    private val time: TimeSource,
    private val zone: () -> ZoneId,
) {
    /** The comment field; it takes at most [DeliveryProofDraft.COMMENT_MAX] characters. */
    val comment = TextFieldState()

    private val mutableSheet = MutableStateFlow<DeliveryProofSheet?>(null)

    val sheet: StateFlow<DeliveryProofSheet?> = mutableSheet.asStateFlow()

    private fun edit(change: (DeliveryProofSheet) -> DeliveryProofSheet) = mutableSheet.update { it?.let(change) }

    fun open(mode: DeliveryProofMode) {
        comment.clearText()
        // The phone's today, as the Flutter date field offers it; the company's clock judges the moment.
        val today = LocalDate.now()
        mutableSheet.value = DeliveryProofSheet(
            draft = DeliveryProofDraft(mode),
            typesLoading = mode.needsType,
            earliestDay = today,
            latestDay = LocalDate.of(today.year + 1, 1, 1),
        )
        if (mode.needsType) loadTypes()
    }

    // An only type is chosen at once.
    private fun loadTypes() {
        scope.launch {
            try {
                val types = repository.activeTypes()
                edit { it.copy(types = types, draft = it.draft.copy(type = types.singleOrNull()), typesLoading = false) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (_: Exception) {
                edit { it.copy(typesLoading = false) }
            }
        }
    }

    fun close() {
        if (mutableSheet.value?.isSaving != true) mutableSheet.value = null
    }

    fun chooseType(type: DeliveryType) = edit { it.copy(draft = it.draft.copy(type = type), error = null) }

    /** True when another file fits; otherwise the form says so. */
    fun makeRoomForFile(): Boolean {
        val open = mutableSheet.value ?: return false
        if (open.canAddFiles) return true
        edit { it.copy(tooManyFiles = true) }
        return false
    }

    fun onFilesPicked(picked: List<LocalFile>) {
        val open = mutableSheet.value ?: return
        val rules = AttachmentRules.DELIVERY
        val result = rules.check(picked, open.draft.files.size)
        reportPick(messenger, result, rules)
        if (result.accepted.isEmpty()) return
        edit { it.copy(draft = it.draft.copy(files = it.draft.files + result.accepted), error = null, tooManyFiles = false) }
    }

    fun removeFile(file: LocalFile) = edit { it.copy(draft = it.draft.copy(files = it.draft.files - file), tooManyFiles = false) }

    fun pickDate() = edit { it.copy(pickingDate = true) }

    fun pickTime() = edit { it.copy(pickingTime = true) }

    fun closePickers() = edit { it.copy(pickingDate = false, pickingTime = false) }

    fun chooseDate(date: LocalDate) = edit { it.copy(draft = it.draft.copy(expectedDate = date), pickingDate = false, error = null) }

    fun chooseTime(clock: LocalTime) = edit { it.copy(draft = it.draft.copy(expectedTime = clock), pickingTime = false, error = null) }

    /**
     * Checks the form as the Flutter sheet does, then runs [send] with the form and its comment.
     * The sheet closes once [send] returns; a failure is shown and the sheet stays.
     */
    fun submit(send: suspend (DeliveryProofDraft) -> Unit) {
        val open = mutableSheet.value ?: return
        if (open.isSaving) return
        val draft = open.draft.copy(comment = comment.text.toString().trim())
        val error = draft.error(time.now(), zone())
        if (error != null) {
            edit { it.copy(error = error) }
            return
        }
        edit { it.copy(isSaving = true, error = null) }
        scope.launch {
            try {
                send(draft)
                mutableSheet.value = null
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
                edit { it.copy(isSaving = false) }
            }
        }
    }
}
