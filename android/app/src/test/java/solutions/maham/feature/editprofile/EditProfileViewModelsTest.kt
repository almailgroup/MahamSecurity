package solutions.maham.feature.editprofile

import androidx.compose.runtime.snapshots.Snapshot
import androidx.lifecycle.SavedStateHandle
import java.time.LocalDate
import kotlin.time.Instant
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.country.Countries
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.GuardDetails
import solutions.maham.core.model.OtpPurpose
import solutions.maham.core.model.Permission
import solutions.maham.core.model.User
import solutions.maham.core.profile.AccountProfileBody
import solutions.maham.core.profile.CredentialKind
import solutions.maham.core.profile.Gender
import solutions.maham.core.profile.Nationality
import solutions.maham.core.profile.ProfileChangeRequestBody
import solutions.maham.core.profile.ProfileField
import solutions.maham.core.profile.ProfileFieldError
import solutions.maham.core.profile.ProfileFormKind
import solutions.maham.core.profile.VerifiedCredential
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.user
import solutions.maham.core.task.LocalFile
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.ScriptedAuthRepository
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.testing.FakeFaceDetector
import solutions.maham.testing.ScriptedAccountRepository
import solutions.maham.testing.ScriptedProfileRepository
import solutions.maham.testing.ScriptedUploadRepository
import solutions.maham.testing.TestTime
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testMediaUrls

private val supervisor = User(
    id = "ss-1",
    name = "Sara",
    email = "sara@example.com",
    mobile = "+965 51234567",
    accountType = AccountType.SITE_SUPERVISOR,
)

private val employee = User(
    id = "g-1",
    name = "Omar",
    email = "omar@example.com",
    mobile = "+965 59876543",
    accountType = AccountType.GUARD,
    guardDetails = GuardDetails(gender = "male", height = "175", nationality = "c-1", experience = 3),
)

