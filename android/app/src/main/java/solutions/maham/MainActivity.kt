package solutions.maham

import android.content.Intent
import android.os.Bundle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.compose.runtime.CompositionLocalProvider
import androidx.lifecycle.lifecycleScope
import dagger.hilt.android.AndroidEntryPoint
import javax.inject.Inject
import kotlinx.coroutines.launch
import solutions.maham.core.export.ExportFileStore
import solutions.maham.core.push.NotificationTaps
import solutions.maham.core.settings.LanguageManager
import solutions.maham.data.push.DownloadTap
import solutions.maham.data.push.tappedNotification
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.navigation.FeatureRegistry
import solutions.maham.navigation.MahamApp
import solutions.maham.platform.LocalPermissionPrompts
import solutions.maham.platform.NotificationPermission
import solutions.maham.platform.PermissionPrompts

/**
 * The only activity. It is recreated when the language or the theme changes, which is how
 * AppCompat applies both at once; everything a screen keeps in a ViewModel or in
 * `rememberSaveable`, and the navigation back stack, survive that.
 *
 * It is `singleTop`, so that a tap on a notification while the app runs arrives in
 * [onNewIntent] instead of starting it over.
 */
@AndroidEntryPoint
class MainActivity : AppCompatActivity() {

    @Inject
    lateinit var languageManager: LanguageManager

    @Inject
    lateinit var features: FeatureRegistry

    @Inject
    lateinit var permissionPrompts: PermissionPrompts

    @Inject
    lateinit var notificationPermission: NotificationPermission

    @Inject
    lateinit var notificationTaps: NotificationTaps

    @Inject
    lateinit var exports: ExportFileStore

    @Inject
    lateinit var messenger: AppMessenger

    // The answer changes nothing here: without the permission the notifications stay away.
    private val askForNotifications = registerForActivityResult(ActivityResultContracts.RequestPermission()) {
        permissionPrompts.closed()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        // The bar icons follow the night mode AppCompat has applied to this activity, which is
        // the app's own theme setting and not necessarily the device's.
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        // AppCompat knows the app's language only once an activity exists. This is also where a
        // change made in the system's per-app language settings arrives, because that
        // recreates the activity.
        lifecycleScope.launch { languageManager.syncWithPlatform() }

        if (savedInstanceState == null) permissionPrompts.reset()
        // Before the first frame, so that a screen that asks for something on opening waits.
        if (notificationPermission.shouldAskAtStart()) {
            permissionPrompts.opened()
            askForNotifications.launch(NotificationPermission.PERMISSION)
        }

        setContent {
            CompositionLocalProvider(LocalPermissionPrompts provides permissionPrompts) { MahamApp(features) }
        }

        // A recreated activity has handled its intent already; one reopened from the recent
        // apps still carries the tap that first started it.
        val fresh = savedInstanceState == null && (intent.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) == 0
        if (fresh) openTappedNotification(intent)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        openTappedNotification(intent)
    }

    private fun openTappedNotification(intent: Intent) {
        val tap = intent.tappedNotification() ?: return
        val download = DownloadTap.fileOf(tap)
        when {
            download != null -> if (!exports.open(download)) {
                messenger.show(uiText(R.string.export_open_unavailable), MessageKind.ERROR)
            }
            else -> notificationTaps.post(tap)
        }
    }
}
