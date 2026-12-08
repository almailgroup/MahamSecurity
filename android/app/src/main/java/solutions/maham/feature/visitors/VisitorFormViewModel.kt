package solutions.maham.feature.visitors

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.setTextAndPlaceCursorAtEnd
import androidx.compose.runtime.snapshotFlow
import androidx.compose.runtime.snapshots.Snapshot
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import java.io.File
import java.time.LocalDate
import java.time.LocalTime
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
import solutions.maham.R
import solutions.maham.core.country.Country
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.Visitor
import solutions.maham.core.model.VisitorFile
import solutions.maham.core.repository.UploadRepository
import solutions.maham.core.repository.VisitorRepository
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.user
import solutions.maham.core.task.AttachmentKind
import solutions.maham.core.task.AttachmentRules
import solutions.maham.core.task.LocalFile
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.core.time.dayAt
import solutions.maham.core.visitor.VisitorDraft
import solutions.maham.core.visitor.VisitorFormMode
import solutions.maham.core.visitor.VisitorPurpose
import solutions.maham.core.visitor.VisitorRecords
import solutions.maham.core.visitor.VisitorVehicleEntry
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText

/** Which day or time of the edit form is being picked. */
enum class VisitorFormPick { CHECK_IN_DAY, CHECK_IN_TIME, CHECK_OUT_DAY, CHECK_OUT_TIME }

/** What a photo is being picked for. */
sealed interface VisitorFileTarget {
    data object CivilId : VisitorFileTarget

    data object Passport : VisitorFileTarget

    data class Vehicle(val key: Int) : VisitorFileTarget
}

/**
 * The purpose list while it is open, with the choice not yet confirmed.
 *
 * @property showsErrors "Continue" was tapped before a purpose, or the reason "Other" needs, was given.
 */
data class VisitorPurposeSheet(val selected: VisitorPurpose?, val showsErrors: Boolean = false)

/**
 * @property canOpen only a guard registers and changes visitors.
 * @property isLoading the visitor being changed is being read; the form is not shown yet.
 * @property missing the visitor being changed could not be read.
 * @property showVehicleErrors set by "Add Vehicle" while a row is incomplete, as in Flutter.
 * @property showsAllErrors a tap on the unfinished form asked for every message, typed in or not.
 * @property readingPlateFor the vehicle row whose photo is being read for its number.
 */
data class VisitorFormUiState(
    val draft: VisitorDraft,
    val canOpen: Boolean = true,
    val isLoading: Boolean = false,
    val missing: Boolean = false,
    val purposeSheet: VisitorPurposeSheet? = null,
    val picking: VisitorFormPick? = null,
    val choosingSourceFor: VisitorFileTarget? = null,
    val choosingCountry: Boolean = false,
    val showVehicleErrors: Boolean = false,
    val showsAllErrors: Boolean = false,
    val readingPlateFor: Int? = null,
    val isSaving: Boolean = false,
    val today: LocalDate = LocalDate.MIN,
    val zone: ZoneId = ZoneId.systemDefault(),
) {
    val mode: VisitorFormMode
        get() = draft.mode

    val canSave: Boolean
        get() = canOpen && !isLoading && !missing && !isSaving && draft.isValid

    val purposeMissing: Boolean
        get() = showsAllErrors && draft.purpose == null

    /** "Continue" of the purpose list: a purpose, and for "Other" a reason of two characters or more. */
    fun canConfirmPurpose(reason: String): Boolean {
        val selected = purposeSheet?.selected ?: return false
        return selected != VisitorPurpose.OTHER || reason.trim().length >= VisitorDraft.REASON_MIN
    }
}

sealed interface VisitorFormEvent {
    data object Saved : VisitorFormEvent
}

/**
 * "Add Visitor Entry" and "Edit Visitor Entry", the guard's form. Its button is enabled once
 * every rule of the Flutter form holds: a name, a mobile number or an email, a purpose, a civil
 * ID or a passport number with its pages, and complete vehicles.
 */
