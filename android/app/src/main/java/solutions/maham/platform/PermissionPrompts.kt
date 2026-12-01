package solutions.maham.platform

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import androidx.compose.runtime.Stable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.core.content.ContextCompat
import dagger.hilt.android.qualifiers.ApplicationContext
import javax.inject.Inject
import javax.inject.Singleton
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.update

/**
 * Lets one system permission question be on screen at a time. Android answers a request made
 * while another question is showing with "denied" and shows nothing, so a screen that asks as
 * soon as it opens first waits for [awaitNoneOpen]. The activity asks for notifications at
 * start, just before Home asks for the location.
 */
@Stable
@Singleton
class PermissionPrompts @Inject constructor() {

    private val open = MutableStateFlow(0)

    fun opened() = open.update { it + 1 }

    fun closed() = open.update { (it - 1).coerceAtLeast(0) }

    /** A new activity has no question on screen; one asked by an activity that is gone never answers. */
    fun reset() {
        open.value = 0
    }

    suspend fun awaitNoneOpen() {
        open.first { it == 0 }
    }
}

/** Provided by the activity. The default never has a question open, for tests and previews. */
val LocalPermissionPrompts = staticCompositionLocalOf { PermissionPrompts() }

/**
 * The notification permission, which Android 13 and later ask for. The Flutter app asks at
 * every start of the app, whoever is signed in; Android stops showing the question after the
 * user has refused it twice.
 */
@Singleton
class NotificationPermission @Inject constructor(@ApplicationContext private val context: Context) {

    private var askedThisRun = false

    /** True once per start of the app, while the permission is missing and can be asked for. */
    fun shouldAskAtStart(): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU || askedThisRun) return false
        askedThisRun = true
        return ContextCompat.checkSelfPermission(context, PERMISSION) != PackageManager.PERMISSION_GRANTED
    }

    companion object {
        // Asked for only on Android 13 and later, after shouldAskAtStart has checked.
        @SuppressLint("InlinedApi")
        const val PERMISSION = Manifest.permission.POST_NOTIFICATIONS
    }
}
