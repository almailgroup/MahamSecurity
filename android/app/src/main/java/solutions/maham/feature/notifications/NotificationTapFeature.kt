package solutions.maham.feature.notifications

import androidx.compose.runtime.LaunchedEffect
import javax.inject.Inject
import solutions.maham.core.navigation.MainDestination
import solutions.maham.core.notification.NotificationDestination
import solutions.maham.core.push.NotificationTaps
import solutions.maham.navigation.AppFeature
import solutions.maham.navigation.AppNavigator
import solutions.maham.navigation.FeatureRegistry

/**
 * Opens the screen of a notification tapped in the system tray, once somebody is signed in.
 * Where it leads is decided by `NotificationDestination.ofPush`.
 */
class NotificationTapFeature @Inject constructor(private val taps: NotificationTaps) : AppFeature {

    override fun register(app: FeatureRegistry) {
        app.whileSignedIn { navigator ->
            LaunchedEffect(navigator) { taps.deliver { destination -> navigator.openFromNotification(destination) } }
        }
    }
}

/**
 * Shows [destination] the way the Flutter app does, which replaces whatever was open with Home,
 * the notification list and the destination on top of it: back leads to the list, then Home.
 * The announcements and the chat are opened from Home directly, as there.
 */
internal fun AppNavigator.openFromNotification(destination: NotificationDestination) {
    if (destination == NotificationDestination.None) return
    selectTab(MainDestination.HOME)
    val route = destination.toRoute() ?: return
    val fromHome = destination == NotificationDestination.ManageAnnouncements ||
        destination == NotificationDestination.MyAnnouncements ||
        destination is NotificationDestination.Chat
    if (!fromHome) open(NotificationsRoute)
    open(route)
}
