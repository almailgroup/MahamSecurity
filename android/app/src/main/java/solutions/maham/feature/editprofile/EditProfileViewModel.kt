package solutions.maham.feature.editprofile

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.setTextAndPlaceCursorAtEnd
import androidx.compose.runtime.snapshotFlow
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import java.io.File
import java.time.LocalDate
import java.time.ZoneId
import javax.inject.Inject
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.flow.filterNotNull
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.country.Country
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.model.Permission
import solutions.maham.core.model.User
import solutions.maham.core.profile.CredentialKind
import solutions.maham.core.profile.Gender
import solutions.maham.core.profile.Nationality
import solutions.maham.core.profile.ProfileField
import solutions.maham.core.profile.ProfileFieldError
import solutions.maham.core.profile.ProfileFields
import solutions.maham.core.profile.ProfileFormKind
import solutions.maham.core.profile.ProfilePhone
import solutions.maham.core.profile.ProfileRequests
import solutions.maham.core.profile.ProfileRules
import solutions.maham.core.profile.VerifiedCredential
import solutions.maham.core.profile.idOf
import solutions.maham.core.profile.nameOf
import solutions.maham.core.repository.ProfileRepository
import solutions.maham.core.repository.UploadRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.task.LocalFile
import solutions.maham.core.time.TimeSource
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText

/** Tells whether a photo shows a face; the profile picture must. */
fun interface FaceDetector {
    suspend fun hasFace(path: String): Boolean
}

/** A date of the form, each picked in a calendar. */
enum class ProfileDateField { DATE_OF_BIRTH, CIVIL_ID_EXPIRY, PASSPORT_EXPIRY, DRIVING_LICENCE_EXPIRY }

/** Which of the form's sheets is open. */
enum class EditProfileSheet { PICTURE_SOURCE, GENDER, NATIONALITY, COUNTRY }

/**
 * @property canUpdate a company role needs `company_profile_update`; without it the form only shows.
 * @property fields what the form holds now.
 * @property errors the messages under the fields: the ones that show while typing, and those a
 *   failed save revealed, until their field is changed.
 * @property blocked a field refuses its value, which keeps "Save" off.
 * @property email the address shown: a verified new one, else the stored one; [mobile] likewise.
 * @property sendingCode a one-time code is being sent before the change of that credential opens.
 * @property pictureInProgress the photo being checked, uploaded and saved.
 */
data class EditProfileUiState(
    val kind: ProfileFormKind,
    val canUpdate: Boolean,
    val displayName: String,
    val email: String,
    val mobile: ProfilePhone,
    val imageUrl: String?,
    val fields: ProfileFields,
    val errors: Map<ProfileField, ProfileFieldError> = emptyMap(),
    val blocked: Boolean = false,
    val nationalities: List<Nationality> = emptyList(),
    val sheet: EditProfileSheet? = null,
    val datePicker: ProfileDateField? = null,
    val today: LocalDate = LocalDate.now(),
    val sendingCode: CredentialKind? = null,
    val pictureInProgress: String? = null,
    val isSaving: Boolean = false,
    val isRefreshing: Boolean = false,
) {
    val nationalityName: String?
        get() = nationalities.nameOf(fields.nationalityId)

    val isBusy: Boolean
        get() = isSaving || pictureInProgress != null

    val canSave: Boolean
        get() = canUpdate && !isBusy && !blocked

    fun dateOf(field: ProfileDateField): LocalDate? = when (field) {
        ProfileDateField.DATE_OF_BIRTH -> fields.dateOfBirth
        ProfileDateField.CIVIL_ID_EXPIRY -> fields.civilIdExpiry
        ProfileDateField.PASSPORT_EXPIRY -> fields.passportExpiry
        ProfileDateField.DRIVING_LICENCE_EXPIRY -> fields.drivingLicenceExpiry
    }
}

