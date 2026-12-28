package solutions.maham.feature.incidents

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.runtime.snapshotFlow
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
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
import solutions.maham.core.dashboard.PendingCounts
import solutions.maham.core.incident.INCIDENT_FILE_RULES
import solutions.maham.core.incident.INCIDENT_YEARS_BACK
import solutions.maham.core.incident.IncidentLocation
import solutions.maham.core.incident.IncidentMomentError
import solutions.maham.core.incident.IncidentReportDraft
import solutions.maham.core.incident.IncidentReportRecords
import solutions.maham.core.location.DeviceLocator
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AttachedFile
import solutions.maham.core.model.FileBody
import solutions.maham.core.model.IncidentReport
import solutions.maham.core.model.IncidentType
import solutions.maham.core.model.SiteOption
import solutions.maham.core.repository.IncidentReportRepository
import solutions.maham.core.repository.LookupRepository
import solutions.maham.core.repository.UploadRepository
import solutions.maham.core.repository.uploadTaskFiles
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.user
import solutions.maham.core.task.LocalFile
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.message.reportPick
import solutions.maham.designsystem.text.uiText

/** Which pick list of the report form is open. */
enum class IncidentFormPicker { TYPE, SITE }

/** Which part of the moment is being picked: its Date field or its Time field. */
enum class IncidentDateStep { DAY, TIME }

/**
 * @property missing the report being changed is no longer known, for example after the app was
 *   restored; the form then cannot be filled in.
 * @property locating the phone's position is being read for a new report.
 * @property locationDenied the user refused the location; the report goes without it.
 * @property momentError why the day and time cannot be sent, as of when the state was made;
 *   shown once either was picked or "Create" was tapped.
 * @property showsAllErrors "Create" was tapped before the form was finished: every missing
 *   field says so.
 */
data class IncidentReportFormUiState(
    val draft: IncidentReportDraft,
    val missing: Boolean = false,
    val types: List<IncidentType> = emptyList(),
    val typesLoading: Boolean = false,
    val sites: List<SiteOption> = emptyList(),
    val sitesLoading: Boolean = false,
    val locating: Boolean = false,
    val locationDenied: Boolean = false,
    val picker: IncidentFormPicker? = null,
    val dateStep: IncidentDateStep? = null,
    val choosingFileSource: Boolean = false,
    val isSaving: Boolean = false,
    val zone: ZoneId = ZoneId.systemDefault(),
    val today: LocalDate = LocalDate.MIN,
    val momentError: IncidentMomentError? = null,
    val momentTouched: Boolean = false,
    val showsAllErrors: Boolean = false,
) {
    val isEdit: Boolean
        get() = draft.isEdit

    val canSave: Boolean
        get() = draft.isValid && momentError == null && !isSaving

    /** The refusal shown under the Time field. */
    val shownMomentError: IncidentMomentError?
        get() = momentError?.takeIf { momentTouched || showsAllErrors }

    val canAddFiles: Boolean
        get() = INCIDENT_FILE_RULES.hasRoom(draft.fileCount)

    val selectedType: IncidentType?
        get() = types.firstOrNull { it.id == draft.incidentTypeId }

    val selectedSite: SiteOption?
        get() = sites.firstOrNull { it.id == draft.siteId }

    /** The calendar reaches back to the first day of the year five years ago, and to today. */
    val earliestDay: LocalDate
        get() = LocalDate.of(today.year - INCIDENT_YEARS_BACK.toInt(), 1, 1)

    /** The day the calendar starts on: the Date field's, never after today. */
    val calendarDay: LocalDate
        get() = (draft.incidentDay ?: today).coerceAtMost(today)

    /** The time the clock starts on: the Time field's, or noon while it is empty. */
    val clockTime: LocalTime
        get() = draft.incidentTime ?: LocalTime.NOON
}

sealed interface IncidentReportFormEvent {
    /** A new report asks for the location as the form opens. */
    data object AskLocationPermission : IncidentReportFormEvent

    data object Saved : IncidentReportFormEvent
}

/**
 * "Add Incident Report" and "Update Incident Report": where it happened (read from the phone for
 * a new report), when, the site for a site supervisor, the kind of incident, the subject, the
 * description and files.
 */
