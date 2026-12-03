package solutions.maham

import javax.inject.Inject
import javax.inject.Singleton
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withContext
import solutions.maham.core.chat.ChatHub
import solutions.maham.core.navigation.MainNavigator
import solutions.maham.core.push.PushTokenRegistration
import solutions.maham.core.realtime.RealtimeSession
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.TokenStore
import solutions.maham.core.settings.IntroFlag
import solutions.maham.core.settings.LanguageManager
import solutions.maham.core.settings.ThemeManager
import solutions.maham.data.push.SystemNotifications
import solutions.maham.di.ApplicationScope
import solutions.maham.di.IoDispatcher

/**
 * What happens between process start and the first screen: read the device settings, start
 * listening for the end of the session and for the socket, then restore the session. There is no fixed wait; the
 * first screen is decided as soon as the stored state has been read.
 */
@Singleton
class AppStartup @Inject constructor(
    private val languageManager: LanguageManager,
    private val themeManager: ThemeManager,
    private val introFlag: IntroFlag,
    private val sessionManager: SessionManager,
    private val mainNavigator: MainNavigator,
    private val tokenStore: TokenStore,
    private val realtime: RealtimeSession,
    private val chat: ChatHub,
    private val notifications: SystemNotifications,
    private val pushTokens: PushTokenRegistration,
    @ApplicationScope private val scope: CoroutineScope,
    @IoDispatcher private val io: CoroutineDispatcher,
) {
    /** Call once, from `Application.onCreate`, on the main thread. */
    fun start() {
        // The one blocking read of the start-up: a small preferences file. It has to finish
        // before the first activity exists, so that the first frame already has the right
        // theme and the first request the right language.
        runBlocking {
            themeManager.load()
            languageManager.load()
            introFlag.load()
        }

        // Before the push service can show a notification that arrived while the app was closed.
        notifications.createChannels()

        // Undispatched, so that both are listening before anything can change the session.
        scope.launch(start = CoroutineStart.UNDISPATCHED) { sessionManager.collectSessionEnd() }
        scope.launch(start = CoroutineStart.UNDISPATCHED) { mainNavigator.follow(sessionManager.state) }
        // The socket follows the session: open while somebody is signed in, closed otherwise.
        scope.launch(start = CoroutineStart.UNDISPATCHED) { realtime.run() }
        // The chat's events and its unread count, which the profile menu shows outside the chat.
        scope.launch(start = CoroutineStart.UNDISPATCHED) { chat.run() }
        // Sends a push token the server has not confirmed once the session and the socket are back.
        scope.launch(start = CoroutineStart.UNDISPATCHED) { pushTokens.run() }

        scope.launch {
            // The first read opens the Keystore and the session file; keep that off the main
            // thread. Afterwards the token store answers from memory.
            withContext(io) { tokenStore.read() }
            sessionManager.restore()
        }
    }
}
