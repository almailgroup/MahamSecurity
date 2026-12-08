package solutions.maham.platform

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.provider.Settings
import dagger.Binds
import dagger.Module
import dagger.hilt.InstallIn
import dagger.hilt.android.qualifiers.ApplicationContext
import dagger.hilt.components.SingletonComponent
import javax.inject.Inject

/**
 * The settings pages of the phone that a message's button leads to, such as "Open Settings" when
 * location is switched off. For a ViewModel, which has no screen to start them from.
 */
interface SystemSettings {

    /** The page of this app, where a refused permission is granted. Returns false when there is none. */
    fun openAppSettings(): Boolean

    /** The page where location is switched on. Returns false when nothing could be opened. */
    fun openLocationSettings(): Boolean
}

class AndroidSystemSettings @Inject constructor(@ApplicationContext private val context: Context) : SystemSettings {

    override fun openAppSettings(): Boolean = context.openAppSettings()

    override fun openLocationSettings(): Boolean = context.openLocationSettings()
}

/**
 * Opens the phone's location settings; where a phone has no such page, the page of this app.
 * Returns false when neither could be opened.
 */
fun Context.openLocationSettings(): Boolean = try {
    startActivity(Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    true
} catch (_: ActivityNotFoundException) {
    openAppSettings()
}

@Module
@InstallIn(SingletonComponent::class)
abstract class SystemSettingsModule {

    @Binds
    abstract fun systemSettings(settings: AndroidSystemSettings): SystemSettings
}