sealed interface EditProfileEvent {
    /** The code to the current email address or number was sent; its change opens with [token]. */
    data class OpenCredentialChange(val kind: CredentialKind, val token: String) : EditProfileEvent
}

/**
 * "User Profile": the signed-in user's own profile. A company, a company role and a site
 * supervisor change their name and picture, and through one-time codes their email address and
 * mobile number, all saved at once. An employee changes every field, sent as a request that the
 * site supervisor and the company approve.
 */
@HiltViewModel
class EditProfileViewModel @Inject constructor(
    private val sessionManager: SessionManager,
    private val repository: ProfileRepository,
    private val uploads: UploadRepository,
    private val faces: FaceDetector,
    private val mediaUrls: MediaUrls,
    private val messenger: AppMessenger,
    private val time: TimeSource,
) : ViewModel() {

    private val user: User? get() = sessionManager.state.value.user
    private val kind = ProfileFormKind.of(user?.accountType)

    val name = TextFieldState()
    val email = TextFieldState()
    val mobileNumber = TextFieldState()
    val height = TextFieldState()
    val weight = TextFieldState()
    val qualification = TextFieldState()
    val experience = TextFieldState()
    val civilId = TextFieldState()
    val passportNumber = TextFieldState()
    val drivingLicence = TextFieldState()

    private val local = MutableStateFlow(Local())

    private val texts = snapshotFlow {
        Texts(
            name.text.toString(), email.text.toString(), mobileNumber.text.toString(), height.text.toString(),
            weight.text.toString(), qualification.text.toString(), experience.text.toString(), civilId.text.toString(),
            passportNumber.text.toString(), drivingLicence.text.toString(),
        )
    }

    private val eventChannel = Channel<EditProfileEvent>(Channel.BUFFERED)

    val events: Flow<EditProfileEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<EditProfileUiState>

    init {
        user?.let(::populate)
        state = combine(texts, local, sessionManager.state, ::describe)
            .stateIn(viewModelScope, SharingStarted.Eagerly, describe(currentTexts(), local.value, sessionManager.state.value))
        // The form follows the profile whenever it is fetched again, as the Flutter form does. A
        // new email address or number, which the server saves as its code is accepted, changes
        // only its own field, so what the user has typed elsewhere stays.
        viewModelScope.launch {
            var shown = user
            sessionManager.state.map { it.user }.filterNotNull().distinctUntilChanged().drop(1).collect { changed ->
                val before = shown
                shown = changed
                if (before != null && before.copy(email = changed.email, mobile = changed.mobile) == changed) {
                    populateCredentials(changed)
                } else {
                    populate(changed)
                }
            }
        }
        if (kind == ProfileFormKind.EMPLOYEE) loadNationalities()
    }

    private fun currentTexts() = Texts(
        name.text.toString(), email.text.toString(), mobileNumber.text.toString(), height.text.toString(),
        weight.text.toString(), qualification.text.toString(), experience.text.toString(), civilId.text.toString(),
        passportNumber.text.toString(), drivingLicence.text.toString(),
    )

    private fun populate(user: User) {
        val fields = ProfileFields.of(user)
        name.setTextAndPlaceCursorAtEnd(fields.name)
        email.setTextAndPlaceCursorAtEnd(fields.email)
        mobileNumber.setTextAndPlaceCursorAtEnd(fields.mobile.number)
        height.setTextAndPlaceCursorAtEnd(fields.height)
        weight.setTextAndPlaceCursorAtEnd(fields.weight)
        qualification.setTextAndPlaceCursorAtEnd(fields.qualification)
        experience.setTextAndPlaceCursorAtEnd(fields.experience)
        civilId.setTextAndPlaceCursorAtEnd(fields.civilId)
        passportNumber.setTextAndPlaceCursorAtEnd(fields.passportNumber)
        drivingLicence.setTextAndPlaceCursorAtEnd(fields.drivingLicence)
        local.update {
            it.copy(
                country = fields.mobile.country,
                gender = fields.gender,
                nationalityId = fields.nationalityId,
                dateOfBirth = fields.dateOfBirth,
                civilIdExpiry = fields.civilIdExpiry,
                passportExpiry = fields.passportExpiry,
                drivingLicenceExpiry = fields.drivingLicenceExpiry,
                revealed = emptyMap(),
            )
        }
    }

    private fun populateCredentials(user: User) {
        val fields = ProfileFields.of(user)
        email.setTextAndPlaceCursorAtEnd(fields.email)
        mobileNumber.setTextAndPlaceCursorAtEnd(fields.mobile.number)
        local.update { it.copy(country = fields.mobile.country) }
    }

    private fun fieldsOf(texts: Texts, local: Local) = ProfileFields(
        name = texts.name,
        email = local.pendingEmail?.value ?: texts.email,
        mobile = local.pendingMobile?.let { ProfilePhone.parse(it.value) } ?: ProfilePhone(local.country, texts.mobile),
        gender = local.gender,
        dateOfBirth = local.dateOfBirth,
        height = texts.height,
        weight = texts.weight,
        nationalityId = local.nationalityId,
        experience = texts.experience,
        qualification = texts.qualification,
        civilId = texts.civilId,
        civilIdExpiry = local.civilIdExpiry,
        passportNumber = texts.passportNumber,
        passportExpiry = local.passportExpiry,
        drivingLicence = texts.drivingLicence,
        drivingLicenceExpiry = local.drivingLicenceExpiry,
    )

    private fun today(): LocalDate = time.now().dayAt(ZoneId.systemDefault())

    private fun describe(texts: Texts, local: Local, session: SessionState): EditProfileUiState {
        val user = session.user
        val fields = fieldsOf(texts, local)
        val today = today()
        val live = ProfileRules.liveErrors(fields, kind, today)
        val saveErrors = ProfileRules.saveErrors(fields, kind, today)
        // A revealed error stays until its field is changed.
        val revealed = local.revealed.filter { (field, value) -> value == field.valueIn(fields) }.keys.mapNotNull { field ->
            saveErrors[field]?.let { field to it }
        }.toMap()
        return EditProfileUiState(
            kind = kind,
            canUpdate = Access.of(session).allows(Permission.COMPANY_PROFILE_UPDATE),
            displayName = user?.name.orEmpty(),
            email = user?.email.orEmpty(),
            mobile = fields.mobile,
            imageUrl = mediaUrls.fileUrl(user?.profileImage ?: user?.guardDetails?.profileImage),
            fields = fields,
            errors = revealed + live,
            blocked = live.isNotEmpty(),
            nationalities = local.nationalities,
            sheet = local.sheet,
            datePicker = local.datePicker,
            today = today,
            sendingCode = local.sendingCode,
            pictureInProgress = local.pictureInProgress,
            isSaving = local.isSaving,
            isRefreshing = local.isRefreshing,
        )
    }

    /** Pull to refresh: the profile is fetched again, and the form follows it. */
    fun refresh() {
        if (local.value.isRefreshing) return
        local.update { it.copy(isRefreshing = true) }
        viewModelScope.launch {
            try {
                sessionManager.refreshProfile()
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isRefreshing = false) }
            }
        }
    }

    private fun loadNationalities() {
        viewModelScope.launch {
            try {
                val list = repository.nationalities()
                local.update { it.copy(nationalities = list) }
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (_: Exception) {
                // Without the list the nationality cannot be picked; the rest of the form still works.
                return@launch
            }
        }
    }

    // Pickers

    fun openSheet(sheet: EditProfileSheet) {
        if (!state.value.canUpdate || state.value.isBusy) return
        local.update { it.copy(sheet = sheet) }
    }

    fun dismissSheet() = local.update { it.copy(sheet = null) }

    fun chooseCountry(country: Country) = local.update { it.copy(country = country, sheet = null) }

    fun chooseGender(gender: Gender) = local.update { it.copy(gender = gender, sheet = null) }

    /** The nationality [name], as the picker lists it; its country is the first with that name. */
    fun chooseNationality(name: String) {
        val id = local.value.nationalities.idOf(name) ?: return
        local.update { it.copy(nationalityId = id, sheet = null) }
    }

    fun openDatePicker(field: ProfileDateField) {
        if (!state.value.canUpdate || state.value.isBusy) return
        local.update { it.copy(datePicker = field) }
    }

    fun dismissDatePicker() = local.update { it.copy(datePicker = null) }

    fun chooseDate(day: LocalDate) {
        local.update {
            when (it.datePicker) {
                ProfileDateField.DATE_OF_BIRTH -> it.copy(dateOfBirth = day, datePicker = null)
                ProfileDateField.CIVIL_ID_EXPIRY -> it.copy(civilIdExpiry = day, datePicker = null)
                ProfileDateField.PASSPORT_EXPIRY -> it.copy(passportExpiry = day, datePicker = null)
                ProfileDateField.DRIVING_LICENCE_EXPIRY -> it.copy(drivingLicenceExpiry = day, datePicker = null)
                null -> it
            }
        }
    }

    // Email address and mobile number

    /** Sends a code to the current email address or number, then opens the change. */
    fun changeCredential(kind: CredentialKind) {
        val now = state.value
        if (this.kind != ProfileFormKind.ACCOUNT || !now.canUpdate || now.isBusy || local.value.sendingCode != null) return
        local.update { it.copy(sendingCode = kind) }
        viewModelScope.launch {
            try {
                val token = repository.sendCodeToCurrent(kind)
                eventChannel.send(EditProfileEvent.OpenCredentialChange(kind, token))
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(sendingCode = null) }
            }
        }
    }

    /** A new email address or number was verified; it is saved with the profile. */
    fun applyCredential(credential: VerifiedCredential) {
        local.update {
            when (credential.kind) {
                CredentialKind.EMAIL -> it.copy(pendingEmail = credential)
                CredentialKind.MOBILE -> it.copy(pendingMobile = credential)
            }
        }
        if (credential.kind == CredentialKind.EMAIL) email.setTextAndPlaceCursorAtEnd(credential.value)
    }

    // Saving

    fun save() {
        if (!state.value.canSave) return
        if (!passesChecks()) return
        submit(picturePath = null)
    }

    /**
     * A tap on "Save" while a field refuses its value: every field that "Save" would refuse says
     * so, not only the one being typed in.
     */
    fun showAllErrors() {
        revealSaveErrors()
    }

    /** Checks every field as "Save" does; reveals what is refused and says why. */
    private fun passesChecks(): Boolean {
        val errors = revealSaveErrors()
        if (errors.isEmpty()) return true
        messenger.show(errors.values.first().message(), MessageKind.ERROR)
        return false
    }

    private fun revealSaveErrors(): Map<ProfileField, ProfileFieldError> {
        val fields = state.value.fields
        val errors = ProfileRules.saveErrors(fields, kind, today())
        if (errors.isNotEmpty()) local.update { it.copy(revealed = errors.keys.associateWith { field -> field.valueIn(fields) }) }
        return errors
    }

    /** A photo was taken or picked: it must show a face; it is uploaded and saved with the form. */
    fun onPicturePicked(file: LocalFile) {
        val now = state.value
        if (!now.canUpdate || now.isBusy) return
        local.update { it.copy(pictureInProgress = file.path, sheet = null) }
        viewModelScope.launch {
            try {
                if (!faces.hasFace(file.path)) {
                    messenger.show(uiText(R.string.face_not_detected_please_upload_a_profile_with_your_face), MessageKind.ERROR)
                    return@launch
                }
                if (!passesChecks()) return@launch
                val path = uploads.uploadImage(File(file.path), file.mimeType, PICTURE_FOLDER)
                send(path)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(pictureInProgress = null) }
            }
        }
    }

    private fun submit(picturePath: String?) {
        local.update { it.copy(isSaving = true) }
        viewModelScope.launch {
            try {
                send(picturePath)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                messenger.showError(failure)
            } finally {
                local.update { it.copy(isSaving = false) }
            }
        }
    }

    private suspend fun send(picturePath: String?) {
        val user = user ?: return
        val now = local.value
        val fields = state.value.fields
        when (kind) {
            ProfileFormKind.ACCOUNT -> {
                repository.updateProfile(ProfileRequests.accountProfile(fields, picturePath, now.pendingEmail, now.pendingMobile))
                local.update { it.copy(pendingEmail = null, pendingMobile = null) }
                messenger.showSuccess(
                    uiText(if (picturePath != null) R.string.profile_image_updated_successfully else R.string.profile_updated_successfully),
                )
            }
            ProfileFormKind.EMPLOYEE -> {
                val body = ProfileRequests.employeeChanges(fields, user, picturePath)
                if (body.isEmpty) {
                    // Nothing changed: the Flutter form reports it as saved without asking.
                    messenger.showSuccess(uiText(R.string.profile_updated_successfully))
                    return
                }
                repository.requestChanges(body)
                messenger.showSuccess(uiText(R.string.profile_update_request_sent_successfully))
            }
        }
        refreshProfile()
    }

    private suspend fun refreshProfile() {
        try {
            sessionManager.refreshProfile()
        } catch (cancelled: CancellationException) {
            throw cancelled
        } catch (_: Exception) {
            // The change is saved; the profile is read again the next time it is opened.
        }
    }

    private data class Texts(
        val name: String,
        val email: String,
        val mobile: String,
        val height: String,
        val weight: String,
        val qualification: String,
        val experience: String,
        val civilId: String,
        val passportNumber: String,
        val drivingLicence: String,
    )

    private data class Local(
        val country: Country = ProfilePhone().country,
        val gender: Gender = Gender.MALE,
        val nationalityId: String? = null,
        val dateOfBirth: LocalDate? = null,
        val civilIdExpiry: LocalDate? = null,
        val passportExpiry: LocalDate? = null,
        val drivingLicenceExpiry: LocalDate? = null,
        val nationalities: List<Nationality> = emptyList(),
        val sheet: EditProfileSheet? = null,
        val datePicker: ProfileDateField? = null,
        val pendingEmail: VerifiedCredential? = null,
        val pendingMobile: VerifiedCredential? = null,
        val sendingCode: CredentialKind? = null,
        val pictureInProgress: String? = null,
        val isSaving: Boolean = false,
        val isRefreshing: Boolean = false,
        /** The fields a failed save revealed, with the value each had then. */
        val revealed: Map<ProfileField, Any?> = emptyMap(),
    )

    private companion object {
        /** The folder the Flutter app stores profile pictures under. */
        const val PICTURE_FOLDER = "profile"
    }
}

/** The value of this field in [fields], to tell whether it changed. */
internal fun ProfileField.valueIn(fields: ProfileFields): Any? = when (this) {
    ProfileField.NAME -> fields.name
    ProfileField.EMAIL -> fields.email
    ProfileField.MOBILE -> fields.mobile
    ProfileField.DATE_OF_BIRTH -> fields.dateOfBirth
    ProfileField.HEIGHT -> fields.height
    ProfileField.WEIGHT -> fields.weight
    ProfileField.QUALIFICATION -> fields.qualification
    ProfileField.EXPERIENCE -> fields.experience
    ProfileField.CIVIL_ID -> fields.civilId
    ProfileField.CIVIL_ID_EXPIRY -> fields.civilIdExpiry
    ProfileField.PASSPORT_NUMBER -> fields.passportNumber
    ProfileField.PASSPORT_EXPIRY -> fields.passportExpiry
    ProfileField.DRIVING_LICENCE -> fields.drivingLicence
    ProfileField.DRIVING_LICENCE_EXPIRY -> fields.drivingLicenceExpiry
}
