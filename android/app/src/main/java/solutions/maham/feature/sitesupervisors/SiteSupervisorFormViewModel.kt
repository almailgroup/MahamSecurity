package solutions.maham.feature.sitesupervisors

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.setTextAndPlaceCursorAtEnd
import androidx.compose.runtime.snapshotFlow
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.assisted.Assisted
import dagger.assisted.AssistedFactory
import dagger.assisted.AssistedInject
import dagger.hilt.android.lifecycle.HiltViewModel
import java.io.File
import java.time.LocalDate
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
import solutions.maham.core.country.Country
import solutions.maham.core.employee.EMPLOYEE_DOCUMENT_TYPE
import solutions.maham.core.employee.EMPLOYEE_PHOTO_FOLDER
import solutions.maham.core.employee.EmployeeAddress
import solutions.maham.core.employee.EmployeeAddressKind
import solutions.maham.core.employee.EmployeeChanges
import solutions.maham.core.employee.EmployeeChoice
import solutions.maham.core.employee.EmployeeFieldError
import solutions.maham.core.employee.EmployeeFormField
import solutions.maham.core.employee.EmployeeFormValues
import solutions.maham.core.employee.EmployeePrerequisite
import solutions.maham.core.employee.EmployeeRules
import solutions.maham.core.employee.EmployeeSite
import solutions.maham.core.employee.LeavePolicyChange
import solutions.maham.core.employee.LeavePolicyOption
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.AttachedFile
import solutions.maham.core.model.FileBody
import solutions.maham.core.profile.Gender
import solutions.maham.core.profile.Nationality
import solutions.maham.core.profile.homeCountry
import solutions.maham.core.profile.idOf
import solutions.maham.core.profile.nameOf
import solutions.maham.core.profile.pickerNames
import solutions.maham.core.repository.EmployeeRepository
import solutions.maham.core.repository.ProfileRepository
import solutions.maham.core.repository.SiteSupervisorRepository
import solutions.maham.core.repository.UploadRepository
import solutions.maham.core.repository.uploadTaskFiles
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.sitesupervisor.SiteSupervisor
import solutions.maham.core.sitesupervisor.SiteSupervisorFormRules
import solutions.maham.core.sitesupervisor.SiteSupervisorFormValues
import solutions.maham.core.sitesupervisor.SiteSupervisorRules
import solutions.maham.core.task.LocalFile
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.message.reportPick
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.employees.AddressPickers
import solutions.maham.feature.employees.EmployeeDateField
import solutions.maham.feature.employees.EmployeeFormSheet
import solutions.maham.feature.employees.LeavePolicyChangeState
import solutions.maham.feature.employees.LeavePolicyChanger
import solutions.maham.feature.employees.PersonFormActions
import solutions.maham.feature.employees.PersonFormState
import solutions.maham.feature.employees.PlaceLevel
import solutions.maham.feature.employees.dateOf
import solutions.maham.feature.employees.dateRange
import solutions.maham.feature.employees.filled

sealed interface SiteSupervisorFormEvent {
    /** The supervisor was saved; the form closes. */
    data object Saved : SiteSupervisorFormEvent
}

/**
 * @property values what the form holds, the typed fields included.
 * @property errors the messages under the fields the user has changed, or under every field
 *   once a tap on the unfinished form asked for them.
 * @property missingChoices the required pickers still empty, once that tap asked for them.
 * @property sites the company's sites, switched-off ones included.
 * @property assignedSiteIds the sites the supervisor had as the change opened; empty for a new one.
 * @property policies the site leave policies, the supervisor's own one included.
 * @property optionsLoaded the sites and policies have been read; the banner waits for them.
 * @property policyChange the change of leave policy waiting for its confirmation.
 */