@OptIn(ExperimentalCoroutinesApi::class)
class EditProfileViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedProfileRepository().apply {
        nationalities = listOf(Nationality("c-1", "Kuwait", "Kuwaiti"), Nationality("c-2", "India", "Indian"))
    }
    private val uploads = ScriptedUploadRepository()
    private val faces = FakeFaceDetector()
    private val messenger = AppMessenger()
    private val accounts = ScriptedAccountRepository()
    private val time = TestTime(Instant.parse("2026-12-02T09:00:00Z"))

    private suspend fun viewModel(user: User, vararg permissions: Permission) =
        EditProfileViewModel(signedInSession(user, *permissions, accounts = accounts), server, uploads, faces, testMediaUrls, messenger, time)

    @Test
    fun `a site supervisor's form holds the stored values and saves only its own members`() = runTest {
        val viewModel = viewModel(supervisor)
        val shown = record(messenger)
        // The session read the profile once when it was restored.
        accounts.calls.clear()
        accounts.profileAnswer = { supervisor.copy(name = "Sara Ali") }

        assertEquals(ProfileFormKind.ACCOUNT, viewModel.state.value.kind)
        assertEquals("Sara", viewModel.name.text.toString())
        assertEquals("51234567", viewModel.state.value.mobile.number)
        // Employees' fields are not read for an account.
        assertTrue(server.nationalities.isNotEmpty() && viewModel.state.value.nationalities.isEmpty())

        viewModel.name.type("Sara Ali")
        viewModel.save()

        assertEquals(listOf(AccountProfileBody(name = "Sara Ali")), server.updates)
        assertEquals(listOf("profile"), accounts.calls)
        assertEquals(listOf(AppMessage(uiText(R.string.profile_updated_successfully), MessageKind.SUCCESS)), shown)
    }

    @Test
    fun `a company role without the update key only sees the form`() = runTest {
        val role = supervisor.copy(accountType = AccountType.COMPANY_ROLE)
        val viewModel = viewModel(role, Permission.COMPANY_PROFILE_VIEW)

        assertFalse(viewModel.state.value.canUpdate)
        assertFalse(viewModel.state.value.canSave)
        viewModel.changeCredential(CredentialKind.EMAIL)
        viewModel.save()
        assertTrue(server.currentCodes.isEmpty())
        assertTrue(server.updates.isEmpty())

        assertTrue(viewModel(role, Permission.COMPANY_PROFILE_VIEW, Permission.COMPANY_PROFILE_UPDATE).state.value.canUpdate)
    }

    @Test
    fun `a new email address is proved with codes first and saved with its token`() = runTest {
        val viewModel = viewModel(supervisor)

        viewModel.changeCredential(CredentialKind.EMAIL)
        assertEquals(listOf(CredentialKind.EMAIL), server.currentCodes)
        assertEquals(EditProfileEvent.OpenCredentialChange(CredentialKind.EMAIL, "t-current"), viewModel.events.first())

        viewModel.applyCredential(VerifiedCredential(CredentialKind.EMAIL, "t-verified", "new@example.com"))
        Snapshot.sendApplyNotifications()
        assertEquals("new@example.com", viewModel.email.text.toString())
        viewModel.save()

        assertEquals(listOf(AccountProfileBody(name = "Sara", email = "new@example.com", emailToken = "t-verified")), server.updates)
    }

    @Test
    fun `a number that does not fit its country keeps save off`() = runTest {
        val viewModel = viewModel(employee)

        viewModel.mobileNumber.type("123")
        assertEquals(ProfileFieldError.MOBILE_INVALID, viewModel.state.value.errors[ProfileField.MOBILE])
        assertFalse(viewModel.state.value.canSave)
        viewModel.chooseCountry(Countries.byDialCode("91")!!)
        viewModel.mobileNumber.type("9876543210")
        assertTrue(viewModel.state.value.canSave)
    }

    @Test
    fun `Save while a field refuses its value shows every refused field and sends nothing`() = runTest {
        val viewModel = viewModel(employee)
        val shown = record(messenger)

        viewModel.height.type("400")
        viewModel.mobileNumber.type("123")
        assertFalse(viewModel.state.value.canSave)
        assertNull("only the field being typed in speaks so far", viewModel.state.value.errors[ProfileField.HEIGHT])

        viewModel.showAllErrors()

        assertEquals(ProfileFieldError.HEIGHT_FORMAT, viewModel.state.value.errors[ProfileField.HEIGHT])
        assertEquals(ProfileFieldError.MOBILE_INVALID, viewModel.state.value.errors[ProfileField.MOBILE])
        assertTrue(server.changeRequests.isEmpty())
        assertEquals("the messages are under the fields, not in a banner", emptyList<AppMessage>(), shown)
    }

    @Test
    fun `an employee asks for the changed fields only`() = runTest {
        val viewModel = viewModel(employee)
        val shown = record(messenger)
        accounts.calls.clear()
        accounts.profileAnswer = { employee }
        assertEquals("Kuwaiti", viewModel.state.value.nationalityName)

        viewModel.chooseNationality("Indian")
        viewModel.chooseGender(Gender.MALE)
        viewModel.openDatePicker(ProfileDateField.DATE_OF_BIRTH)
        viewModel.chooseDate(LocalDate.of(1992, 3, 4))
        viewModel.experience.type("5")
        viewModel.save()

        assertEquals(listOf(ProfileChangeRequestBody(dateOfBirth = "1992-03-04", nationalityId = "c-2", experience = 5)), server.changeRequests)
        assertEquals(listOf(AppMessage(uiText(R.string.profile_update_request_sent_successfully), MessageKind.SUCCESS)), shown)
        assertEquals(listOf("profile"), accounts.calls)
    }

    @Test
    fun `an employee with nothing changed is told it is saved and nothing is sent`() = runTest {
        val viewModel = viewModel(employee)
        val shown = record(messenger)

        viewModel.save()

        assertTrue(server.changeRequests.isEmpty())
        assertEquals(listOf(AppMessage(uiText(R.string.profile_updated_successfully), MessageKind.SUCCESS)), shown)
    }

    @Test
    fun `a refused field shows its error after save until it is changed`() = runTest {
        val viewModel = viewModel(employee)
        val shown = record(messenger)

        viewModel.height.type("400")
        assertNull(viewModel.state.value.errors[ProfileField.HEIGHT])
        viewModel.save()

        assertEquals(ProfileFieldError.HEIGHT_FORMAT, viewModel.state.value.errors[ProfileField.HEIGHT])
        assertEquals(listOf(AppMessage(uiText(R.string.height_format), MessageKind.ERROR)), shown)
        assertTrue(server.changeRequests.isEmpty())

        viewModel.height.type("4000")
        assertNull(viewModel.state.value.errors[ProfileField.HEIGHT])
    }

    @Test
    fun `a picture without a face is refused before it is uploaded`() = runTest {
        faces.hasFace = false
        val viewModel = viewModel(supervisor)
        val shown = record(messenger)

        viewModel.onPicturePicked(LocalFile("/cache/p.jpg", "p.jpg", "image/jpeg", 10))

        assertEquals(listOf("/cache/p.jpg"), faces.checked)
        assertTrue(uploads.uploads.isEmpty())
        assertNull(viewModel.state.value.pictureInProgress)
        assertEquals(listOf(AppMessage(uiText(R.string.face_not_detected_please_upload_a_profile_with_your_face), MessageKind.ERROR)), shown)
    }

    @Test
    fun `a picture with a face is uploaded and saved at once`() = runTest {
        uploads.answer = { "profile/p.jpg" }
        val viewModel = viewModel(supervisor)
        val shown = record(messenger)

        viewModel.onPicturePicked(LocalFile("/cache/p.jpg", "p.jpg", "image/jpeg", 10))

        assertEquals(listOf(ScriptedUploadRepository.Upload("p.jpg", "image/jpeg", "profile")), uploads.uploads)
        assertEquals(listOf(AccountProfileBody(profileImage = "profile/p.jpg", name = "Sara")), server.updates)
        assertEquals(listOf(AppMessage(uiText(R.string.profile_image_updated_successfully), MessageKind.SUCCESS)), shown)
    }

    @Test
    fun `an employee's picture goes into a change request`() = runTest {
        uploads.answer = { "profile/p.jpg" }
        val viewModel = viewModel(employee)

        viewModel.onPicturePicked(LocalFile("/cache/p.jpg", "p.jpg", "image/jpeg", 10))

        assertEquals(listOf(ProfileChangeRequestBody(profileImage = "profile/p.jpg")), server.changeRequests)
    }

    @Test
    fun `a refused save stays on the form and shows the server's text`() = runTest {
        server.failure = httpFailure(400, "Email exists")
        val viewModel = viewModel(employee)
        val shown = record(messenger)
        viewModel.email.type("taken@example.com")

        viewModel.save()

        assertFalse(viewModel.state.value.isSaving)
        assertEquals(MessageKind.ERROR, shown.single().kind)
    }
}