@HiltViewModel(assistedFactory = IncidentReportFormViewModel.Factory::class)
class IncidentReportFormViewModel @AssistedInject constructor(
    @Assisted reportId: String?,
    private val repository: IncidentReportRepository,
    private val lookups: LookupRepository,
    private val uploads: UploadRepository,
    private val records: IncidentReportRecords,
    private val pendingCounts: PendingCounts,
    private val locator: DeviceLocator,
    sessionManager: SessionManager,
    private val time: TimeSource,
    private val mediaUrls: MediaUrls,
    private val messenger: AppMessenger,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(reportId: String?): IncidentReportFormViewModel
    }

    private val zone: ZoneId = CompanyTime.zoneOf(sessionManager.state.value.user)
    private val requiresSite = sessionManager.state.value.user?.accountType == AccountType.SITE_SUPERVISOR
    private val original: IncidentReport? = reportId?.let(records::report)
    private val initial: IncidentReportDraft? = when {
        reportId == null -> IncidentReportDraft.add(requiresSite, time.now(), zone)
        else -> original?.let { IncidentReportDraft.edit(it, requiresSite, time.now(), zone) }
    }

    /** The subject field; it takes at most 500 characters. */
    val subject = TextFieldState(initial?.subject.orEmpty())

    /** The description field; it takes at most 500 characters. */
    val description = TextFieldState(initial?.description.orEmpty())

    private val form = MutableStateFlow(Local(draft = initial ?: IncidentReportDraft.add(requiresSite, time.now(), zone)))

    private val texts = snapshotFlow { subject.text.toString() to description.text.toString() }

    private val eventChannel = Channel<IncidentReportFormEvent>(Channel.BUFFERED)

    val events: Flow<IncidentReportFormEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<IncidentReportFormUiState> = combine(form, texts, ::describe)
        .stateIn(viewModelScope, SharingStarted.Eagerly, describe(form.value, subject.text.toString() to description.text.toString()))

    init {
        viewModelScope.launch { snapshotFlow { subject.text.toString() }.drop(1).collect { touch { it.copy(subjectTouched = true) } } }
        viewModelScope.launch { snapshotFlow { description.text.toString() }.drop(1).collect { touch { it.copy(descriptionTouched = true) } } }
        if (initial != null) {
            loadTypes()
            if (requiresSite) loadSites()
            if (!initial.isEdit) locate()
        }
    }

    private fun describe(local: Local, texts: Pair<String, String>) = IncidentReportFormUiState(
        draft = local.draft.copy(subject = texts.first, description = texts.second),
        missing = initial == null,
        types = local.types,
        typesLoading = local.typesLoading,
        sites = local.sites,
        sitesLoading = local.sitesLoading,
        locating = local.locating,
        locationDenied = local.locationDenied,
        picker = local.picker,
        dateStep = local.dateStep,
        choosingFileSource = local.choosingFileSource,
        isSaving = local.isSaving,
        momentError = local.draft.momentError(time.now()),
        momentTouched = local.momentTouched,
        showsAllErrors = local.showsAllErrors,
        zone = zone,
        today = time.now().dayAt(zone),
    )

    private fun touch(change: (IncidentReportDraft) -> IncidentReportDraft) = form.update { it.copy(draft = change(it.draft)) }

    // The kind of the report being changed stays offered, also when it is no longer active.
    private fun loadTypes() {
        form.update { it.copy(typesLoading = true) }
        viewModelScope.launch {
            try {
                val active = repository.incidentTypes()
                val current = original?.incidentType?.takeIf { type -> !type.id.isNullOrEmpty() && active.none { it.id == type.id } }
                form.update { it.copy(types = active + listOfNotNull(current)) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                form.update { it.copy(typesLoading = false) }
            }
        }
    }

    // A site supervisor's sites; the only one is chosen at once, a stored one that is no longer theirs is dropped.
    private fun loadSites() {
        form.update { it.copy(sitesLoading = true) }
        viewModelScope.launch {
            try {
                val sites = lookups.sites()
                form.update { now ->
                    val keeps = now.draft.siteId.isNotBlank() && sites.any { it.id == now.draft.siteId }
                    val siteId = if (keeps) now.draft.siteId else sites.singleOrNull()?.id.orEmpty()
                    now.copy(sites = sites, draft = now.draft.copy(siteId = siteId))
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                form.update { it.copy(sitesLoading = false) }
            }
        }
    }

    // Location

    private fun locate() {
        if (locator.hasPermission()) fetchPlace() else eventChannel.trySend(IncidentReportFormEvent.AskLocationPermission)
    }

    fun onLocationPermission(granted: Boolean) {
        if (granted) {
            fetchPlace()
        } else {
            form.update { it.copy(locating = false, locationDenied = true) }
        }
    }

    private fun fetchPlace() {
        form.update { it.copy(locating = true, locationDenied = false) }
        viewModelScope.launch {
            try {
                val place = locator.currentPlace()
                if (place != null) touch { it.copy(location = IncidentLocation.of(place)) }
            } finally {
                form.update { it.copy(locating = false) }
            }
        }
    }

    // Pickers

    fun openPicker(picker: IncidentFormPicker) {
        val local = form.value
        val loading = if (picker == IncidentFormPicker.TYPE) local.typesLoading else local.sitesLoading
        if (!loading) form.update { it.copy(picker = picker) }
    }

    fun closePicker() = form.update { it.copy(picker = null) }

    /** A tap on "Create" before the form is finished: every missing field says what it needs. */
    fun showAllErrors() = form.update {
        it.copy(showsAllErrors = true, draft = it.draft.checked().copy(subjectTouched = true))
    }

    fun chooseType(type: IncidentType) {
        touch { it.copy(incidentTypeId = type.id.orEmpty()) }
        closePicker()
    }

    fun chooseSite(site: SiteOption) {
        touch { it.copy(siteId = site.id.orEmpty(), siteTouched = true) }
        closePicker()
    }

    fun pickDay() = form.update { it.copy(dateStep = IncidentDateStep.DAY) }

    fun pickTime() = form.update { it.copy(dateStep = IncidentDateStep.TIME) }

    fun chooseDay(day: LocalDate) =
        form.update { it.copy(draft = it.draft.withDay(day), dateStep = null, momentTouched = true) }

    fun chooseTime(clock: LocalTime) =
        form.update { it.copy(draft = it.draft.withTime(clock), dateStep = null, momentTouched = true) }

    fun closeDatePicker() = form.update { it.copy(dateStep = null) }

    // Files

    fun fileUrl(path: String): String? = mediaUrls.fileUrl(path)

    fun addFiles() {
        if (!state.value.canAddFiles) {
            messenger.show(uiText(R.string.file_count_limit, INCIDENT_FILE_RULES.maxCount), MessageKind.ERROR)
            return
        }
        form.update { it.copy(choosingFileSource = true) }
    }

    fun closeFileSource() = form.update { it.copy(choosingFileSource = false) }

    fun onFilesPicked(picked: List<LocalFile>) {
        val result = INCIDENT_FILE_RULES.check(picked, form.value.draft.fileCount)
        reportPick(messenger, result, INCIDENT_FILE_RULES)
        if (result.accepted.isNotEmpty()) touch { it.copy(newFiles = it.newFiles + result.accepted) }
    }

    fun removeNewFile(file: LocalFile) = touch { it.copy(newFiles = it.newFiles - file) }

    fun removeExistingFile(file: AttachedFile) = touch { it.withoutExistingFile(file) }

    // Save

    /**
     * Checks the description strictly, the site, and that the day and time are complete and not
     * after now, as the web portal's form does; then sends the report.
     */
    fun save() {
        if (initial == null || form.value.isSaving) return
        touch { it.checked() }
        val draft = form.value.draft.copy(subject = subject.text.toString(), description = description.text.toString())
        if (draft.momentError(time.now()) != null) {
            form.update { it.copy(momentTouched = true) }
            return
        }
        if (!draft.isValid) return
        form.update { it.copy(isSaving = true) }
        viewModelScope.launch {
            try {
                val stored = uploads.uploadTaskFiles(draft.newFiles) { DOCUMENT_TYPE }
                    .map { FileBody.uploaded(it.path, it.name, it.size, it.type) }
                val body = draft.request(stored)
                if (draft.isEdit) repository.update(body) else repository.add(body)
                records.markChanged()
                pendingCounts.refresh()
                messenger.showSuccess(uiText(if (draft.isEdit) R.string.incident_report_updated_successfully else R.string.incident_report_added))
                eventChannel.trySend(IncidentReportFormEvent.Saved)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                form.update { it.copy(isSaving = false) }
            }
        }
    }

    private data class Local(
        val draft: IncidentReportDraft,
        val types: List<IncidentType> = emptyList(),
        val typesLoading: Boolean = false,
        val sites: List<SiteOption> = emptyList(),
        val sitesLoading: Boolean = false,
        val locating: Boolean = false,
        val locationDenied: Boolean = false,
        val picker: IncidentFormPicker? = null,
        val dateStep: IncidentDateStep? = null,
        val momentTouched: Boolean = false,
        val choosingFileSource: Boolean = false,
        val isSaving: Boolean = false,
        val showsAllErrors: Boolean = false,
    )

    private companion object {
        // What the Flutter report form calls every uploaded file.
        const val DOCUMENT_TYPE = "document"
    }
}
