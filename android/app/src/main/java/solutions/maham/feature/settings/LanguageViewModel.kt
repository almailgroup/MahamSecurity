package solutions.maham.feature.settings

import androidx.lifecycle.ViewModel
import dagger.hilt.android.lifecycle.HiltViewModel
import java.net.HttpURLConnection
import javax.inject.Inject
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import solutions.maham.core.network.ApiException
import solutions.maham.core.repository.AccountRepository
import solutions.maham.core.session.SessionManager
import solutions.maham.core.settings.AppLanguage
import solutions.maham.core.settings.LanguageManager
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.di.ApplicationScope

/**
 * "Change Language": choosing a language applies it to the whole app at once, keeps it for
 * this device, and then stores it on the user's profile, where the server reads it for the
 * language of pushes and emails.
 */
@HiltViewModel
class LanguageViewModel @Inject constructor(
    private val languageManager: LanguageManager,
    private val accounts: AccountRepository,
    private val sessionManager: SessionManager,
    private val messenger: AppMessenger,
    // The save must reach the server also when the user leaves the screen right after the
    // tap, and applying a language restarts the activity under this screen.
    @ApplicationScope private val scope: CoroutineScope,
) : ViewModel() {

    /** The language of the app. */
    val state: StateFlow<AppLanguage> = languageManager.language

    // One save at a time and in the order of the taps, so that the last choice is what the
    // profile ends up with.
    private val saving = Mutex()

    fun select(language: AppLanguage) {
        if (language == languageManager.language.value) return
        scope.launch {
            languageManager.select(language)
            saving.withLock { saveToProfile(language) }
        }
    }

    private suspend fun saveToProfile(language: AppLanguage) {
        try {
            accounts.updateLanguage(language.code)
            sessionManager.updateUser { it.copy(language = language.code) }
        } catch (cancellation: CancellationException) {
            throw cancellation
        } catch (failure: Exception) {
            // A company role without the right to edit its profile is refused. The app has
            // changed language all the same, and there is nothing the user could do about it.
            if (failure is ApiException.Http && failure.status == HttpURLConnection.HTTP_NOT_ACCEPTABLE) return
            messenger.showError(failure)
        }
    }
}