data class SiteSupervisorFormUiState(
    override val isEditing: Boolean = false,
    val canUse: Boolean = false,
    val loading: Boolean = false,
    val loadError: Throwable? = null,
    val isLoaded: Boolean = false,
    val isRefreshing: Boolean = false,
    val values: SiteSupervisorFormValues = SiteSupervisorFormValues(),
    val errors: Map<EmployeeFormField, EmployeeFieldError> = emptyMap(),
    val missingChoices: Set<EmployeeChoice> = emptySet(),
    override val countries: List<Nationality> = emptyList(),
    override val nationalityNames: List<String> = emptyList(),
    val sites: List<EmployeeSite> = emptyList(),
    val assignedSiteIds: Set<String> = emptySet(),
    val policies: List<LeavePolicyOption> = emptyList(),
    val optionsLoaded: Boolean = false,
    val prerequisites: List<EmployeePrerequisite> = emptyList(),
    override val storedDocuments: List<AttachedFile> = emptyList(),
    override val newFiles: List<LocalFile> = emptyList(),
    override val photoUrl: String? = null,
    val isSaving: Boolean = false,
    val isCheckingPolicy: Boolean = false,
    val policyChange: LeavePolicyChange? = null,
    val isConfirmingPolicy: Boolean = false,
    val sheet: EmployeeFormSheet? = null,
    val datePicker: EmployeeDateField? = null,
    override val today: LocalDate = LocalDate.now(),
    val canSave: Boolean = false,
) : PersonFormState {
    override val person: EmployeeFormValues
        get() = values.person

    override fun error(field: EmployeeFormField): EmployeeFieldError? = errors[field]

    override fun missing(choice: EmployeeChoice): Boolean = choice in missingChoices

    /** The form is read and idle, so a tap on its unfinished button can say what is missing. */
    val canAskForMissing: Boolean
        get() = canUse && isLoaded && optionsLoaded && !isBusy

    // A supervisor's picture is taken as it is: neither the server nor the Flutter form looks for a face.
    override val isProcessingPhoto: Boolean
        get() = false

    override val isBusy: Boolean
        get() = isSaving || isCheckingPolicy

    /** The checklist: the active sites, and the switched-off ones the supervisor already has. */
    val offeredSites: List<EmployeeSite>
        get() = SiteSupervisorFormRules.offeredSites(sites, assignedSiteIds)

    /** "North Gate, Harbour": the chosen sites, in the list's order. */
    val sitesTitle: String?
        get() = offeredSites.filter { it.id in values.siteIds }.mapNotNull { it.name.filled() }.joinToString(", ").ifEmpty { null }

    /** Whether the site's row answers a tap; a switched-off site that was let go cannot be ticked again. */
    fun canToggle(site: EmployeeSite): Boolean = SiteSupervisorFormRules.canToggleSite(site, site.id in values.siteIds, assignedSiteIds)

    val policyTitle: String?
        get() = person.leavePolicyId?.let { id -> policies.firstOrNull { it.id == id }?.policyName.filled() }

    override val nationalityTitle: String?
        get() = countries.nameOf(person.nationalityId)

    override val fileCount: Int
        get() = storedDocuments.size + newFiles.size

    override fun address(kind: EmployeeAddressKind): EmployeeAddress =
        if (kind == EmployeeAddressKind.PERMANENT) person.permanent else person.presentAddress

    override fun range(field: EmployeeDateField): ClosedRange<LocalDate> = person.dateRange(field, today)

    override fun dateOf(field: EmployeeDateField): LocalDate? = person.dateOf(field)
}

/**
 * "Add Site Supervisor" and "Edit Site Supervisor" (Flutter `AddSiteSupervisorView`), laid out as
 * the employee form. The form reads the countries, the company's sites and the site leave
 * policies, and for a change the supervisor again. A supervisor looks after one or more sites:
 * a new one active sites, a changed one also the switched-off sites they already had. Unlike the
 * employee form, nothing is locked on a change and the form is always sent.
 * Field rules are the server's; a field shows its message once the user changed it, and
 * "Create" or "Update" stays off until every rule passes.
 */
