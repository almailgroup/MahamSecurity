package solutions.maham.core.settings

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import solutions.maham.core.storage.PreferenceKeys
import solutions.maham.core.storage.PreferenceStore

/**
 * Whether the intro pages are still to be shown. They are shown once per installation; a
 * sign-out does not bring them back.
 */
class IntroFlag(private val store: PreferenceStore) {

    // True until the stored value says otherwise, which is also the value of a fresh install.
    private val current = MutableStateFlow(true)

    val pending: StateFlow<Boolean> = current.asStateFlow()

    /** Run it once at process start. */
    suspend fun load() {
        current.value = store.boolean(PreferenceKeys.SHOW_INTRO) ?: true
    }

    /** "Skip" and "Get Started" both end the intro for good. */
    suspend fun complete() {
        store.putBoolean(PreferenceKeys.SHOW_INTRO, false)
        current.value = false
    }
}
