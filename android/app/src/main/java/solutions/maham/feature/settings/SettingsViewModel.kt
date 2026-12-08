package solutions.maham.feature.settings

import androidx.annotation.StringRes
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.clearText
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.core.dashboard.PendingCounts
import solutions.maham.core.media.MediaUrls
import solutions.maham.core.menu.SettingsMenu
import solutions.maham.core.menu.SettingsMenuSection
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.DashboardSummary
import solutions.maham.core.repository.AccountRepository
import solutions.maham.core.session.Access
import solutions.maham.core.session.SessionManager
import solutions.maham.core.session.SessionState
import solutions.maham.core.session.user
import solutions.maham.core.settings.ThemeAccent
import solutions.maham.core.settings.ThemeManager
import solutions.maham.core.settings.ThemeMode
import solutions.maham.core.validation.Validators
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.feature.auth.FieldText
import solutions.maham.feature.auth.edits

/** Who is signed in, for the row at the top that leads to the profile menu. */
data class SettingsAccount(val name: String, val imageUrl: String?, val accountType: AccountType)

/** The dialog that turns two-factor off with a code from the authenticator app. */
data class DisableTwoFactorUi(
    @StringRes val codeError: Int? = null,
    val canSubmit: Boolean = false,
    val isSubmitting: Boolean = false,
)

/**
 * @property isTwoFactorEnabled what the switch shows; it only ever reflects the account.
 * @property disableTwoFactor not null while the dialog is open.
 */
data class SettingsUiState(
    val account: SettingsAccount? = null,
    val sections: List<SettingsMenuSection> = emptyList(),
    val isTwoFactorEnabled: Boolean = false,
    val themeMode: ThemeMode = ThemeMode.DEFAULT,
    val accent: ThemeAccent = ThemeAccent.DEFAULT,
    val disableTwoFactor: DisableTwoFactorUi? = null,
)

/**
 * The settings tab: the menu of the signed-in account, the theme, and turning two-factor off.
 * Turning it on, the language, the password and the legal pages are screens of their own.
 */
@HiltViewModel
class SettingsViewModel @Inject constructor(
    private val sessionManager: SessionManager,
    private val pendingCounts: PendingCounts,
    private val themeManager: ThemeManager,
    private val accounts: AccountRepository,
    private val mediaUrls: MediaUrls,
    private val messenger: AppMessenger,
) : ViewModel() {

    val disableCodeField = TextFieldState()

    private val disabling = MutableStateFlow(Disabling())

    private val theme = combine(themeManager.mode, themeManager.accent, ::Pair)

    val state: StateFlow<SettingsUiState> = combine(
        sessionManager.state,
        pendingCounts.summary,
        theme,
        disableCodeField.edits(),
        disabling,
        ::describe,
    ).stateIn(
        scope = viewModelScope,
        started = SharingStarted.Eagerly,
        initialValue = describe(
            sessionManager.state.value,
            pendingCounts.summary.value,
            themeManager.mode.value to themeManager.accent.value,
            FieldText(),
            Disabling(),
        ),
    )

    private fun describe(
        session: SessionState,
        summary: DashboardSummary?,
        theme: Pair<ThemeMode, ThemeAccent>,
        code: FieldText,
        disabling: Disabling,
    ): SettingsUiState {
        val user = session.user
        return SettingsUiState(
            account = user?.let { SettingsAccount(it.name, mediaUrls.url(it.profileImage), it.accountType) },
            sections = SettingsMenu.sections(Access.of(session), user, summary),
            isTwoFactorEnabled = user?.isTwoFactorEnabled == true,
            themeMode = theme.first,
            accent = theme.second,
            disableTwoFactor = if (!disabling.open) {
                null
            } else {
                DisableTwoFactorUi(
                    codeError = authenticatorCodeError(code.text).takeIf { code.edited || disabling.showsAllErrors },
                    canSubmit = Validators.authenticatorCode(code.text) == null && !disabling.submitting,
                    isSubmitting = disabling.submitting,
                )
            },
        )
    }

    /** Brings the badge of the support line up to date. The tab calls it whenever it is shown. */
    fun refresh() {
        viewModelScope.launch { pendingCounts.refresh() }
    }

    fun selectThemeMode(mode: ThemeMode) {
        viewModelScope.launch { themeManager.select(mode) }
    }

    fun selectAccent(accent: ThemeAccent) {
        viewModelScope.launch { themeManager.selectAccent(accent) }
    }

    /** The switch was tapped while two-factor is on. */
    fun askToDisableTwoFactor() {
        if (disabling.value.open) return
        disableCodeField.clearText()
        disabling.value = Disabling(open = true)
    }

    /** A tap on "Disable" before the code is complete: the field says what it needs. */
    fun showDisableTwoFactorErrors() {
        disabling.update { if (it.open) it.copy(showsAllErrors = true) else it }
    }

    fun dismissDisableTwoFactor() {
        disabling.update { if (it.submitting) it else Disabling() }
    }

    /**
     * Turns two-factor off. The server has one call that flips the current state, so it is
     * only sent while the account has two-factor on.
     */
    fun disableTwoFactor() {
        val current = disabling.value
        if (!current.open || current.submitting) return
        // Read from the field itself: the state can be one frame behind it.
        val code = disableCodeField.text.toString()
        if (Validators.authenticatorCode(code) != null) return
        if (sessionManager.state.value.user?.isTwoFactorEnabled != true) return
        disabling.update { it.copy(submitting = true) }
        viewModelScope.launch {
            try {
                accounts.disableTwoFactor(Validators.normalizedAuthenticatorCode(code))
                sessionManager.updateUser { it.withTwoFactor(enabled = false) }
                disabling.value = Disabling()
            } catch (cancellation: CancellationException) {
                throw cancellation
            } catch (failure: Exception) {
                disabling.update { it.copy(submitting = false) }
                messenger.showError(failure)
            }
        }
    }

    private data class Disabling(val open: Boolean = false, val submitting: Boolean = false, val showsAllErrors: Boolean = false)
}
