package solutions.maham.core.settings

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import solutions.maham.core.storage.PreferenceKeys
import solutions.maham.core.storage.PreferenceStore

/** @property storageValue the text stored under `theme_mode`, the same as in the Flutter app. */
enum class ThemeMode(val storageValue: String) {
    LIGHT("light"),
    DARK("dark"),
    SYSTEM("system");

    /** Whether screens are dark in this mode, given what the device currently asks for. */
    fun isDark(systemIsDark: Boolean): Boolean = when (this) {
        LIGHT -> false
        DARK -> true
        SYSTEM -> systemIsDark
    }

    companion object {
        /** Light is what the Flutter app shows when nothing is stored. */
        val DEFAULT = LIGHT

        fun fromStorage(value: String?): ThemeMode = entries.firstOrNull { it.storageValue == value } ?: DEFAULT
    }
}

/**
 * The accent colour the user picks under "Change Theme".
 *
 * @property storageValue the text stored under `primary_color_key`, the same as in the Flutter
 *   app. The first one is a neutral grey; its name is historical.
 */
enum class ThemeAccent(val storageValue: String) {
    NEUTRAL("themeBlue"),
    GREEN("themeGreen"),
    RED("themeRed"),
    YELLOW("themeYellow");

    companion object {
        val DEFAULT = NEUTRAL

        fun fromStorage(value: String?): ThemeAccent = entries.firstOrNull { it.storageValue == value } ?: DEFAULT
    }
}

/** The platform side of the theme: windows, system bars and the launch screen. */
fun interface ThemeApplier {
    /** Call it on the main thread. */
    fun apply(mode: ThemeMode)
}

/** The theme mode and the accent: one value each per device, written at once when changed. */
class ThemeManager(
    private val store: PreferenceStore,
    private val applier: ThemeApplier,
) {
    private val current = MutableStateFlow(ThemeMode.DEFAULT)

    val mode: StateFlow<ThemeMode> = current.asStateFlow()

    private val currentAccent = MutableStateFlow(ThemeAccent.DEFAULT)

    val accent: StateFlow<ThemeAccent> = currentAccent.asStateFlow()

    /** Reads and applies the stored theme. Run it once at process start, before the first screen. */
    suspend fun load() {
        val stored = ThemeMode.fromStorage(store.string(PreferenceKeys.THEME_MODE))
        current.value = stored
        currentAccent.value = ThemeAccent.fromStorage(store.string(PreferenceKeys.THEME_ACCENT))
        applier.apply(stored)
    }

    suspend fun select(mode: ThemeMode) {
        store.putString(PreferenceKeys.THEME_MODE, mode.storageValue)
        current.value = mode
        applier.apply(mode)
    }

    /** The accent is drawn by the app's own theme only, so there is nothing to tell the platform. */
    suspend fun selectAccent(accent: ThemeAccent) {
        store.putString(PreferenceKeys.THEME_ACCENT, accent.storageValue)
        currentAccent.value = accent
    }
}
