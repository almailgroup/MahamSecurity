package solutions.maham.feature.signedout

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import solutions.maham.core.settings.AppLanguage
import solutions.maham.core.settings.LanguageManager
import solutions.maham.core.settings.ThemeManager
import solutions.maham.core.settings.ThemeMode

data class SignedOutPlaceholderState(val language: AppLanguage, val themeMode: ThemeMode)

/** Language and theme for the placeholder. Both are device settings and need no session. */
@HiltViewModel
class SignedOutPlaceholderViewModel @Inject constructor(
    private val languageManager: LanguageManager,
    private val themeManager: ThemeManager,
) : ViewModel() {

    val state: StateFlow<SignedOutPlaceholderState> =
        combine(languageManager.language, themeManager.mode, ::SignedOutPlaceholderState).stateIn(
            scope = viewModelScope,
            started = SharingStarted.Eagerly,
            initialValue = SignedOutPlaceholderState(languageManager.language.value, themeManager.mode.value),
        )

    fun selectLanguage(language: AppLanguage) {
        viewModelScope.launch { languageManager.select(language) }
    }

    fun selectTheme(mode: ThemeMode) {
        viewModelScope.launch { themeManager.select(mode) }
    }
}