@HiltViewModel(assistedFactory = VisitorFormViewModel.Factory::class)
class VisitorFormViewModel @AssistedInject constructor(
    @Assisted private val route: VisitorFormRoute,
    private val repository: VisitorRepository,
    private val uploads: UploadRepository,
    private val records: VisitorRecords,
    private val plates: PlateTextReader,
    sessionManager: SessionManager,
    private val time: TimeSource,
    private val mediaUrls: MediaUrls,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(route: VisitorFormRoute): VisitorFormViewModel
    }

    private val zone: ZoneId = CompanyTime.zoneOf(sessionManager.state.value.user)
    private val canOpen = sessionManager.state.value.user?.accountType == AccountType.GUARD
    private val visitorId = route.visitorId?.takeIf { it.isNotEmpty() }
    private val mode = if (visitorId != null) VisitorFormMode.EDIT else VisitorFormMode.ADD

    // A one-tap check-out the server would refuse: the guard completes the visitor here.
    private val checkOutNow = route.checkOutNow && visitorId != null

    val name = TextFieldState()
    val mobile = TextFieldState()
    val email = TextFieldState()
    val civilId = TextFieldState()
    val passportNumber = TextFieldState()
    val notes = TextFieldState()

    /** The reason of the purpose "Other", typed in the purpose list. */
    val reason = TextFieldState()

    private val form = MutableStateFlow(
        Local(
            draft = if (mode == VisitorFormMode.ADD) VisitorDraft.add(route.siteId.orEmpty()) else VisitorDraft(mode = mode),
            // Every field says at once what it needs, so the guard sees what keeps the check-out back.
            showsAllErrors = checkOutNow,
        ),
    )

    private val texts = snapshotFlow {
        Texts(
            name = name.text.toString(),
            mobile = mobile.text.toString(),
            email = email.text.toString(),
            civilId = civilId.text.toString(),
            passportNumber = passportNumber.text.toString(),
            notes = notes.text.toString(),
        )
    }

    private val eventChannel = Channel<VisitorFormEvent>(Channel.BUFFERED)

    val events: Flow<VisitorFormEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<VisitorFormUiState> = combine(form, texts, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(form.value, currentTexts()))

    init {
        val known = visitorId?.let(records::visitor)
        when {
            mode == VisitorFormMode.ADD -> trackTouches()
            known != null -> {
                fill(opening(known))
                loadStored(fillWhenRead = false)
            }
            else -> {
                form.update { it.copy(isLoading = true) }
                loadStored(fillWhenRead = true)
            }
        }
    }

    private fun currentTexts() = Texts(
        name = name.text.toString(),
        mobile = mobile.text.toString(),
        email = email.text.toString(),
        civilId = civilId.text.toString(),
        passportNumber = passportNumber.text.toString(),
        notes = notes.text.toString(),
    )

    private fun describe(local: Local, texts: Texts) = VisitorFormUiState(
        draft = local.draft.copy(
            name = texts.name,
            mobile = texts.mobile,
            email = texts.email,
            civilId = texts.civilId,
            passportNumber = texts.passportNumber,
            notes = texts.notes,
        ),
        canOpen = canOpen,
        isLoading = local.isLoading,
        missing = local.missing,
        purposeSheet = local.purposeSheet,
        picking = local.picking,
        choosingSourceFor = local.choosingSourceFor,
        choosingCountry = local.choosingCountry,
        showVehicleErrors = local.showVehicleErrors,
        showsAllErrors = local.showsAllErrors,
        readingPlateFor = local.readingPlateFor,
        isSaving = local.isSaving,
        today = time.now().dayAt(zone),
        zone = zone,
    )

    private fun edit(change: (VisitorDraft) -> VisitorDraft) = form.update { it.copy(draft = change(it.draft)) }

    /** Puts a whole draft into the form, its texts into the fields. */
    private fun fill(draft: VisitorDraft) {
        name.setTextAndPlaceCursorAtEnd(draft.name)
        mobile.setTextAndPlaceCursorAtEnd(draft.mobile)
        email.setTextAndPlaceCursorAtEnd(draft.email)
        civilId.setTextAndPlaceCursorAtEnd(draft.civilId)
        passportNumber.setTextAndPlaceCursorAtEnd(draft.passportNumber)
        notes.setTextAndPlaceCursorAtEnd(draft.notes)
        // Let the texts reach the form state now, not only with the next frame.
        Snapshot.sendApplyNotifications()
        form.update { it.copy(draft = draft) }
        trackTouches()
    }

    // A field shows its error once the user has changed it, as the Flutter fields do.
    private fun trackTouches() {
        viewModelScope.launch { snapshotFlow { name.text.toString() }.drop(1).collect { edit { it.copy(nameTouched = true) } } }
        viewModelScope.launch { snapshotFlow { mobile.text.toString() }.drop(1).collect { edit { it.copy(mobileTouched = true) } } }
        viewModelScope.launch { snapshotFlow { email.text.toString() }.drop(1).collect { edit { it.copy(emailTouched = true) } } }
        viewModelScope.launch {
            snapshotFlow { passportNumber.text.toString() }.drop(1).collect { edit { it.copy(passportTouched = true) } }
        }
        viewModelScope.launch { snapshotFlow { notes.text.toString() }.drop(1).collect { edit { it.copy(notesTouched = true) } } }
    }

    /** The stored [visitor] in the form; opened to check it out, with the check-out at now unless one is stored. */
    private fun opening(visitor: Visitor): VisitorDraft {
        val draft = VisitorDraft.edit(visitor, zone)
        return if (checkOutNow && draft.checkOutDate == null) draft.withCheckOutAt(time.now(), zone) else draft
    }

    // The visitor with its pages and vehicle photos, which the log does not send.
    private fun loadStored(fillWhenRead: Boolean) {
        val id = visitorId ?: return
        viewModelScope.launch {
            try {
                val visitor = repository.history(id).visitor
                when {
                    visitor == null && fillWhenRead -> form.update { it.copy(missing = true) }
                    visitor == null -> Unit
                    fillWhenRead -> fill(opening(visitor))
                    else -> edit { VisitorDraft.withStoredFiles(it, visitor) }
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
                if (fillWhenRead) form.update { it.copy(missing = true) }
            } finally {
                form.update { it.copy(isLoading = false) }
            }
        }
    }

    fun fileUrl(path: String): String? = mediaUrls.visitorFileUrl(path)

    // Mobile

    fun openCountries() = form.update { it.copy(choosingCountry = true) }

    fun closeCountries() = form.update { it.copy(choosingCountry = false) }

    fun chooseCountry(country: Country) {
        edit { it.copy(country = country) }
        closeCountries()
    }

    // Purpose

    fun openPurposes() {
        reason.setTextAndPlaceCursorAtEnd(form.value.draft.reason)
        form.update { it.copy(purposeSheet = VisitorPurposeSheet(selected = it.draft.purpose)) }
    }

    fun selectPurpose(purpose: VisitorPurpose) = form.update { it.copy(purposeSheet = it.purposeSheet?.copy(selected = purpose)) }

    fun closePurposes() = form.update { it.copy(purposeSheet = null) }

    /** A tap on "Continue" before a purpose, or the reason of "Other", was given. */
    fun showPurposeErrors() = form.update { it.copy(purposeSheet = it.purposeSheet?.copy(showsErrors = true)) }

    fun confirmPurpose() {
        val selected = form.value.purposeSheet?.selected ?: return
        if (!state.value.canConfirmPurpose(reason.text.toString())) return
        edit { it.withPurpose(selected, reason.text.toString()) }
        closePurposes()
    }

    // Days and times of a visitor being changed

    fun pick(field: VisitorFormPick) {
        val draft = form.value.draft
        when (field) {
            VisitorFormPick.CHECK_IN_DAY -> Unit
            VisitorFormPick.CHECK_IN_TIME, VisitorFormPick.CHECK_OUT_DAY -> if (draft.checkInDate == null) {
                messenger.show(uiText(R.string.please_first_select_check_in_date), MessageKind.ERROR)
                return
            }
            VisitorFormPick.CHECK_OUT_TIME -> if (draft.checkOutDate == null) {
                messenger.show(uiText(R.string.please_first_select_check_out_date), MessageKind.ERROR)
                return
            }
        }
        form.update { it.copy(picking = field) }
    }

    fun closePick() = form.update { it.copy(picking = null) }

    /**
     * The days a picker offers, as the Flutter form: from the day already chosen (or the
     * company's today) for the check-in, from the check-in day for the check-out, and up to
     * [VisitorDraft.DAYS_AHEAD] days after that.
     */
    fun dayRange(field: VisitorFormPick): ClosedRange<LocalDate> {
        val draft = form.value.draft
        val start = when (field) {
            VisitorFormPick.CHECK_OUT_DAY -> draft.checkInDate ?: state.value.today
            else -> draft.checkInDate ?: state.value.today
        }
        return start..start.plusDays(VisitorDraft.DAYS_AHEAD)
    }

    fun chooseDay(date: LocalDate) {
        when (form.value.picking) {
            VisitorFormPick.CHECK_IN_DAY -> edit { it.withCheckInDate(date) }
            VisitorFormPick.CHECK_OUT_DAY -> edit { it.withCheckOutDate(date) }
            else -> Unit
        }
        closePick()
    }

    fun chooseTime(time: LocalTime) {
        when (form.value.picking) {
            VisitorFormPick.CHECK_IN_TIME -> edit { it.withCheckInTime(time) }
            VisitorFormPick.CHECK_OUT_TIME -> edit { it.copy(checkOutTime = time) }
            else -> Unit
        }
        closePick()
    }

    // Pages of the civil ID and the passport, and vehicle photos

    /** Asks where the photo comes from; a document that has its two pages takes no more. */
    fun addFile(target: VisitorFileTarget) {
        val draft = form.value.draft
        val full = when (target) {
            VisitorFileTarget.CivilId -> draft.civilIdFileCount >= VisitorDraft.MAX_FILES_PER_DOCUMENT
            VisitorFileTarget.Passport -> draft.passportFileCount >= VisitorDraft.MAX_FILES_PER_DOCUMENT
            is VisitorFileTarget.Vehicle -> false
        }
        if (full) {
            val message = if (target == VisitorFileTarget.CivilId) R.string.max_civil_id_images_limit else R.string.max_passport_images_limit
            messenger.show(uiText(message), MessageKind.ERROR)
            return
        }
        form.update { it.copy(choosingSourceFor = target, pendingTarget = target) }
    }

    /** The source sheet closed; the target stays until the picker answers. */
    fun closeFileSource() = form.update { it.copy(choosingSourceFor = null) }

    fun onFilesPicked(picked: List<LocalFile>) {
        val target = form.value.pendingTarget ?: return
        form.update { it.copy(pendingTarget = null) }
        val draft = form.value.draft
        when (target) {
            VisitorFileTarget.CivilId, VisitorFileTarget.Passport -> {
                val isCivil = target == VisitorFileTarget.CivilId
                val result = AttachmentRules.VISITOR_DOCUMENT.check(picked, if (isCivil) draft.civilIdFileCount else draft.passportFileCount)
                if (result.hadUnsupported) messenger.show(uiText(R.string.files_unsupported_type_desc), MessageKind.ERROR)
                if (result.hitLimit) {
                    messenger.show(uiText(if (isCivil) R.string.max_civil_id_images_limit else R.string.max_passport_images_limit), MessageKind.ERROR)
                }
                if (result.accepted.isEmpty()) return
                edit {
                    if (isCivil) it.copy(newCivilIdFiles = it.newCivilIdFiles + result.accepted) else it.copy(newPassportFiles = it.newPassportFiles + result.accepted)
                }
            }
            is VisitorFileTarget.Vehicle -> {
                val result = AttachmentRules.VISITOR_VEHICLE.check(picked.take(1), current = 0)
                if (result.hadUnsupported) messenger.show(uiText(R.string.files_unsupported_type_desc), MessageKind.ERROR)
                val photo = result.accepted.firstOrNull() ?: return
                edit { it.withVehiclePhoto(target.key, photo) }
                readPlate(target.key, photo)
            }
        }
    }

    /** Reads the number off the new photo and fills it in, as the Flutter form does. */
    private fun readPlate(key: Int, photo: LocalFile) {
        form.update { it.copy(readingPlateFor = key) }
        viewModelScope.launch {
            try {
                val number = plates.read(photo.path)?.takeIf { it.isNotEmpty() }
                if (number != null) {
                    edit { it.withVehicleNo(key, number) }
                    messenger.showSuccess(uiText(R.string.vehicle_number_detected, number))
                } else {
                    messenger.show(uiText(R.string.vehicle_number_not_detected), MessageKind.ERROR)
                }
            } finally {
                form.update { if (it.readingPlateFor == key) it.copy(readingPlateFor = null) else it }
            }
        }
    }

    fun removeNewDocument(target: VisitorFileTarget, file: LocalFile) = edit {
        if (target == VisitorFileTarget.CivilId) it.copy(newCivilIdFiles = it.newCivilIdFiles - file) else it.copy(newPassportFiles = it.newPassportFiles - file)
    }

    fun removeStoredDocument(target: VisitorFileTarget, file: VisitorFile) = edit {
        if (target == VisitorFileTarget.CivilId) it.copy(civilIdFiles = it.civilIdFiles - file) else it.copy(passportFiles = it.passportFiles - file)
    }

    // Vehicles

    fun setHasVehicle(on: Boolean) {
        edit { it.withHasVehicle(on) }
        form.update { it.copy(showVehicleErrors = false) }
    }

    fun changeVehicleNo(key: Int, vehicleNo: String) = edit { it.withVehicleNo(key, vehicleNo) }

    fun removeVehiclePhoto(key: Int) = edit { it.withoutVehiclePhoto(key) }

    fun removeVehicle(key: Int) = edit { it.withoutVehicle(key) }

    /** "Add Vehicle": a new row once every row is complete; otherwise their errors show. */
    fun addVehicle() {
        if (!form.value.draft.vehiclesComplete) {
            form.update { it.copy(showVehicleErrors = true) }
            return
        }
        edit { it.withVehicleAdded() }
        form.update { it.copy(showVehicleErrors = false) }
    }

    // Save

    /** A tap on the button of the unfinished form: every field, typed in or not, says what it needs. */
    fun showAllErrors() = form.update { it.copy(showsAllErrors = true) }

    fun save() {
        if (!state.value.canSave) return
        val draft = state.value.draft
        form.update { it.copy(isSaving = true) }
        viewModelScope.launch {
            try {
                val civilIds = draft.civilIdFiles + uploadAll(draft.newCivilIdFiles)
                val passports = draft.passportFiles + uploadAll(draft.newPassportFiles)
                val vehicles = if (draft.hasVehicle) {
                    draft.vehicles
                        .filter { draft.mode == VisitorFormMode.EDIT || it.vehicleNo.isNotEmpty() }
                        .map { vehicle -> VisitorVehicleEntry(vehicle.vehicleNo, vehicle.newPhoto?.let { upload(it) } ?: vehicle.storedPhoto) }
                } else {
                    emptyList()
                }
                if (draft.mode == VisitorFormMode.ADD) {
                    repository.add(draft.addRequest(civilIds, passports, vehicles))
                    messenger.showSuccess(uiText(R.string.visitor_entry_success))
                } else {
                    repository.update(draft.updateRequest(civilIds, passports, vehicles))
                    messenger.showSuccess(uiText(R.string.visitor_updated_successfully))
                }
                records.markChanged()
                eventChannel.trySend(VisitorFormEvent.Saved)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                form.update { it.copy(isSaving = false) }
            }
        }
    }

    private suspend fun uploadAll(files: List<LocalFile>): List<VisitorFile> = files.map { upload(it) }

    // Stored under `document`, as the Flutter form does; the type is read from the name when the picker gave none.
    private suspend fun upload(file: LocalFile): VisitorFile {
        val type = file.mimeType.takeIf { it.startsWith("image/") } ?: AttachmentKind.mimeTypeOf(file.name)
        val key = uploads.uploadFile(File(file.path), type, VISITOR_FOLDER)
        return VisitorFile(fileUrl = key, fileType = type, fileSize = file.size)
    }

    private data class Texts(
        val name: String,
        val mobile: String,
        val email: String,
        val civilId: String,
        val passportNumber: String,
        val notes: String,
    )

    private data class Local(
        val draft: VisitorDraft,
        val isLoading: Boolean = false,
        val missing: Boolean = false,
        val purposeSheet: VisitorPurposeSheet? = null,
        val picking: VisitorFormPick? = null,
        val choosingSourceFor: VisitorFileTarget? = null,
        val pendingTarget: VisitorFileTarget? = null,
        val choosingCountry: Boolean = false,
        val showVehicleErrors: Boolean = false,
        val showsAllErrors: Boolean = false,
        val readingPlateFor: Int? = null,
        val isSaving: Boolean = false,
    )

    private companion object {
        const val VISITOR_FOLDER = "document"
    }
}
