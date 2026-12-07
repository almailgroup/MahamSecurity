package solutions.maham.feature.employees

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
import solutions.maham.core.country.Country
import solutions.maham.core.employee.EMPLOYEE_DOCUMENT_TYPE
import solutions.maham.core.employee.EMPLOYEE_PHOTO_FOLDER
import solutions.maham.core.employee.Employee
import solutions.maham.core.employee.EmployeeAddress
import solutions.maham.core.employee.EmployeeAddressKind
import solutions.maham.core.employee.EmployeeChanges
import solutions.maham.core.employee.EmployeeFieldError
import solutions.maham.core.employee.EmployeeFormField
import solutions.maham.core.employee.EmployeeFormRules
import solutions.maham.core.employee.EmployeeFormValues
import solutions.maham.core.employee.EmployeePrerequisite
import solutions.maham.core.employee.EmployeeRules
import solutions.maham.core.employee.EmployeeSite
import solutions.maham.core.employee.EmployeeType
import solutions.maham.core.employee.LeavePolicyChange
import solutions.maham.core.employee.LeavePolicyOption
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.ACTIVE_STATUS
import solutions.maham.core.model.AttachedFile
import solutions.maham.core.model.FileBody
import solutions.maham.core.profile.Gender
import solutions.maham.core.profile.Nationality
import solutions.maham.core.profile.idOf
import solutions.maham.core.profile.nameOf
import solutions.maham.core.profile.pickerNames
import solutions.maham.core.repository.EmployeeRepository
import solutions.maham.core.repository.ProfileRepository
import solutions.maham.core.repository.UploadRepository
import solutions.maham.core.repository.uploadTaskFiles
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.task.LocalFile
import solutions.maham.core.time.CompanyTime
import solutions.maham.core.time.TimeSource
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.message.reportPick
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.editprofile.FaceDetector

/** A list the form chooses from, open in a sheet. */
sealed interface EmployeeFormSheet {
    data object TypeList : EmployeeFormSheet

    data object GenderList : EmployeeFormSheet

    data object NationalityList : EmployeeFormSheet

    data object SiteList : EmployeeFormSheet

    data object PolicyList : EmployeeFormSheet

    data object MobileCountry : EmployeeFormSheet

    data object FileSource : EmployeeFormSheet

    data class Place(val kind: EmployeeAddressKind, val level: PlaceLevel) : EmployeeFormSheet
}

enum class PlaceLevel { COUNTRY, STATE, CITY }

/** The date fields of the form. */
enum class EmployeeDateField { BIRTH, JOIN, CIVIL_ID_EXPIRY, PASSPORT_EXPIRY, LICENCE_EXPIRY }

sealed interface EmployeeFormEvent {
    /** The employee was saved, or a change changed nothing; the form closes. */
    data object Saved : EmployeeFormEvent
}

/**
 * @property values what the form holds, the typed fields included.
 * @property errors the messages under the fields the user has changed.
 * @property optionsLoaded the lists the prerequisites are judged on have been read.
 * @property policyChange the change of leave policy waiting for its confirmation.
 */
