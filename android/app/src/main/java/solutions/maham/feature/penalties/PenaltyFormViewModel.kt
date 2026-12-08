package solutions.maham.feature.penalties

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.compose.foundation.text.input.setTextAndPlaceCursorAtEnd
import androidx.compose.runtime.snapshotFlow
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.LocalDate
import java.time.ZoneId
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
import solutions.maham.core.dashboard.PendingCounts
import solutions.maham.core.location.DeviceLocator
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.PenaltyOption
import solutions.maham.core.model.Permission
import solutions.maham.core.model.SiteOption
import solutions.maham.core.penalty.PENALTY_FILE_RULES
import solutions.maham.core.penalty.PenaltyDraft
import solutions.maham.core.penalty.PenaltyFormProblem
import solutions.maham.core.penalty.PenaltyPerson
import solutions.maham.core.penalty.PenaltyRecords
import solutions.maham.core.repository.PenaltyRepository
import solutions.maham.core.repository.UploadRepository
import solutions.maham.core.repository.uploadPenaltyImages
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.user
import solutions.maham.core.task.LocalFile
import solutions.maham.core.task.TaskPenaltyRules
import solutions.maham.core.task.TaskWorkforce
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.component.onSearchSettled
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.message.reportPick
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.tasks.LocationPhase

/** Which pick list of the form is open. */
enum class PenaltyFormPicker { WORKFORCE, SITE, PERSON, OPTION }

/**
 * @property canAdd false for an account that may not raise penalties; the form is then refused.
 * @property address where the phone is, as it names the place.
 * @property pickerLoading the open pick list is read for the first time.
 * @property pickerSearching the site or person list is searched on the server.
 * @property hasOnlySite the site supervisor has one site, and it was chosen by itself.
 */
data class PenaltyFormUiState(
    val draft: PenaltyDraft,
    val canAdd: Boolean = true,
    val location: LocationPhase = LocationPhase.NOT_NEEDED,
    val address: String? = null,
    val picker: PenaltyFormPicker? = null,
    val sites: List<SiteOption> = emptyList(),
    val people: List<PenaltyPerson> = emptyList(),
    val options: List<PenaltyOption> = emptyList(),
    val pickerLoading: Boolean = false,
    val pickerSearching: Boolean = false,
    val pickingDate: Boolean = false,
    val choosingFileSource: Boolean = false,
    val isSaving: Boolean = false,
    val zone: ZoneId = ZoneId.systemDefault(),
    val hasOnlySite: Boolean = false,
)

sealed interface PenaltyFormEvent {
    /** The location permission is to be asked as the form opens. */
    data object AskLocationPermission : PenaltyFormEvent

    data object Saved : PenaltyFormEvent
}

/**
 * "Add Penalty": where the person raising it is (everybody but the company itself), whether it
 * is against an employee or a site supervisor (the company and its roles choose), the site, the
 * person, the day, the option, the amount, a comment and up to five images.
 */
