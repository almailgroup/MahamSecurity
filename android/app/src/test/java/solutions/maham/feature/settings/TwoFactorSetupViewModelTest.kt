package solutions.maham.feature.settings

import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.TwoFactorSetup
import solutions.maham.core.network.ApiException
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.user
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.testing.ScriptedAccountRepository
import solutions.maham.testing.signedInSession
import solutions.maham.testing.testUser

class TwoFactorSetupViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val accounts = ScriptedAccountRepository().apply {
        setupAnswer = { TwoFactorSetup(qrCodeDataUrl = "data:image/png;base64,AAAA", secret = "DUMMYBASE32KEY") }
    }
    private val messenger = AppMessenger()
    private lateinit var sessionManager: SessionManager

    private suspend fun viewModel(twoFactor: Boolean = false): TwoFactorSetupViewModel {
        sessionManager = signedInSession(testUser(AccountType.GUARD, twoFactor = twoFactor), accounts = accounts)
        accounts.calls.clear()
        return TwoFactorSetupViewModel(accounts, sessionManager, messenger)
    }

    private fun TwoFactorSetupViewModel.goTo(step: TwoFactorStep) {
        while (state.value.step < step) next()
    }

    @Test
    fun `it starts on the first step and asks the server for nothing`() = runTest {
        val viewModel = viewModel()

        assertEquals(TwoFactorSetupUiState(), viewModel.state.value)
        assertEquals(emptyList<String>(), accounts.calls)
    }

    @Test
    fun `arriving at the QR code asks for a new secret and shows it`() = runTest {
        val viewModel = viewModel()

        viewModel.next()

        val state = viewModel.state.value
        assertEquals(TwoFactorStep.SCAN_QR_CODE, state.step)
        assertEquals(listOf("beginTwoFactorSetup"), accounts.calls)
        assertEquals("data:image/png;base64,AAAA", state.qrCode)
        assertEquals("DUMMYBASE32KEY", state.secret)
        assertFalse(state.isLoadingSecret)
        assertFalse("the secret stays out of logs", "DUMMYBASE32KEY" in state.toString())
    }

    @Test
    fun `the code area waits while the secret is on its way`() = runTest {
        val viewModel = viewModel()
        val gate = CompletableDeferred<TwoFactorSetup>()
        accounts.setupAnswer = { gate.await() }

        viewModel.next()
        assertTrue(viewModel.state.value.isLoadingSecret)
        assertEquals("", viewModel.state.value.secret)

        gate.complete(TwoFactorSetup(qrCodeDataUrl = null, secret = "LATERKEY"))
        assertFalse(viewModel.state.value.isLoadingSecret)
        assertEquals("LATERKEY", viewModel.state.value.secret)
        assertNull(viewModel.state.value.qrCode)
    }

    @Test
    fun `the steps go forward to the code and back again without another secret`() = runTest {
        val viewModel = viewModel()

        viewModel.next()
        viewModel.next()
        assertEquals(TwoFactorStep.BACKUP_KEY, viewModel.state.value.step)
        viewModel.next()
        assertEquals(TwoFactorStep.VERIFY, viewModel.state.value.step)
        viewModel.next()
        assertEquals("there is no step after the last", TwoFactorStep.VERIFY, viewModel.state.value.step)

        viewModel.previous()
        viewModel.previous()
        assertEquals(TwoFactorStep.SCAN_QR_CODE, viewModel.state.value.step)
        assertEquals("going back shows the secret that is already there", 1, accounts.calls.size)

        viewModel.previous()
        viewModel.previous()
        assertEquals(TwoFactorStep.DOWNLOAD_APP, viewModel.state.value.step)
    }

    @Test
    fun `coming to the QR code from the first step again replaces the secret`() = runTest {
        val viewModel = viewModel()
        viewModel.next()
        viewModel.previous()
        accounts.setupAnswer = { TwoFactorSetup(qrCodeDataUrl = "data:image/png;base64,BBBB", secret = "SECONDKEY") }

        viewModel.next()

        assertEquals(listOf("beginTwoFactorSetup", "beginTwoFactorSetup"), accounts.calls)
        assertEquals("SECONDKEY", viewModel.state.value.secret)
    }

    @Test
    fun `the step bar leads back only`() = runTest {
        val viewModel = viewModel()
        viewModel.goTo(TwoFactorStep.BACKUP_KEY)

        viewModel.jumpTo(TwoFactorStep.VERIFY)
        assertEquals(TwoFactorStep.BACKUP_KEY, viewModel.state.value.step)

        viewModel.jumpTo(TwoFactorStep.DOWNLOAD_APP)
        assertEquals(TwoFactorStep.DOWNLOAD_APP, viewModel.state.value.step)
        assertEquals("a jump asks for no secret", 1, accounts.calls.size)
    }

    @Test
    fun `a secret that could not be fetched is reported and the steps stay usable`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)
        accounts.setupAnswer = { throw ApiException.NoConnection() }

        viewModel.next()

        assertEquals(TwoFactorStep.SCAN_QR_CODE, viewModel.state.value.step)
        assertFalse(viewModel.state.value.isLoadingSecret)
        assertEquals("", viewModel.state.value.secret)
        assertEquals(listOf(AppMessage(uiText(R.string.internet_error_description), MessageKind.ERROR)), shown)
    }

    @Test
    fun `submitting without a complete code shows what is missing and sends nothing`() = runTest {
        val viewModel = viewModel()
        viewModel.goTo(TwoFactorStep.VERIFY)
        accounts.calls.clear()
        assertNull("quiet until the user acts", viewModel.state.value.codeError)

        viewModel.submit()
        assertEquals(R.string.please_enter_verification_code, viewModel.state.value.codeError)

        viewModel.codeField.type("123")
        assertEquals(R.string.please_enter_valid_verification_code, viewModel.state.value.codeError)
        viewModel.submit()

        assertEquals(emptyList<String>(), accounts.calls)
        assertFalse(viewModel.state.value.isDone)
    }

    @Test
    fun `a right code turns two-factor on and publishes it`() = runTest {
        val viewModel = viewModel()
        accounts.enableAnswer = {}
        viewModel.goTo(TwoFactorStep.VERIFY)
        accounts.calls.clear()
        viewModel.codeField.type("123456 ")

        viewModel.submit()

        assertEquals("the code is sent trimmed", listOf("enableTwoFactor(123456)"), accounts.calls)
        assertTrue(viewModel.state.value.isDone)
        assertEquals(true, sessionManager.state.value.user?.isTwoFactorEnabled)
        assertEquals(true, sessionManager.state.value.user?.hasTwoFactorSecret)

        viewModel.submit()
        assertEquals("a second tap must not flip it back", 1, accounts.calls.size)
    }

    @Test
    fun `a wrong code shows the server's words and can be corrected`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)
        accounts.enableAnswer = { throw httpFailure(400, "Invalid verification code.") }
        viewModel.goTo(TwoFactorStep.VERIFY)
        viewModel.codeField.type("000000")

        viewModel.submit()

        assertFalse(viewModel.state.value.isDone)
        assertFalse(viewModel.state.value.isSubmitting)
        assertEquals(false, sessionManager.state.value.user?.isTwoFactorEnabled)
        assertEquals(listOf(AppMessage(uiText("Invalid verification code."), MessageKind.ERROR)), shown)
    }

    @Test
    fun `while the code is checked a second tap sends nothing`() = runTest {
        val viewModel = viewModel()
        val gate = CompletableDeferred<Unit>()
        accounts.enableAnswer = { gate.await() }
        viewModel.goTo(TwoFactorStep.VERIFY)
        accounts.calls.clear()
        viewModel.codeField.type("123456")

        viewModel.submit()
        viewModel.submit()

        assertTrue(viewModel.state.value.isSubmitting)
        assertEquals(1, accounts.calls.size)

        gate.complete(Unit)
        assertTrue(viewModel.state.value.isDone)
    }

    @Test
    fun `the toggling call is never sent while two-factor is already on`() = runTest {
        val viewModel = viewModel(twoFactor = true)
        viewModel.goTo(TwoFactorStep.VERIFY)
        accounts.calls.clear()
        viewModel.codeField.type("123456")

        viewModel.submit()

        assertEquals(emptyList<String>(), accounts.calls)
        assertTrue(viewModel.state.value.isDone)
    }

    @Test
    fun `copying the key is confirmed`() = runTest {
        val viewModel = viewModel()
        val shown = record(messenger)

        viewModel.onSecretCopied()

        assertEquals(listOf(AppMessage(uiText(R.string.copied_to_clipboard), MessageKind.SUCCESS)), shown)
    }
}
