package solutions.maham.platform

import android.app.UiModeManager
import android.content.Context
import android.os.Build
import androidx.appcompat.app.AppCompatDelegate
import solutions.maham.core.settings.ThemeApplier
import solutions.maham.core.settings.ThemeMode

/**
 * Makes the platform follow the app's theme mode, so that windows, system bars and everything
 * that reads "is the system dark" agree with the screens.
 */
class AppCompatThemeApplier(private val context: Context) : ThemeApplier {

    override fun apply(mode: ThemeMode) {
        // From Android 12 the system remembers the app's own night mode and uses it for the
        // launch screen, which is drawn before any app code runs.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            context.getSystemService(UiModeManager::class.java)?.setApplicationNightMode(
                when (mode) {
                    ThemeMode.LIGHT -> UiModeManager.MODE_NIGHT_NO
                    ThemeMode.DARK -> UiModeManager.MODE_NIGHT_YES
                    ThemeMode.SYSTEM -> UiModeManager.MODE_NIGHT_AUTO
                },
            )
        }
        AppCompatDelegate.setDefaultNightMode(
            when (mode) {
                ThemeMode.LIGHT -> AppCompatDelegate.MODE_NIGHT_NO
                ThemeMode.DARK -> AppCompatDelegate.MODE_NIGHT_YES
                ThemeMode.SYSTEM -> AppCompatDelegate.MODE_NIGHT_FOLLOW_SYSTEM
            },
        )
    }
}
