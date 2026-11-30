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

/** The platform side of the theme: windows, system bars and the launch screen. */
fun interface ThemeApplier {
    /** Call it on the main thread. */
    fun apply(mode: ThemeMode)
}

/** The theme mode: one value per device, written at once when it changes. */
class ThemeManager(
    private val store: PreferenceStore,
    private val applier: ThemeApplier,
) {
    private val current = MutableStateFlow(ThemeMode.DEFAULT)

    val mode: StateFlow<ThemeMode> = current.asStateFlow()

    /** Reads and applies the stored mode. Run it once at process start, before the first screen. */
    suspend fun load() {
        val stored = ThemeMode.fromStorage(store.string(PreferenceKeys.THEME_MODE))
        current.value = stored
        applier.apply(stored)
    }

    suspend fun select(mode: ThemeMode) {
        store.putString(PreferenceKeys.THEME_MODE, mode.storageValue)
        current.value = mode
        applier.apply(mode)
    }
}
