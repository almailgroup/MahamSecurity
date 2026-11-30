package solutions.maham.feature.auth

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.setTextAndPlaceCursorAtEnd
import androidx.compose.runtime.snapshots.Snapshot
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.toList
import kotlinx.coroutines.launch
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.serialization.json.JsonObject
import solutions.maham.core.model.OtpPurpose
import solutions.maham.core.model.PasswordResetChallenge
import solutions.maham.core.model.SignInResult
import solutions.maham.core.network.ApiException
import solutions.maham.core.repository.AuthRepository
import solutions.maham.core.repository.SignInIdentifier
import solutions.maham.core.session.InMemoryTokenStore
import solutions.maham.core.session.SessionEvents
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionStorage
import solutions.maham.core.storage.InMemoryPreferenceStore
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.navigation.OfflineAccountRepository

/**
 * Types into a field the way the keyboard does. Outside a running UI nothing sends snapshot
 * changes on, so the test does it; the ViewModel then sees the new text at once.
 */
fun TextFieldState.type(text: String) {
    setTextAndPlaceCursorAtEnd(text)
    Snapshot.sendApplyNotifications()
}

/** Everything the messenger is asked to show from now on, in order. */
@OptIn(ExperimentalCoroutinesApi::class)
fun TestScope.record(messenger: AppMessenger): List<AppMessage> {
    val shown = mutableListOf<AppMessage>()
    backgroundScope.launch(UnconfinedTestDispatcher(testScheduler)) { messenger.messages.toList(shown) }
    return shown
}

/** The server refusing a request with its own text, as `error` in the body. */
fun httpFailure(status: Int, message: String? = null): ApiException.Http =
    ApiException.Http(status = status, serverMessage = message, body = JsonObject(emptyMap()))

/** An auth repository that answers what the test tells it to and remembers what it was asked. */
class ScriptedAuthRepository : AuthRepository {

    data class SignInCall(val identifier: SignInIdentifier, val password: String, val code: String? = null)

    data class VerifyCall(val code: String, val token: String, val purpose: OtpPurpose, val type: Int)

    data class ResetCall(val token: String, val type: Int, val password: String, val confirmPassword: String)

    var signInAnswer: suspend () -> SignInResult = { error("signIn was not expected") }
    var twoFactorAnswer: suspend () -> SignInResult = { error("signInWithTwoFactor was not expected") }
    var resetRequestAnswer: suspend () -> PasswordResetChallenge = { error("requestPasswordReset was not expected") }
    var verifyAnswer: suspend () -> String = { error("verifyOtp was not expected") }
    var resendAnswer: suspend () -> String = { error("resendOtp was not expected") }
    var resetAnswer: suspend () -> Unit = { error("resetPassword was not expected") }

    val signInCalls = mutableListOf<SignInCall>()
    val resetRequests = mutableListOf<SignInIdentifier>()
    val verifyCalls = mutableListOf<VerifyCall>()
    val resendCalls = mutableListOf<Pair<String, Int>>()
    val resetCalls = mutableListOf<ResetCall>()

    override suspend fun signIn(identifier: SignInIdentifier, password: String): SignInResult {
        signInCalls += SignInCall(identifier, password)
        return signInAnswer()
    }

    override suspend fun signInWithTwoFactor(identifier: SignInIdentifier, password: String, code: String): SignInResult {
        signInCalls += SignInCall(identifier, password, code)
        return twoFactorAnswer()
    }

    override suspend fun requestPasswordReset(identifier: SignInIdentifier): PasswordResetChallenge {
        resetRequests += identifier
        return resetRequestAnswer()
    }

    override suspend fun verifyOtp(code: String, token: String, purpose: OtpPurpose, type: Int): String {
        verifyCalls += VerifyCall(code, token, purpose, type)
        return verifyAnswer()
    }

    override suspend fun resendOtp(token: String, type: Int): String {
        resendCalls += token to type
        return resendAnswer()
    }

    override suspend fun resetPassword(token: String, type: Int, password: String, confirmPassword: String) {
        resetCalls += ResetCall(token, type, password, confirmPassword)
        resetAnswer()
    }

    override suspend fun signOut() = Unit

    override suspend fun forceSignOut() = Unit
}

/** A signed-out session on [auth]. The profile service is offline, which a sign-in survives. */
suspend fun signedOutSession(auth: AuthRepository): SessionManager =
    SessionManager(auth, OfflineAccountRepository(), InMemoryTokenStore(), SessionStorage(InMemoryPreferenceStore()), SessionEvents())
        .also { it.restore() }