@HiltViewModel(assistedFactory = PenaltyFormViewModel.Factory::class)
class PenaltyFormViewModel @AssistedInject constructor(
    @Assisted workforce: TaskWorkforce,
    private val repository: PenaltyRepository,
    private val uploads: UploadRepository,
    private val records: PenaltyRecords,
    private val pendingCounts: PendingCounts,
    private val locator: DeviceLocator,
    sessionManager: SessionManager,
    time: TimeSource,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(workforce: TaskWorkforce): PenaltyFormViewModel
    }

    private val zone: ZoneId = CompanyTime.zoneOf(sessionManager.state.value.user)
    private val accountType = sessionManager.state.value.user?.accountType
    private val canAdd = accountType != AccountType.GUARD && Access.of(sessionManager.state.value).allows(Permission.PENALTY_ADD)
    private val canChooseWorkforce = accountType == AccountType.COMPANY || accountType == AccountType.COMPANY_ROLE

    val amount = TextFieldState()
    val comments = TextFieldState()

    /** The search of the site and person lists, which ask the server, as the Flutter pickers do. */
    val pickerSearch = TextFieldState()

    private val local = MutableStateFlow(
        Local(
            draft = PenaltyDraft(
                requiresLocation = accountType != AccountType.COMPANY,
                canChooseWorkforce = canChooseWorkforce,
                workforce = if (canChooseWorkforce) workforce else TaskWorkforce.EMPLOYEES,
                today = time.now().dayAt(zone),
            ),
        ),
    )

    private val texts = snapshotFlow { amount.text.toString() to comments.text.toString() }

    private val eventChannel = Channel<PenaltyFormEvent>(Channel.BUFFERED)

    val events: Flow<PenaltyFormEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<PenaltyFormUiState> = combine(local, texts, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(local.value, amount.text.toString() to comments.text.toString()))

    private var pickerJob: Job? = null

    // Tells the answer of the latest pick-list request from those it replaced.
    private var pickerGeneration = 0

    // The search the open list shows, so a settled text that is already shown is not asked again.
    private var searchedFor = ""

    init {
        viewModelScope.launch { pickerSearch.onSearchSettled { text -> searchPicker(text.trim()) } }
        if (canAdd && local.value.draft.requiresLocation) {
            if (locator.hasPermission()) locate() else eventChannel.trySend(PenaltyFormEvent.AskLocationPermission)
        }
        if (canAdd && accountType == AccountType.SITE_SUPERVISOR) chooseOnlySite()
    }

    // A site supervisor with one site has no site to choose, so it is chosen by itself. When the
    // list cannot be read the picker stays, and says why when it is opened.
    private fun chooseOnlySite() {
        viewModelScope.launch {
            val sites = try {
                repository.sites()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (_: Exception) {
                return@launch
            }
            val only = sites.singleOrNull() ?: return@launch
            local.update { now -> if (now.draft.site != null) now else now.copy(draft = now.draft.withSite(only), onlySiteId = only.id) }
        }
    }

    private fun describe(local: Local, texts: Pair<String, String>) = PenaltyFormUiState(
        draft = local.draft.copy(amount = texts.first, comments = texts.second),
        canAdd = canAdd,
        location = if (local.draft.requiresLocation) local.location else LocationPhase.NOT_NEEDED,
        address = local.address,
        picker = local.picker,
        sites = local.sites,
        people = local.people,
        options = local.options,
        pickerLoading = local.pickerLoading,
        pickerSearching = local.pickerSearching,
        pickingDate = local.pickingDate,
        choosingFileSource = local.choosingFileSource,
        isSaving = local.isSaving,
        zone = zone,
        hasOnlySite = local.onlySiteId != null && local.onlySiteId == local.draft.site?.id,
    )

    private fun editDraft(change: (PenaltyDraft) -> PenaltyDraft) = local.update { it.copy(draft = change(it.draft)) }

    // Location

    /** The answer to the location question asked as the form opened. */
    fun onLocationPermission(granted: Boolean) {
        if (granted) locate() else local.update { it.copy(location = LocationPhase.DENIED) }
    }

    private fun locate() {
        local.update { it.copy(location = LocationPhase.LOCATING) }
        viewModelScope.launch {
            val place = locator.currentPlace()
            local.update { now ->
                if (place == null) {
                    now.copy(location = LocationPhase.UNAVAILABLE)
                } else {
                    now.copy(
                        location = LocationPhase.FOUND,
                        address = place.address?.fullAddress?.trim()?.ifEmpty { null },
                        draft = now.draft.copy(position = place.position),
                    )
                }
            }
        }
    }

    // Pickers

    /** Opens a pick list. The person is picked from a site, so the site comes first. */
    fun openPicker(picker: PenaltyFormPicker) {
        val draft = local.value.draft
        when (picker) {
            PenaltyFormPicker.WORKFORCE -> if (!draft.canChooseWorkforce) return
            PenaltyFormPicker.PERSON -> if (draft.siteMissing) {
                messenger.show(uiText(R.string.please_select_site_first), MessageKind.ERROR)
                return
            }
            else -> Unit
        }
        local.update { it.copy(picker = picker) }
        when (picker) {
            PenaltyFormPicker.SITE, PenaltyFormPicker.PERSON -> {
                pickerSearch.clearText()
                searchedFor = ""
                loadList(picker, search = "", first = true)
            }
            PenaltyFormPicker.OPTION -> load(first = true) { local.update { now -> now.copy(options = repository.activeOptions()) } }
            PenaltyFormPicker.WORKFORCE -> Unit
        }
    }

    // The site and person lists are searched on the server once the typing stops.
    private fun searchPicker(text: String) {
        val picker = local.value.picker ?: return
        if (picker != PenaltyFormPicker.SITE && picker != PenaltyFormPicker.PERSON) return
        if (text == searchedFor) return
        searchedFor = text
        loadList(picker, text, first = false)
    }

    private fun loadList(picker: PenaltyFormPicker, search: String, first: Boolean) {
        val draft = local.value.draft
        val query = search.ifEmpty { null }
        load(first) {
            when (picker) {
                PenaltyFormPicker.SITE -> {
                    val sites = repository.sites(query)
                    local.update { it.copy(sites = sites) }
                }
                PenaltyFormPicker.PERSON -> {
                    val people = repository.people(draft.workforce, draft.site?.id, forNewPenalty = true, search = query)
                    local.update { it.copy(people = people) }
                }
                PenaltyFormPicker.OPTION, PenaltyFormPicker.WORKFORCE -> Unit
            }
        }
    }

    /** @param first the list is read as it opens, behind a spinner over the whole sheet; a search keeps the field. */
    private fun load(first: Boolean, block: suspend () -> Unit) {
        pickerJob?.cancel()
        val mine = ++pickerGeneration
        local.update { if (first) it.copy(pickerLoading = true) else it.copy(pickerSearching = true) }
        pickerJob = viewModelScope.launch {
            try {
                block()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                if (mine == pickerGeneration) local.update { it.copy(pickerLoading = false, pickerSearching = false) }
            }
        }
    }

    fun closePicker() {
        pickerJob?.cancel()
        pickerGeneration++
        local.update { it.copy(picker = null, pickerLoading = false, pickerSearching = false) }
    }

    fun chooseWorkforce(workforce: TaskWorkforce) {
        editDraft { it.withWorkforce(workforce) }
        closePicker()
    }

    fun chooseSite(site: SiteOption) {
        editDraft { it.withSite(site) }
        closePicker()
    }

    fun choosePerson(person: PenaltyPerson) {
        editDraft { it.copy(person = person) }
        closePicker()
    }

    /** Picks an option; its preset amount fills the amount, which stays editable. */
    fun chooseOption(option: PenaltyOption) {
        editDraft { it.copy(option = option) }
        val preset = option.amount
        if (preset != null) amount.setTextAndPlaceCursorAtEnd(TaskPenaltyRules.formatAmount(preset)) else amount.clearText()
        closePicker()
    }

    fun pickDate() = local.update { it.copy(pickingDate = true) }

    fun chooseDate(date: LocalDate) {
        editDraft { it.withDate(date) }
        closeDatePicker()
    }

    fun closeDatePicker() = local.update { it.copy(pickingDate = false) }

    // Images

    fun addFiles() {
        if (!local.value.draft.canAddFiles) {
            messenger.show(uiText(R.string.file_count_limit, PENALTY_FILE_RULES.maxCount), MessageKind.ERROR)
            return
        }
        local.update { it.copy(choosingFileSource = true) }
    }

    fun closeFileSource() = local.update { it.copy(choosingFileSource = false) }

    fun onFilesPicked(picked: List<LocalFile>) {
        val result = PENALTY_FILE_RULES.check(picked, local.value.draft.files.size)
        reportPick(messenger, result, PENALTY_FILE_RULES)
        if (result.accepted.isNotEmpty()) editDraft { it.copy(files = it.files + result.accepted) }
    }

    fun removeFile(file: LocalFile) = editDraft { it.copy(files = it.files - file) }

    // Submit

    /** Turns on the message of every field that is missing or wrong, as a tap on the unfinished form does. */
    fun showAllErrors() = editDraft { it.copy(submitted = true) }

    /** Checks the fields, then the location; uploads the images and raises the penalty. */
    fun submit() {
        if (!canAdd || local.value.isSaving) return
        showAllErrors()
        val draft = state.value.draft
        when (draft.problem()) {
            PenaltyFormProblem.FIELDS -> return
            PenaltyFormProblem.LOCATION -> {
                messenger.show(uiText(R.string.location_required), MessageKind.ERROR)
                return
            }
            null -> Unit
        }
        local.update { it.copy(isSaving = true) }
        viewModelScope.launch {
            try {
                val attachments = uploads.uploadPenaltyImages(draft.files)
                val body = draft.request(attachments) ?: return@launch
                repository.create(body)
                messenger.showSuccess(uiText(R.string.penalty_added_successfully))
                records.markChanged()
                pendingCounts.refresh()
                eventChannel.trySend(PenaltyFormEvent.Saved)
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
        val draft: PenaltyDraft,
        val location: LocationPhase = LocationPhase.NOT_NEEDED,
        val address: String? = null,
        val picker: PenaltyFormPicker? = null,
        val sites: List<SiteOption> = emptyList(),
        val people: List<PenaltyPerson> = emptyList(),
        val options: List<PenaltyOption> = emptyList(),
        val pickerLoading: Boolean = false,
        val pickerSearching: Boolean = false,
        val pickingDate: Boolean = false,
        val choosingFileSource: Boolean = false,
        val isSaving: Boolean = false,
        val onlySiteId: String? = null,
    )
}