data class EmployeeFormUiState(
    val isEditing: Boolean = false,
    val canUse: Boolean = false,
    val loading: Boolean = false,
    val loadError: Throwable? = null,
    val isLoaded: Boolean = false,
    val isRefreshing: Boolean = false,
    val values: EmployeeFormValues = EmployeeFormValues(),
    val errors: Map<EmployeeFormField, EmployeeFieldError> = emptyMap(),
    val countries: List<Nationality> = emptyList(),
    val nationalityNames: List<String> = emptyList(),
    val types: List<EmployeeType> = emptyList(),
    val sites: List<EmployeeSite> = emptyList(),
    val policies: List<LeavePolicyOption> = emptyList(),
    val optionsLoaded: Boolean = false,
    val typeTitle: String? = null,
    val showsSiteField: Boolean = true,
    val prerequisites: List<EmployeePrerequisite> = emptyList(),
    val storedDocuments: List<AttachedFile> = emptyList(),
    val newFiles: List<LocalFile> = emptyList(),
    val photoUrl: String? = null,
    val isProcessingPhoto: Boolean = false,
    val isSaving: Boolean = false,
    val isCheckingPolicy: Boolean = false,
    val policyChange: LeavePolicyChange? = null,
    val isConfirmingPolicy: Boolean = false,
    val sheet: EmployeeFormSheet? = null,
    val datePicker: EmployeeDateField? = null,
    val today: LocalDate = LocalDate.now(),
    val canSave: Boolean = false,
) {
    /** A change keeps the gender, the height, the weight and the join date, as the Flutter form does. */
    val locksPersonalDetails: Boolean
        get() = isEditing

    val isBusy: Boolean
        get() = isSaving || isProcessingPhoto || isCheckingPolicy

    val siteTitle: String?
        get() = values.siteId?.let { id -> sites.firstOrNull { it.id == id }?.name.filled() }

    val policyTitle: String?
        get() = values.leavePolicyId?.let { id -> policies.firstOrNull { it.id == id }?.policyName.filled() }

    val nationalityTitle: String?
        get() = countries.nameOf(values.nationalityId)

    /** Only an active site can take an employee. */
    val activeSites: List<EmployeeSite>
        get() = sites.filter { it.isActiveSite }

    val typeChoices: List<EmployeeType>
        get() = types.filter { it.displayTitle.isNotEmpty() }

    val fileCount: Int
        get() = storedDocuments.size + newFiles.size

    fun address(kind: EmployeeAddressKind): EmployeeAddress =
        if (kind == EmployeeAddressKind.PERMANENT) values.permanent else values.presentAddress

    /** The days a date field offers: the Flutter ranges, widened to take in a stored date. */
    fun range(field: EmployeeDateField): ClosedRange<LocalDate> = when (field) {
        EmployeeDateField.BIRTH -> EmployeeRules.birthRange(today, values.dateOfBirth)
        EmployeeDateField.JOIN -> EmployeeRules.joinRange(today, values.joinDate)
        EmployeeDateField.CIVIL_ID_EXPIRY -> EmployeeRules.expiryRange(today, values.civilIdExpiry)
        EmployeeDateField.PASSPORT_EXPIRY -> EmployeeRules.expiryRange(today, values.passportExpiry)
        EmployeeDateField.LICENCE_EXPIRY -> EmployeeRules.expiryRange(today, values.drivingLicenceExpiry)
    }

    fun dateOf(field: EmployeeDateField): LocalDate? = when (field) {
        EmployeeDateField.BIRTH -> values.dateOfBirth
        EmployeeDateField.JOIN -> values.joinDate
        EmployeeDateField.CIVIL_ID_EXPIRY -> values.civilIdExpiry
        EmployeeDateField.PASSPORT_EXPIRY -> values.passportExpiry
        EmployeeDateField.LICENCE_EXPIRY -> values.drivingLicenceExpiry
    }
}

/**
 * "Add Employee" and "Edit Employee" (Flutter `GuardEntryScreen` and `GuardEntryForm`).
 *
 * The form reads the countries, the active employee types, the sites and the leave policies,
 * and for a change the employee again. It cannot be saved while the company lacks an employee
 * type, a leave policy or an active site, or while a changed employee's site is off. Field rules
 * are the server's; a field shows its message once the user changed it, and "Create" or
 * "Update" stays off until every rule passes.
 */
