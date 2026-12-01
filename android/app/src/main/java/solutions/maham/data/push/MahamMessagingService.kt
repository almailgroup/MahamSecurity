package solutions.maham.data.push

import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import dagger.hilt.android.AndroidEntryPoint
import javax.inject.Inject
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.launch
import solutions.maham.core.push.IncomingPush
import solutions.maham.core.push.PushMessage
import solutions.maham.core.push.PushTokenRegistration
import solutions.maham.di.ApplicationScope

/**
 * Where the push service delivers to the app. While the app is in the background the service
 * shows a notification message itself, on the channel the server names (the emergency channel
 * for SOS alerts, else the default channel set in the manifest), and this class only hears
 * about new tokens. While the app is open, messages arrive here and are shown the same way.
 */
@AndroidEntryPoint
class MahamMessagingService : FirebaseMessagingService() {

    @Inject
    lateinit var incoming: IncomingPush

    @Inject
    lateinit var notifications: SystemNotifications

    @Inject
    lateinit var registration: PushTokenRegistration

    @Inject
    @ApplicationScope
    lateinit var scope: CoroutineScope

    // Deprecated with the token calls in favour of the installation id. The server sends to
    // registration tokens, so this stays until the server changes (see FirebasePushTokenClient).
    @Suppress("OVERRIDE_DEPRECATION")
    override fun onNewToken(token: String) {
        scope.launch { registration.onTokenChanged(token) }
    }

    override fun onMessageReceived(message: RemoteMessage) {
        val push = PushMessage(
            title = message.notification?.title,
            body = message.notification?.body,
            data = message.data,
            messageId = message.messageId,
        )
        incoming.alertFor(push)?.let(notifications::show)
        scope.launch { incoming.applyChanges(push.payload) }
    }
}