@OptIn(ExperimentalCoroutinesApi::class)
class ChangeCredentialViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val auth = ScriptedAuthRepository()
    private val profiles = ScriptedProfileRepository()
    private val messenger = AppMessenger()
    private val accounts = ScriptedAccountRepository()
    private var session: SessionManager? = null

    private suspend fun sessionManager(): SessionManager =
        session ?: signedInSession(supervisor, accounts = accounts).also { session = it }

    private suspend fun viewModel(kind: CredentialKind, messenger: AppMessenger = this.messenger) =
        ChangeCredentialViewModel(ChangeCredentialRoute(kind.value, "t-1"), SavedStateHandle(), auth, profiles, sessionManager(), messenger)

    /** Through both codes, with [typed] as the new value; the second code is answered by [answer]. */
    private suspend fun change(
        kind: CredentialKind,
        typed: String,
        messenger: AppMessenger = this.messenger,
        answer: suspend () -> String,
    ): ChangeCredentialViewModel {
        val answers = mutableListOf<suspend () -> String>({ "t-old-verified" }, answer)
        auth.verifyAnswer = { answers.removeAt(0)() }
        profiles.newToken = "t-new-code"
        val viewModel = viewModel(kind, messenger)
        viewModel.code.type("1234")
        viewModel.verify()
        viewModel.newValue.type(typed)
        viewModel.submitNewValue()
        viewModel.code.type("9876")
        viewModel.verify()
        return viewModel
    }

    @Test
    fun `a new address is sent in lower case, and the session shows it once its code is accepted`() = runTest {
        val viewModel = change(CredentialKind.EMAIL, " Sara.New@Example.COM ") { "t-new-verified" }

        assertEquals(
            listOf(
                ScriptedAuthRepository.VerifyCall("1234", "t-1", OtpPurpose.VERIFY_OLD_CREDENTIAL, 2),
                ScriptedAuthRepository.VerifyCall("9876", "t-new-code", OtpPurpose.VERIFY_NEW_CREDENTIAL, 2),
            ),
            auth.verifyCalls,
        )
        assertEquals(listOf(Triple(CredentialKind.EMAIL, "t-old-verified", "sara.new@example.com")), profiles.newCodes)
        assertEquals(VerifiedCredential(CredentialKind.EMAIL, "t-new-verified", "sara.new@example.com"), viewModel.state.value.verified)
        assertEquals("sara.new@example.com", sessionManager().state.value.user?.email)
        // The rest of the session is as it was.
        assertEquals("+965 51234567", sessionManager().state.value.user?.mobile)
    }

    @Test
    fun `a new number is in the session once its code is accepted`() = runTest {
        change(CredentialKind.MOBILE, "55554444") { "t-new-verified" }

        assertEquals(listOf(Triple(CredentialKind.MOBILE, "t-old-verified", "+965 55554444")), profiles.newCodes)
        assertEquals("+965 55554444", sessionManager().state.value.user?.mobile)
        assertEquals("sara@example.com", sessionManager().state.value.user?.email)
    }

    @Test
    fun `a value the server refuses as its code is checked says so in its words and changes nothing`() = runTest {
        // The server's translated words for validation.email_already_exist, mobile_already_exist and mobile_invalid.
        val refusals = listOf(
            CredentialKind.EMAIL to "Email already exists.",
            CredentialKind.MOBILE to "Mobile number already exists.",
            CredentialKind.MOBILE to "Please enter a valid mobile number.",
        )
        for ((kind, words) in refusals) {
            // A messenger of its own each time: the banner shows one message until it is closed.
            val messenger = AppMessenger()
            val shown = record(messenger)
            val viewModel = change(kind, if (kind == CredentialKind.EMAIL) "taken@example.com" else "55554444", messenger) {
                throw httpFailure(422, words)
            }

            assertEquals(words, listOf(AppMessage(uiText(words), MessageKind.ERROR)), shown)
            assertEquals(CredentialStep.VERIFY_NEW, viewModel.state.value.step)
            assertNull(viewModel.state.value.verified)
            assertFalse(viewModel.state.value.isWorking)
            assertEquals(supervisor.email, sessionManager().state.value.user?.email)
            assertEquals(supervisor.mobile, sessionManager().state.value.user?.mobile)
        }
    }

    @Test
    fun `a value the server refuses as its code is sent says so in its words and stays on the step`() = runTest {
        auth.verifyAnswer = { "t-old-verified" }
        profiles.failure = httpFailure(422, "Email already exists.")
        val shown = record(messenger)
        val viewModel = viewModel(CredentialKind.EMAIL)
        viewModel.code.type("1234")
        viewModel.verify()
        viewModel.newValue.type("taken@example.com")
        viewModel.submitNewValue()

        assertEquals(listOf(AppMessage(uiText("Email already exists."), MessageKind.ERROR)), shown)
        assertEquals(CredentialStep.ENTER_NEW, viewModel.state.value.step)
        assertEquals(supervisor.email, sessionManager().state.value.user?.email)
    }

    @Test
    fun `after the change the profile shows the new address, keeps what was typed, and saves with the token`() = runTest {
        val sessionManager = sessionManager()
        val profile = EditProfileViewModel(sessionManager, profiles, ScriptedUploadRepository(), FakeFaceDetector(), testMediaUrls, messenger, TestTime(Instant.parse("2026-12-02T09:00:00Z")))
        profile.name.type("Sara Ali")

        val credential = change(CredentialKind.EMAIL, "sara.new@example.com") { "t-new-verified" }.state.value.verified!!
        assertEquals("sara.new@example.com", profile.email.text.toString())
        assertEquals("Sara Ali", profile.name.text.toString())

        profile.applyCredential(credential)
        accounts.profileAnswer = { supervisor.copy(name = "Sara Ali", email = "sara.new@example.com") }
        profile.save()

        assertEquals(
            listOf(AccountProfileBody(name = "Sara Ali", email = "sara.new@example.com", emailToken = "t-new-verified")),
            profiles.updates,
        )
        assertEquals("sara.new@example.com", sessionManager.state.value.user?.email)
        assertEquals("Sara Ali", sessionManager.state.value.user?.name)
    }

    @Test
    fun `a new number is proved with a code to the current one and a code to the new one`() = runTest {
        var next = 1
        auth.verifyAnswer = { "t-verified-${next++}" }
        profiles.newToken = "t-3"
        val viewModel = viewModel(CredentialKind.MOBILE)

        assertFalse(viewModel.state.value.canVerify)
        viewModel.code.type("1234")
        viewModel.verify()

        assertEquals(ScriptedAuthRepository.VerifyCall("1234", "t-1", OtpPurpose.VERIFY_OLD_CREDENTIAL, 1), auth.verifyCalls.single())
        assertEquals(CredentialStep.ENTER_NEW, viewModel.state.value.step)
        assertEquals("", viewModel.code.text.toString())

        viewModel.newValue.type("512345")
        assertFalse(viewModel.state.value.canContinue)
        viewModel.newValue.type("51234567")
        viewModel.submitNewValue()

        assertEquals(listOf(Triple(CredentialKind.MOBILE, "t-verified-1", "+965 51234567")), profiles.newCodes)
        assertEquals(CredentialStep.VERIFY_NEW, viewModel.state.value.step)
        assertEquals(ChangeCredentialViewModel.RESEND_WAIT_SECONDS, viewModel.state.value.secondsUntilResend)

        viewModel.code.type("9876")
        viewModel.verify()

        assertEquals(ScriptedAuthRepository.VerifyCall("9876", "t-3", OtpPurpose.VERIFY_NEW_CREDENTIAL, 1), auth.verifyCalls.last())
        assertEquals(VerifiedCredential(CredentialKind.MOBILE, "t-verified-2", "+965 51234567"), viewModel.state.value.verified)
    }

    @Test
    fun `the code can be sent again after a minute and replaces the token`() = runTest {
        auth.resendAnswer = { "t-2" }
        auth.verifyAnswer = { "t-verified" }
        val viewModel = viewModel(CredentialKind.EMAIL)

        viewModel.resend()
        assertTrue(auth.resendCalls.isEmpty())
        advanceTimeBy(60_001)
        runCurrent()
        assertTrue(viewModel.state.value.canResend)
        viewModel.resend()
        assertEquals(listOf("t-1" to 2), auth.resendCalls)

        viewModel.code.type("1234")
        viewModel.verify()
        assertEquals("t-2", auth.verifyCalls.single().token)
    }

    @Test
    fun `a wrong code stays on the step and says why`() = runTest {
        auth.verifyAnswer = { throw httpFailure(400, "Invalid OTP") }
        val viewModel = viewModel(CredentialKind.EMAIL)
        val shown = record(messenger)

        viewModel.code.type("0000")
        viewModel.verify()

        assertEquals(CredentialStep.VERIFY_CURRENT, viewModel.state.value.step)
        assertFalse(viewModel.state.value.isWorking)
        assertEquals(MessageKind.ERROR, shown.single().kind)
    }

    @Test
    fun `an email address needs an at sign`() = runTest {
        auth.verifyAnswer = { "t-verified" }
        val viewModel = viewModel(CredentialKind.EMAIL)
        viewModel.code.type("1234")
        viewModel.verify()

        viewModel.newValue.type("new.example.com")
        assertFalse(viewModel.state.value.canContinue)
        viewModel.newValue.type(" new@example.com ")
        viewModel.submitNewValue()

        assertEquals(Triple(CredentialKind.EMAIL, "t-verified", "new@example.com"), profiles.newCodes.single())
    }

    @Test
    fun `Verify before the code is complete says what it needs, and each step starts quiet`() = runTest {
        auth.verifyAnswer = { "t-verified" }
        val viewModel = viewModel(CredentialKind.MOBILE)
        assertNull(viewModel.state.value.codeError)

        viewModel.showAllErrors()
        assertEquals(R.string.error_otp_code_required, viewModel.state.value.codeError)
        viewModel.code.type("12")
        assertEquals(R.string.error_otp_code_invalid, viewModel.state.value.codeError)
        assertTrue(auth.verifyCalls.isEmpty())

        viewModel.code.type("1234")
        viewModel.verify()

        assertEquals(CredentialStep.ENTER_NEW, viewModel.state.value.step)
        assertNull(viewModel.state.value.codeError)
        assertNull(viewModel.state.value.newValueError)
    }

    @Test
    fun `Continue before the new value can be sent says what it needs`() = runTest {
        auth.verifyAnswer = { "t-verified" }
        val mobile = viewModel(CredentialKind.MOBILE)
        mobile.code.type("1234")
        mobile.verify()

        mobile.showAllErrors()
        assertEquals(R.string.please_enter_mobile_number, mobile.state.value.newValueError)
        mobile.newValue.type("512")
        assertEquals(R.string.error_mobile_invalid_format, mobile.state.value.newValueError)
        mobile.newValue.type("51234567")
        assertNull(mobile.state.value.newValueError)

        val email = viewModel(CredentialKind.EMAIL)
        email.code.type("1234")
        email.verify()
        email.showAllErrors()
        assertEquals(R.string.error_email_address_required, email.state.value.newValueError)
        email.newValue.type("new.example.com")
        assertEquals(R.string.error_email_address_invalid_format, email.state.value.newValueError)
        assertTrue(profiles.newCodes.isEmpty())
    }
}