@HiltViewModel(assistedFactory = EmployeeFormViewModel.Factory::class)
class EmployeeFormViewModel @AssistedInject constructor(
    @Assisted private val employeeId: String?,
    private val repository: EmployeeRepository,
    private val profiles: ProfileRepository,
    private val uploads: UploadRepository,
    private val faces: FaceDetector,
    private val changes: EmployeeChanges,
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
    private val mediaUrls: MediaUrls,
    private val time: TimeSource,
) : ViewModel() {

    @AssistedFactory
    interface Factory {
        fun create(employeeId: String?): EmployeeFormViewModel
    }

    private val isEditing = employeeId != null

    /** The typed fields; the expiry dates are chosen, not typed. */
    private val inputs: Map<EmployeeFormField, TextFieldState> =
        (EmployeeFormField.entries - setOf(EmployeeFormField.PASSPORT_EXPIRY, EmployeeFormField.CIVIL_ID_EXPIRY))
            .associateWith { TextFieldState() }

    /** The present address line while "Same as permanent address" is off. */
    val presentLine = TextFieldState()

    fun input(field: EmployeeFormField): TextFieldState = inputs.getValue(field)

    /** What each field was filled with from the record; a field differing from it was changed by the user. */
    private val filledWith = mutableMapOf<EmployeeFormField, String>()

    private val texts = snapshotFlow { Texts(inputs.mapValues { it.value.text.toString() }, presentLine.text.toString()) }

    private val local = MutableStateFlow(Local())
    private val eventChannel = Channel<EmployeeFormEvent>(Channel.BUFFERED)
    val events: Flow<EmployeeFormEvent> = eventChannel.receiveAsFlow()

    private val generations = mutableMapOf(EmployeeAddressKind.PERMANENT to 0, EmployeeAddressKind.PRESENT to 0)
    private var policyDaysJob: Job? = null

    /** The days of each type of the new policy while "Change Leave Policy" is open. */
    var policyDays: Map<String, TextFieldState> = emptyMap()
        private set

    val state: StateFlow<EmployeeFormUiState> =
        combine(sessionManager.state, local, texts) { session, local, texts -> describe(session, local, texts) }
            .stateIn(viewModelScope, SharingStarted.Eagerly, describe(sessionManager.state.value, local.value, Texts()))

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

    private fun describe(session: SessionState, local: Local, texts: Texts): EmployeeFormUiState {
        val values = local.choices.withTexts(texts)
        val access = Access.of(session)
        val canUse = access.allows(if (isEditing) EmployeeRules.UPDATE else EmployeeRules.ADD_FORM)
        val prerequisites = if (local.optionsLoaded) {
            EmployeeFormRules.missingPrerequisites(isEditing, local.types, local.policies, local.sites, values.siteId)
        } else {
            emptyList()
        }
        val busy = local.isSaving || local.isProcessingPhoto || local.isCheckingPolicy
        return EmployeeFormUiState(
            isEditing = isEditing,
            canUse = canUse,
            loading = local.loading,
            loadError = local.loadError,
            isLoaded = local.isLoaded,
            isRefreshing = local.isRefreshing,
            values = values,
            errors = local.touched.mapNotNull { field -> values.failure(field, isEditing)?.let { field to it } }.toMap(),
            countries = local.countries,
            nationalityNames = local.countries.pickerNames(),
            types = local.types,
            sites = local.sites,
            policies = local.policies,
            optionsLoaded = local.optionsLoaded,
            typeTitle = local.typeTitle,
            showsSiteField = !isEditing || !local.recordHadSite,
            prerequisites = prerequisites,
            storedDocuments = local.storedDocuments,
            newFiles = local.newFiles,
            photoUrl = local.pickedPhoto?.let { "file://${it.path}" } ?: mediaUrls.fileUrl(local.photoPath),
            isProcessingPhoto = local.isProcessingPhoto,
            isSaving = local.isSaving,
            isCheckingPolicy = local.isCheckingPolicy,
            policyChange = local.policyChange,
            isConfirmingPolicy = local.isConfirmingPolicy,
            sheet = local.sheet,
            datePicker = local.datePicker,
            today = time.now().dayAt(zone(session)),
            canSave = canUse && local.isLoaded && !busy && local.optionsLoaded && prerequisites.isEmpty() && values.isValid(isEditing),
        )
    }

    // Loading

    /** The first load, and the retry of a change whose employee could not be read. */
    fun load() {
        if (!state.value.canUse || local.value.loading) return
        local.update { it.copy(loading = true, loadError = null) }
        viewModelScope.launch {
            readCountries()
            if (employeeId != null) {
                try {
                    fill(repository.employee(employeeId))
                } catch (cancelled: CancellationException) {
                    throw cancelled
                } catch (failure: Exception) {
                    local.update { it.copy(loading = false, loadError = failure) }
                    return@launch
                }
            }
            local.update { it.copy(loading = false, isLoaded = true) }
            readOptions()
            if (employeeId == null) readDefaults()
            resolveAddressLists()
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
            // Only active types can be given to an employee.
            val types = repository.allTypes(ACTIVE_STATUS)
            val sites = repository.sites()
            val policies = repository.leavePolicies()
            local.update { it.copy(types = types, sites = sites, policies = policies, optionsLoaded = true) }
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (failure: Exception) {
            messenger.showError(failure)
        }
    }

    /** Without the setting the switch starts off; the Flutter form does the same. */
    private suspend fun readDefaults() {
        try {
            val enabled = repository.formDefaults().assetReturnEnabled ?: return
            choose { it.copy(assetReturnEnabled = enabled) }
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (_: Exception) {
            // The switch stays off.
        }
    }

    private fun fill(employee: Employee) {
        val record = EmployeeFormRules.record(employee, zone())
        val values = record.values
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
                choices = values,
                typeTitle = record.typeTitle,
                storedDocuments = record.documents,
                photoPath = record.photoPath,
                recordHadSite = record.hadSite,
                baseline = values.comparable(),
            )
        }
    }

    /** Reads the states and cities of the addresses a change opened with. */
    private suspend fun resolveAddressLists() {
        EmployeeAddressKind.entries.forEach { kind ->
            var block = storedBlock(kind)
            if (!block.hasCountry) return@forEach
            if (block.countryId == null) {
                val wanted = block.countryName.trim().lowercase()
                block = block.copy(countryId = local.value.countries.firstOrNull { it.name?.trim()?.lowercase() == wanted }?.id)
                setBlock(kind, block)
            }
            val countryId = block.countryId ?: return@forEach
            loadStates(countryId, kind, keepSelection = true)
        }
    }

    // Choices

    fun openSheet(sheet: EmployeeFormSheet) {
        if (state.value.isBusy) return
        local.update { it.copy(sheet = sheet) }
    }

    fun dismissSheet() = local.update { it.copy(sheet = null) }

    fun chooseType(type: EmployeeType) {
        val id = type.id.filled() ?: return
        local.update { it.copy(typeTitle = type.displayTitle.ifEmpty { null }, sheet = null) }
        choose { it.copy(employeeTypeId = id) }
    }

    fun chooseGender(gender: Gender) {
        dismissSheet()
        if (isEditing) return
        choose { it.copy(gender = gender) }
    }

    fun chooseNationality(name: String) {
        dismissSheet()
        val id = local.value.countries.idOf(name) ?: return
        choose { it.copy(nationalityId = id) }
    }

    fun chooseSite(site: EmployeeSite) {
        dismissSheet()
        if (!state.value.showsSiteField || !site.isActiveSite) return
        val id = site.id.filled() ?: return
        choose { it.copy(siteId = id) }
    }

    fun chooseMobileCountry(country: Country) {
        local.update { current ->
            val touched = if (input(EmployeeFormField.MOBILE).text.isNotEmpty()) current.touched + EmployeeFormField.MOBILE else current.touched
            current.copy(choices = current.choices.copy(mobile = current.choices.mobile.copy(country = country)), touched = touched, sheet = null)
        }
    }

    /** Sunday is 0. The server takes at most five days. */
    fun toggleWeekOff(day: Int) {
        if (day !in 0..6) return
        val days = local.value.choices.weekOffDays
        when {
            day in days -> choose { it.copy(weekOffDays = days - day) }
            days.size >= EmployeeRules.MAX_WEEK_OFF_DAYS -> messenger.show(uiText(R.string.week_off_days_max), MessageKind.ERROR)
            else -> choose { it.copy(weekOffDays = days + day) }
        }
    }

    fun setAssetReturn(enabled: Boolean) = choose { it.copy(assetReturnEnabled = enabled) }

    fun openDatePicker(field: EmployeeDateField) {
        if (state.value.isBusy) return
        if (isEditing && field == EmployeeDateField.JOIN) return
        local.update { it.copy(datePicker = field) }
    }

    fun dismissDatePicker() = local.update { it.copy(datePicker = null) }

    fun chooseDate(date: LocalDate) {
        val field = local.value.datePicker ?: return
        local.update { it.copy(datePicker = null) }
        setDate(field, date)
    }

    /** The expiry dates can be emptied again. */
    fun clearDate(field: EmployeeDateField) {
        if (field == EmployeeDateField.BIRTH || field == EmployeeDateField.JOIN) return
        setDate(field, null)
    }

    private fun setDate(field: EmployeeDateField, date: LocalDate?) {
        when (field) {
            EmployeeDateField.BIRTH -> choose { it.copy(dateOfBirth = date) }
            EmployeeDateField.JOIN -> if (!isEditing) choose { it.copy(joinDate = date) }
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

    private fun choose(change: (EmployeeFormValues) -> EmployeeFormValues) = local.update { it.copy(choices = change(it.choices)) }

    // Addresses

    fun setSameAsPermanent(isOn: Boolean) {
        val current = local.value.choices
        if (!isOn && current.sameAsPermanent) {
            // The copied values stay, as in the Flutter form.
            val permanentLine = input(EmployeeFormField.ADDRESS).text.toString()
            presentLine.setTextAndPlaceCursorAtEnd(permanentLine)
            nextGeneration(EmployeeAddressKind.PRESENT)
            choose { it.copy(present = it.permanent.copy(line = permanentLine), sameAsPermanent = false) }
        } else {
            choose { it.copy(sameAsPermanent = isOn) }
        }
    }

    fun chooseCountry(kind: EmployeeAddressKind, country: Nationality) {
        dismissSheet()
        if (isLockedPresent(kind)) return
        val id = country.id.filled() ?: return
        val block = storedBlock(kind)
        if (block.countryId == id) return
        setBlock(kind, block.withCountry(id, country.name.orEmpty()))
        viewModelScope.launch { loadStates(id, kind, keepSelection = false) }
    }

    fun chooseState(kind: EmployeeAddressKind, id: String) {
        dismissSheet()
        if (isLockedPresent(kind)) return
        val block = storedBlock(kind)
        val place = block.states?.firstOrNull { it.id == id } ?: return
        if (block.stateId == id) return
        setBlock(kind, block.withState(id, place.name.orEmpty()))
        viewModelScope.launch { loadCities(id, kind, keepSelection = false) }
    }

    fun chooseCity(kind: EmployeeAddressKind, id: String) {
        dismissSheet()
        if (isLockedPresent(kind)) return
        val block = storedBlock(kind)
        val place = block.cities?.firstOrNull { it.id == id } ?: return
        setBlock(kind, block.withCity(id, place.name.orEmpty()))
    }

    /** "Please select country first" and "Please select state first", for a field that cannot open yet. */
    fun explainPlace(level: PlaceLevel) {
        val message = if (level == PlaceLevel.CITY) R.string.please_select_state_first else R.string.please_select_country_first
        messenger.show(uiText(message), MessageKind.ERROR)
    }

    private fun isLockedPresent(kind: EmployeeAddressKind) = kind == EmployeeAddressKind.PRESENT && local.value.choices.sameAsPermanent

    private fun storedBlock(kind: EmployeeAddressKind): EmployeeAddress =
        if (kind == EmployeeAddressKind.PERMANENT) local.value.choices.permanent else local.value.choices.present

    private fun setBlock(kind: EmployeeAddressKind, block: EmployeeAddress) = choose {
        if (kind == EmployeeAddressKind.PERMANENT) it.copy(permanent = block) else it.copy(present = block)
    }

    private fun updateBlock(kind: EmployeeAddressKind, change: (EmployeeAddress) -> EmployeeAddress) = setBlock(kind, change(storedBlock(kind)))

    private fun nextGeneration(kind: EmployeeAddressKind): Int {
        val next = generations.getValue(kind) + 1
        generations[kind] = next
        return next
    }

    /** Reads a country's states; an answer for a country chosen before is dropped. */
    private suspend fun loadStates(countryId: String, kind: EmployeeAddressKind, keepSelection: Boolean) {
        val generation = nextGeneration(kind)
        try {
            val states = repository.states(countryId)
            if (generations[kind] != generation) return
            updateBlock(kind) { block ->
                block.copy(states = states, stateId = if (keepSelection) EmployeeAddress.resolve(block.stateId, block.stateName, states) else block.stateId)
            }
            val stateId = storedBlock(kind).stateId
            if (keepSelection && stateId != null) loadCities(stateId, kind, keepSelection = true)
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (failure: Exception) {
            messenger.showError(failure)
        }
    }

    private suspend fun loadCities(stateId: String, kind: EmployeeAddressKind, keepSelection: Boolean) {
        val generation = nextGeneration(kind)
        try {
            val cities = repository.cities(stateId)
            if (generations[kind] != generation) return
            updateBlock(kind) { block ->
                block.copy(cities = cities, cityId = if (keepSelection) EmployeeAddress.resolve(block.cityId, block.cityName, cities) else block.cityId)
            }
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (failure: Exception) {
            messenger.showError(failure)
        }
    }

    // Picture and files

    /** A picture from the library: the server keeps only pictures with a face. It is stored when the form is saved. */
    fun onPhotoPicked(file: LocalFile) {
        val now = local.value
        if (now.isProcessingPhoto || now.isSaving) return
        local.update { it.copy(isProcessingPhoto = true) }
        viewModelScope.launch {
            try {
                if (faces.hasFace(file.path)) {
                    local.update { it.copy(pickedPhoto = file) }
                } else {
                    messenger.show(uiText(R.string.face_not_detected_please_upload_a_profile_with_your_face), MessageKind.ERROR)
                }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isProcessingPhoto = false) }
            }
        }
    }

    fun openFileSource() {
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

    fun removeNewFile(file: LocalFile) = local.update { it.copy(newFiles = it.newFiles - file) }

    /** Takes a stored file out; it is deleted when the employee is saved. */
    fun removeStoredDocument(file: AttachedFile) = local.update { current ->
        current.copy(
            storedDocuments = current.storedDocuments - file,
            removedDocumentIds = current.removedDocumentIds + listOfNotNull(file.id.filled()),
        )
    }

    fun fileUrl(path: String): String? = mediaUrls.fileUrl(path.trim().ifEmpty { null })

    // Leave policy

    /**
     * A new employee simply takes the policy. A change first asks the server whether the
     * policy may change, shows what it would do, and moves the employee once confirmed
     * (Flutter `canChangeLeavePolicy`, `changeLeavePolicyPreview`).
     */
    fun chooseLeavePolicy(policy: LeavePolicyOption) {
        dismissSheet()
        val policyId = policy.id.filled() ?: return
        if (employeeId == null) {
            choose { it.copy(leavePolicyId = policyId) }
            return
        }
        val now = local.value
        if (policyId == now.choices.leavePolicyId || now.isCheckingPolicy || now.policyChange != null) return
        local.update { it.copy(isCheckingPolicy = true) }
        viewModelScope.launch {
            try {
                val check = repository.leavePolicyChangeCheck(employeeId)
                if (check.canChange != true) {
                    // The server's reason is an untranslated key; the Flutter app shows this.
                    messenger.show(uiText(R.string.cannot_change_leave_policy), MessageKind.ERROR)
                    return@launch
                }
                val preview = repository.previewLeavePolicyChange(employeeId, policyId)
                openPolicyChange(LeavePolicyChange.of(policy, preview))
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isCheckingPolicy = false) }
            }
        }
    }

    private fun openPolicyChange(change: LeavePolicyChange) {
        val fields = change.allocations.associate { allocation -> allocation.code to TextFieldState(allocation.days) }
        policyDays = fields
        local.update { it.copy(policyChange = change) }
        policyDaysJob?.cancel()
        policyDaysJob = viewModelScope.launch {
            snapshotFlow { fields.mapValues { it.value.text.toString() } }.collect { days ->
                local.update { current ->
                    val open = current.policyChange ?: return@update current
                    current.copy(policyChange = days.entries.fold(open) { change, (code, text) -> change.withDays(code, text) })
                }
            }
        }
    }

    fun dismissPolicyChange() {
        if (local.value.isConfirmingPolicy) return
        closePolicyChange()
    }

    private fun closePolicyChange() {
        policyDaysJob?.cancel()
        policyDays = emptyMap()
        local.update { it.copy(policyChange = null) }
    }

    /** "Confirm Policy Change": the server moves the employee at once, and the form takes the policy. */
    fun confirmPolicyChange() {
        val change = local.value.policyChange ?: return
        val policyId = change.policy.id.filled() ?: return
        if (employeeId == null || !change.isValid || local.value.isConfirmingPolicy) return
        local.update { it.copy(isConfirmingPolicy = true) }
        viewModelScope.launch {
            try {
                repository.confirmLeavePolicyChange(employeeId, policyId, change.overrides())
                choose { it.copy(leavePolicyId = policyId) }
                changes.markChanged()
                local.update { it.copy(isConfirmingPolicy = false) }
                closePolicyChange()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                local.update { it.copy(isConfirmingPolicy = false) }
                messenger.showError(failure)
            }
        }
    }

    // Saving

    /** Whether saving a change would change anything: a field, a file or the picture. */
    private fun hasChanges(values: EmployeeFormValues): Boolean {
        val now = local.value
        val baseline = now.baseline ?: return true
        return values.comparable() != baseline || now.newFiles.isNotEmpty() || now.removedDocumentIds.isNotEmpty() || now.pickedPhoto != null
    }

    /** Stores the new files and the picture, then saves. A change that changes nothing closes as saved, as in Flutter. */
    fun save() {
        val snapshot = state.value
        if (!snapshot.canSave) return
        val values = snapshot.values
        if (isEditing && !hasChanges(values)) {
            messenger.showSuccess(uiText(R.string.employee_updated_successfully))
            eventChannel.trySend(EmployeeFormEvent.Saved)
            return
        }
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
                val draft = values.draft(isEditing, now.countries, stored.first, stored.second, now.removedDocumentIds)
                if (employeeId != null) {
                    repository.update(employeeId, draft)
                    messenger.showSuccess(uiText(R.string.employee_updated_successfully))
                } else {
                    repository.create(draft)
                    messenger.showSuccess(uiText(R.string.employee_created_successfully))
                }
                changes.markChanged()
                eventChannel.trySend(EmployeeFormEvent.Saved)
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

    private fun EmployeeFormValues.withTexts(texts: Texts): EmployeeFormValues {
        fun text(field: EmployeeFormField) = texts.fields[field].orEmpty()
        return copy(
            name = text(EmployeeFormField.NAME),
            email = text(EmployeeFormField.EMAIL),
            mobile = mobile.copy(number = text(EmployeeFormField.MOBILE)),
            password = text(EmployeeFormField.PASSWORD),
            height = text(EmployeeFormField.HEIGHT),
            weight = text(EmployeeFormField.WEIGHT),
            employeeNumber = text(EmployeeFormField.EMPLOYEE_NUMBER),
            permanent = permanent.copy(line = text(EmployeeFormField.ADDRESS)),
            present = present.copy(line = texts.presentLine),
            civilId = text(EmployeeFormField.CIVIL_ID),
            passportNumber = text(EmployeeFormField.PASSPORT_NUMBER),
            drivingLicence = text(EmployeeFormField.DRIVING_LICENCE),
            qualification = text(EmployeeFormField.QUALIFICATION),
            experience = text(EmployeeFormField.EXPERIENCE),
            notes = text(EmployeeFormField.NOTES),
        )
    }

    /**
     * @property choices what is chosen rather than typed; its typed members are read from the fields.
     * @property baseline the record as it opened, to tell whether a change changes anything.
     * @property recordHadSite the employee had a site when the change opened; one without may choose.
     */
    private data class Local(
        val loading: Boolean = false,
        val loadError: Throwable? = null,
        val isLoaded: Boolean = false,
        val isRefreshing: Boolean = false,
        val choices: EmployeeFormValues = EmployeeFormValues(),
        val touched: Set<EmployeeFormField> = emptySet(),
        val countries: List<Nationality> = emptyList(),
        val types: List<EmployeeType> = emptyList(),
        val sites: List<EmployeeSite> = emptyList(),
        val policies: List<LeavePolicyOption> = emptyList(),
        val optionsLoaded: Boolean = false,
        val typeTitle: String? = null,
        val storedDocuments: List<AttachedFile> = emptyList(),
        val removedDocumentIds: List<String> = emptyList(),
        val newFiles: List<LocalFile> = emptyList(),
        val pickedPhoto: LocalFile? = null,
        val photoPath: String? = null,
        val isProcessingPhoto: Boolean = false,
        val isSaving: Boolean = false,
        val isCheckingPolicy: Boolean = false,
        val policyChange: LeavePolicyChange? = null,
        val isConfirmingPolicy: Boolean = false,
        val sheet: EmployeeFormSheet? = null,
        val datePicker: EmployeeDateField? = null,
        val baseline: List<Any?>? = null,
        val recordHadSite: Boolean = false,
    )
}
