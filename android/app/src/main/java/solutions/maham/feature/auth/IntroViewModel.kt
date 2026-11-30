package solutions.maham.feature.auth

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import solutions.maham.core.settings.AppLanguage
import solutions.maham.core.settings.IntroFlag
import solutions.maham.core.settings.LanguageManager

/**
 * The first-launch pages. They are shown once per installation: "Skip" and "Get Started" both
 * end them for good, and the app then moves to sign-in because the intro flag changed.
 */
@HiltViewModel
class IntroViewModel @Inject constructor(
    private val introFlag: IntroFlag,
    private val languageManager: LanguageManager,
) : ViewModel() {

    val language: StateFlow<AppLanguage> = languageManager.language

    /** Applied at once and kept on the device; nobody is signed in, so no server call. */
    fun selectLanguage(language: AppLanguage) {
        viewModelScope.launch { languageManager.select(language) }
    }

    fun finish() {
        viewModelScope.launch { introFlag.complete() }
    }

    companion object {
        const val PAGE_COUNT = 3
    }
}