@HiltViewModel(assistedFactory = SiteSupervisorFormViewModel.Factory::class)
class SiteSupervisorFormViewModel @AssistedInject constructor(
    @Assisted private val supervisorId: String?,
    private val supervisors: SiteSupervisorRepository,
    private val employees: EmployeeRepository,
    private val profiles: ProfileRepository,
    private val uploads: UploadRepository,
    private val changes: EmployeeChanges,
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
    private val mediaUrls: MediaUrls,
    private val time: TimeSource,
) : ViewModel(), PersonFormActions {

    @AssistedFactory
    interface Factory {
        fun create(supervisorId: String?): SiteSupervisorFormViewModel
    }

    private val isEditing = supervisorId != null

    /** The typed fields; the expiry dates are chosen, not typed. */
    private val inputs: Map<EmployeeFormField, TextFieldState> =
        (EmployeeFormField.entries - setOf(EmployeeFormField.PASSPORT_EXPIRY, EmployeeFormField.CIVIL_ID_EXPIRY))
            .associateWith { TextFieldState() }

    override val presentLine = TextFieldState()

    override fun input(field: EmployeeFormField): TextFieldState = inputs.getValue(field)

    /** What each field was filled with from the record; a field differing from it was changed by the user. */
    private val filledWith = mutableMapOf<EmployeeFormField, String>()

    private val texts = snapshotFlow { Texts(inputs.mapValues { it.value.text.toString() }, presentLine.text.toString()) }

    private val local = MutableStateFlow(Local())
    private val eventChannel = Channel<SiteSupervisorFormEvent>(Channel.BUFFERED)
    val events: Flow<SiteSupervisorFormEvent> = eventChannel.receiveAsFlow()

    private val places = AddressPickers(
        scope = viewModelScope,
        repository = employees,
        messenger = messenger,
        read = ::storedBlock,
        write = ::setBlock,
        isPresentLocked = { local.value.choices.person.sameAsPermanent },
    )

    private val policyChanger = LeavePolicyChanger(viewModelScope, employees, messenger) { policyId ->
        choose { it.copy(leavePolicyId = policyId) }
        changes.markChanged()
    }

    override val policyDays: Map<String, TextFieldState>
        get() = policyChanger.days

    val state: StateFlow<SiteSupervisorFormUiState> =
        combine(sessionManager.state, local, texts, policyChanger.state) { session, local, texts, policy -> describe(session, local, texts, policy) }
            .stateIn(viewModelScope, SharingStarted.Eagerly, describe(sessionManager.state.value, local.value, Texts(), LeavePolicyChangeState()))

    init {
        viewModelScope.launch {
            texts.collect { current ->
                val changed = current.fields.filter { (field, text) -> text != filledWith[field].orEmpty() }.keys
                if (!local.value.touched.containsAll(changed)) local.update { it.copy(touched = it.touched + changed) }
            }
        }
        if (state.value.canUse) load()
    }

    private fun zone(session: SessionState = sessionManager.state.value): ZoneId = CompanyTime.zoneOf(session.user)

    private fun describe(session: SessionState, local: Local, texts: Texts, policy: LeavePolicyChangeState): SiteSupervisorFormUiState {
        val values = local.choices.withTexts(texts)
        val canUse = SiteSupervisorRules.canUseForm(Access.of(session), isEditing)
        val prerequisites = if (local.optionsLoaded) SiteSupervisorFormRules.missingPrerequisites(local.policies) else emptyList()
        val busy = local.isSaving || policy.isChecking
        return SiteSupervisorFormUiState(
            isEditing = isEditing,
            canUse = canUse,
            loading = local.loading,
            loadError = local.loadError,
            isLoaded = local.isLoaded,
            isRefreshing = local.isRefreshing,
            values = values,
            errors = (if (local.showsAllErrors) EmployeeFormField.entries else local.touched)
                .mapNotNull { field -> values.failure(field, isEditing)?.let { field to it } }.toMap(),
            missingChoices = if (local.showsAllErrors) values.missingChoices(offeredSiteIds(local)) else emptySet(),
            countries = local.countries,
            nationalityNames = local.countries.pickerNames(),
            sites = local.sites,
            assignedSiteIds = local.assignedSiteIds,
            policies = local.policies,
            optionsLoaded = local.optionsLoaded,
            prerequisites = prerequisites,
            storedDocuments = local.storedDocuments,
            newFiles = local.newFiles,
            photoUrl = local.pickedPhoto?.let { "file://${it.path}" } ?: mediaUrls.fileUrl(local.photoPath),
            isSaving = local.isSaving,
            isCheckingPolicy = policy.isChecking,
            policyChange = policy.change,
            isConfirmingPolicy = policy.isConfirming,
            sheet = local.sheet,
            datePicker = local.datePicker,
            today = time.now().dayAt(zone(session)),
            canSave = canUse && local.isLoaded && !busy && local.optionsLoaded && prerequisites.isEmpty() &&
                values.isValid(isEditing, offeredSiteIds(local)),
        )
    }

    private fun offeredSiteIds(local: Local): Set<String> =
        SiteSupervisorFormRules.offeredSites(local.sites, local.assignedSiteIds).mapNotNull { it.id.filled() }.toSet()

    // Loading

    /** The first load, and the retry of a change whose supervisor could not be read. */
    fun load() {
        if (!state.value.canUse || local.value.loading) return
        local.update { it.copy(loading = true, loadError = null) }
        viewModelScope.launch {
            readCountries()
            if (supervisorId != null) {
                try {
                    fill(supervisors.supervisor(supervisorId))
                } catch (cancelled: CancellationException) {
                    throw cancelled
                } catch (failure: Exception) {
                    local.update { it.copy(loading = false, loadError = failure) }
                    return@launch
                }
            }
            local.update { it.copy(loading = false, isLoaded = true) }
            readOptions()
            places.resolveStored(local.value.countries)
            if (supervisorId == null) prefillNew()
        }
    }

    // A new person most often joins today and lives in Kuwait; both stay changeable.
    private fun prefillNew() {
        choose { it.copy(joinDate = it.joinDate ?: time.now().dayAt(zone())) }
        if (local.value.choices.person.permanent.countryId == null) {
            local.value.countries.homeCountry()?.let { places.chooseCountry(EmployeeAddressKind.PERMANENT, it) }
        }
    }

    /** Pull to refresh: the lists the form chooses from are read again. */
    fun refresh() {
        if (!local.value.isLoaded || local.value.isRefreshing) return
        local.update { it.copy(isRefreshing = true) }
        viewModelScope.launch {
            try {
                readCountries()
                readOptions()
            } finally {
                local.update { it.copy(isRefreshing = false) }
            }
        }
    }

    /** The countries are optional: without them the pickers are empty, as in the Flutter form. */
    private suspend fun readCountries() {
        try {
            val countries = profiles.nationalities()
            local.update { it.copy(countries = countries) }
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (_: Exception) {
            // The form stays usable; the lists can be read again with a pull.
        }
    }

    private suspend fun readOptions() {
        try {
            val sites = employees.sites()
            // The policy the supervisor has stays choosable (Flutter `_withAssignedLeavePolicy`).
            val policies = SiteSupervisorFormRules.policyChoices(supervisors.leavePolicies(), local.value.assignedPolicy)
            local.update { it.copy(sites = sites, policies = policies, optionsLoaded = true) }
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (failure: Exception) {
            messenger.showError(failure)
        }
    }

    private fun fill(supervisor: SiteSupervisor) {
        val record = SiteSupervisorFormRules.record(supervisor, zone())
        val values = record.values.person
        val typed = mapOf(
            EmployeeFormField.NAME to values.name,
            EmployeeFormField.EMAIL to values.email,
            EmployeeFormField.MOBILE to values.mobile.number,
            EmployeeFormField.HEIGHT to values.height,
            EmployeeFormField.WEIGHT to values.weight,
            EmployeeFormField.ADDRESS to values.permanent.line,
            EmployeeFormField.EMPLOYEE_NUMBER to values.employeeNumber,
            EmployeeFormField.PASSPORT_NUMBER to values.passportNumber,
            EmployeeFormField.CIVIL_ID to values.civilId,
            EmployeeFormField.DRIVING_LICENCE to values.drivingLicence,
            EmployeeFormField.QUALIFICATION to values.qualification,
            EmployeeFormField.EXPERIENCE to values.experience,
            EmployeeFormField.NOTES to values.notes,
        )
        typed.forEach { (field, text) ->
            filledWith[field] = text
            input(field).setTextAndPlaceCursorAtEnd(text)
        }
        presentLine.setTextAndPlaceCursorAtEnd(values.present.line)
        local.update {
            it.copy(
                choices = record.values,
                storedDocuments = record.documents,
                photoPath = record.photoPath,
                assignedPolicy = record.leavePolicy,
                assignedSiteIds = record.assignedSiteIds,
            )
        }
    }

    // Choices

    override fun openSheet(sheet: EmployeeFormSheet) {
        if (state.value.isBusy) return
        local.update { it.copy(sheet = sheet) }
    }

    override fun dismissSheet() = local.update { it.copy(sheet = null) }

    override fun chooseGender(gender: Gender) {
        dismissSheet()
        choose { it.copy(gender = gender) }
    }

    override fun chooseNationality(name: String) {
        dismissSheet()
        val id = local.value.countries.idOf(name) ?: return
        choose { it.copy(nationalityId = id) }
    }

    /**
     * Ticks or clears a site on the checklist, which stays open. A switched-off site the
     * supervisor has can only be cleared.
     */
    fun toggleSite(site: EmployeeSite) {
        val id = site.id.filled() ?: return
        val now = local.value
        val listed = now.sites.firstOrNull { it.id.filled() == id } ?: return
        if (!SiteSupervisorFormRules.canToggleSite(listed, id in now.choices.siteIds, now.assignedSiteIds)) return
        local.update { current ->
            val ids = current.choices.siteIds
            current.copy(choices = current.choices.copy(siteIds = if (id in ids) ids - id else ids + id))
        }
    }

    override fun chooseMobileCountry(country: Country) {
        local.update { current ->
            val touched = if (input(EmployeeFormField.MOBILE).text.isNotEmpty()) current.touched + EmployeeFormField.MOBILE else current.touched
            val person = current.choices.person
            current.copy(
                choices = current.choices.copy(person = person.copy(mobile = person.mobile.copy(country = country))),
                touched = touched,
                sheet = null,
            )
        }
    }

    /** Sunday is 0. The server takes at most five days. */
    override fun toggleWeekOff(day: Int) {
        if (day !in 0..6) return
        val days = local.value.choices.person.weekOffDays
        when {
            day in days -> choose { it.copy(weekOffDays = days - day) }
            days.size >= EmployeeRules.MAX_WEEK_OFF_DAYS -> messenger.show(uiText(R.string.week_off_days_max), MessageKind.ERROR)
            else -> choose { it.copy(weekOffDays = days + day) }
        }
    }

    override fun openDatePicker(field: EmployeeDateField) {
        if (state.value.isBusy) return
        local.update { it.copy(datePicker = field) }
    }

    override fun dismissDatePicker() = local.update { it.copy(datePicker = null) }

    override fun chooseDate(date: LocalDate) {
        val field = local.value.datePicker ?: return
        local.update { it.copy(datePicker = null) }
        setDate(field, date)
    }

    /** The expiry dates can be emptied again. */
    override fun clearDate(field: EmployeeDateField) {
        if (field == EmployeeDateField.BIRTH || field == EmployeeDateField.JOIN) return
        setDate(field, null)
    }

    private fun setDate(field: EmployeeDateField, date: LocalDate?) {
        when (field) {
            EmployeeDateField.BIRTH -> choose { it.copy(dateOfBirth = date) }
            EmployeeDateField.JOIN -> choose { it.copy(joinDate = date) }
            EmployeeDateField.CIVIL_ID_EXPIRY -> {
                choose { it.copy(civilIdExpiry = date) }
                touch(EmployeeFormField.CIVIL_ID_EXPIRY)
            }
            EmployeeDateField.PASSPORT_EXPIRY -> {
                choose { it.copy(passportExpiry = date) }
                touch(EmployeeFormField.PASSPORT_EXPIRY)
            }
            EmployeeDateField.LICENCE_EXPIRY -> choose { it.copy(drivingLicenceExpiry = date) }
        }
    }

    private fun touch(field: EmployeeFormField) = local.update { it.copy(touched = it.touched + field) }

    /** Changes the fields the supervisor shares with an employee. */
    private fun choose(change: (EmployeeFormValues) -> EmployeeFormValues) =
        local.update { it.copy(choices = it.choices.copy(person = change(it.choices.person))) }

    // Addresses

    override fun setSameAsPermanent(isOn: Boolean) {
        val current = local.value.choices.person
        if (!isOn && current.sameAsPermanent) {
            // The copied values stay, as in the Flutter form.
            val permanentLine = input(EmployeeFormField.ADDRESS).text.toString()
            presentLine.setTextAndPlaceCursorAtEnd(permanentLine)
            places.restart(EmployeeAddressKind.PRESENT)
            choose { it.copy(present = it.permanent.copy(line = permanentLine), sameAsPermanent = false) }
        } else {
            choose { it.copy(sameAsPermanent = isOn) }
        }
    }

    override fun chooseCountry(kind: EmployeeAddressKind, country: Nationality) {
        dismissSheet()
        places.chooseCountry(kind, country)
    }

    override fun chooseState(kind: EmployeeAddressKind, id: String) {
        dismissSheet()
        places.chooseState(kind, id)
    }

    override fun chooseCity(kind: EmployeeAddressKind, id: String) {
        dismissSheet()
        places.chooseCity(kind, id)
    }

    /** "Please select country first" and "Please select state first", for a field that cannot open yet. */
    override fun explainPlace(level: PlaceLevel) = places.explain(level)

    private fun storedBlock(kind: EmployeeAddressKind): EmployeeAddress {
        val person = local.value.choices.person
        return if (kind == EmployeeAddressKind.PERMANENT) person.permanent else person.present
    }

    private fun setBlock(kind: EmployeeAddressKind, block: EmployeeAddress) = choose {
        if (kind == EmployeeAddressKind.PERMANENT) it.copy(permanent = block) else it.copy(present = block)
    }

    // Picture and files

    /** A picture from the library, stored when the form is saved. */
    fun onPhotoPicked(file: LocalFile) {
        if (local.value.isSaving) return
        local.update { it.copy(pickedPhoto = file) }
    }

    override fun openFileSource() {
        if (!EmployeeRules.DOCUMENTS.hasRoom(state.value.fileCount)) {
            messenger.show(uiText(R.string.file_count_limit, EmployeeRules.DOCUMENTS.maxCount), MessageKind.ERROR)
            return
        }
        openSheet(EmployeeFormSheet.FileSource)
    }

    fun onFilesPicked(picked: List<LocalFile>) {
        val result = EmployeeRules.DOCUMENTS.check(picked, state.value.fileCount)
        reportPick(messenger, result, EmployeeRules.DOCUMENTS)
        if (result.accepted.isNotEmpty()) local.update { it.copy(newFiles = it.newFiles + result.accepted) }
    }

    override fun removeNewFile(file: LocalFile) = local.update { it.copy(newFiles = it.newFiles - file) }

    /** Takes a stored file out; it is deleted when the supervisor is saved. */
    override fun removeStoredDocument(file: AttachedFile) = local.update { current ->
        current.copy(
            storedDocuments = current.storedDocuments - file,
            removedDocumentIds = current.removedDocumentIds + listOfNotNull(file.id.filled()),
        )
    }

    override fun fileUrl(path: String): String? = mediaUrls.fileUrl(path.trim().ifEmpty { null })

    // Leave policy

    /**
     * A new supervisor simply takes the policy. A change first asks the server whether the
     * policy may change, shows what it would do, and moves the supervisor once confirmed.
     */
    fun chooseLeavePolicy(policy: LeavePolicyOption) {
        dismissSheet()
        val policyId = policy.id.filled() ?: return
        if (supervisorId == null) {
            choose { it.copy(leavePolicyId = policyId) }
            return
        }
        if (policyId == local.value.choices.person.leavePolicyId) return
        policyChanger.start(supervisorId, policy)
    }

    override fun dismissPolicyChange() = policyChanger.dismiss()

    /** "Confirm Policy Change": the server moves the supervisor at once, and the form takes the policy. */
    override fun confirmPolicyChange() {
        if (supervisorId != null) policyChanger.confirm(supervisorId)
    }

    // Saving

    /**
     * A tap on the button of an unfinished form: every field and picker that keeps it from
     * being saved says so, and nothing is sent.
     */
    fun showAllErrors() = local.update { it.copy(showsAllErrors = true) }

    /** Stores the new files and the picture, then saves. A change is always sent, as in the Flutter form. */
    fun save() {
        val snapshot = state.value
        if (!snapshot.canSave) return
        val values = snapshot.values
        local.update { it.copy(isSaving = true, sheet = null) }
        viewModelScope.launch {
            try {
                val now = local.value
                val stored = try {
                    val documents = uploads.uploadTaskFiles(now.newFiles) { EMPLOYEE_DOCUMENT_TYPE }
                        .map { FileBody.uploaded(it.path, it.name, it.size, it.type) }
                    val photo = now.pickedPhoto?.let { uploads.uploadImage(File(it.path), it.mimeType, EMPLOYEE_PHOTO_FOLDER) }
                    documents to photo
                } catch (cancelled: CancellationException) {
                    throw cancelled
                } catch (_: Exception) {
                    messenger.show(uiText(R.string.something_went_wrong_in_uploading_document_please_try_again), MessageKind.ERROR)
                    return@launch
                }
                val draft = values.draft(
                    isEditing = isEditing,
                    offeredSiteIds = offeredSiteIds(now),
                    countries = now.countries,
                    documents = stored.first,
                    photoPath = stored.second,
                    removedDocumentIds = now.removedDocumentIds,
                )
                if (supervisorId != null) {
                    supervisors.update(supervisorId, draft)
                    messenger.showSuccess(uiText(R.string.site_supervisor_updated_successfully))
                } else {
                    supervisors.create(draft)
                    messenger.showSuccess(uiText(R.string.site_supervisor_created_successfully))
                }
                changes.markChanged()
                eventChannel.trySend(SiteSupervisorFormEvent.Saved)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isSaving = false) }
            }
        }
    }

    /** The typed fields at one moment. */
    private data class Texts(val fields: Map<EmployeeFormField, String> = emptyMap(), val presentLine: String = "")

    private fun SiteSupervisorFormValues.withTexts(texts: Texts): SiteSupervisorFormValues {
        fun text(field: EmployeeFormField) = texts.fields[field].orEmpty()
        return copy(
            person = person.copy(
                name = text(EmployeeFormField.NAME),
                email = text(EmployeeFormField.EMAIL),
                mobile = person.mobile.copy(number = text(EmployeeFormField.MOBILE)),
                password = text(EmployeeFormField.PASSWORD),
                height = text(EmployeeFormField.HEIGHT),
                weight = text(EmployeeFormField.WEIGHT),
                employeeNumber = text(EmployeeFormField.EMPLOYEE_NUMBER),
                permanent = person.permanent.copy(line = text(EmployeeFormField.ADDRESS)),
                present = person.present.copy(line = texts.presentLine),
                civilId = text(EmployeeFormField.CIVIL_ID),
                passportNumber = text(EmployeeFormField.PASSPORT_NUMBER),
                drivingLicence = text(EmployeeFormField.DRIVING_LICENCE),
                qualification = text(EmployeeFormField.QUALIFICATION),
                experience = text(EmployeeFormField.EXPERIENCE),
                notes = text(EmployeeFormField.NOTES),
            ),
        )
    }

    /**
     * @property choices what is chosen rather than typed; its typed members are read from the fields.
     * @property assignedPolicy the supervisor's policy as the change opened, kept among the choices.
     * @property assignedSiteIds the supervisor's sites as the change opened; switched-off ones stay choosable.
     */
    private data class Local(
        val loading: Boolean = false,
        val loadError: Throwable? = null,
        val isLoaded: Boolean = false,
        val isRefreshing: Boolean = false,
        val choices: SiteSupervisorFormValues = SiteSupervisorFormValues(),
        val touched: Set<EmployeeFormField> = emptySet(),
        val showsAllErrors: Boolean = false,
        val countries: List<Nationality> = emptyList(),
        val sites: List<EmployeeSite> = emptyList(),
        val policies: List<LeavePolicyOption> = emptyList(),
        val assignedPolicy: LeavePolicyOption? = null,
        val assignedSiteIds: Set<String> = emptySet(),
        val optionsLoaded: Boolean = false,
        val storedDocuments: List<AttachedFile> = emptyList(),
        val removedDocumentIds: List<String> = emptyList(),
        val newFiles: List<LocalFile> = emptyList(),
        val pickedPhoto: LocalFile? = null,
        val photoPath: String? = null,
        val isSaving: Boolean = false,
        val sheet: EmployeeFormSheet? = null,
        val datePicker: EmployeeDateField? = null,
    )
}
