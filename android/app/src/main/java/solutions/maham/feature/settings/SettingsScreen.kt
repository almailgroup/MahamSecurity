package solutions.maham.feature.settings

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.DialogProperties
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.menu.SettingsMenuEntry
import solutions.maham.core.menu.SettingsMenuItem
import solutions.maham.core.menu.SettingsMenuSection
import solutions.maham.core.settings.ThemeAccent
import solutions.maham.core.settings.ThemeMode
import solutions.maham.core.validation.Validators
import solutions.maham.designsystem.component.Avatar
import solutions.maham.designsystem.component.DigitsOnly
import solutions.maham.designsystem.component.ListRow
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextButton
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.MenuDivider
import solutions.maham.designsystem.component.MenuEntryRow
import solutions.maham.designsystem.component.MenuIcon
import solutions.maham.designsystem.component.SectionHeader
import solutions.maham.designsystem.component.ThemeModePicker
import solutions.maham.designsystem.text.labelRes
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.designsystem.theme.brand
import solutions.maham.designsystem.theme.readableOn
import solutions.maham.feature.profile.ProfileRoute

/**
 * The settings tab.
 *
 * @param onOpen opens the screen of a route; a screen that is not built yet shows the shared
 *   "not available" screen.
 */
@Composable
fun SettingsScreen(
    viewModel: SettingsViewModel,
    onOpen: (route: Any) -> Unit,
    modifier: Modifier = Modifier,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()

    // Each time the tab comes on screen: after a tab switch and on return from a screen above.
    LaunchedEffect(viewModel) { viewModel.refresh() }

    SettingsContent(
        state = state,
        disableCodeField = viewModel.disableCodeField,
        onOpen = onOpen,
        onToggleTwoFactor = {
            if (state.isTwoFactorEnabled) viewModel.askToDisableTwoFactor() else onOpen(TwoFactorSetupRoute)
        },
        onSelectThemeMode = viewModel::selectThemeMode,
        onSelectAccent = viewModel::selectAccent,
        onDisableTwoFactor = viewModel::disableTwoFactor,
        onDismissDisableTwoFactor = viewModel::dismissDisableTwoFactor,
        modifier = modifier,
    )
}

@Composable
internal fun SettingsContent(
    state: SettingsUiState,
    disableCodeField: TextFieldState,
    onOpen: (route: Any) -> Unit,
    onToggleTwoFactor: () -> Unit,
    onSelectThemeMode: (ThemeMode) -> Unit,
    onSelectAccent: (ThemeAccent) -> Unit,
    onDisableTwoFactor: () -> Unit,
    onDismissDisableTwoFactor: () -> Unit,
    modifier: Modifier = Modifier,
) {
    // Saved, because choosing a theme can restart the activity under the open sheet.
    var choosingTheme by rememberSaveable { mutableStateOf(false) }

    MahamScreen(title = stringResource(R.string.settings), modifier = modifier) { padding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .consumeWindowInsets(padding)
                .verticalScroll(rememberScrollState()),
            contentAlignment = Alignment.TopCenter,
        ) {
            Column(
                modifier = Modifier
                    .widthIn(max = Sizes.contentMaxWidth)
                    .fillMaxWidth()
                    .padding(horizontal = Spacing.normal, vertical = Spacing.small),
                verticalArrangement = Arrangement.spacedBy(Spacing.small),
            ) {
                state.account?.let { account -> AccountRow(account, onClick = { onOpen(ProfileRoute) }) }
                state.sections.forEach { section ->
                    SettingsSectionCard(
                        section = section,
                        isTwoFactorEnabled = state.isTwoFactorEnabled,
                        onToggleTwoFactor = onToggleTwoFactor,
                        onChooseTheme = { choosingTheme = true },
                        onOpen = onOpen,
                    )
                }
            }
        }
    }

    if (choosingTheme) {
        MahamBottomSheet(onDismiss = { choosingTheme = false }, title = stringResource(R.string.change_theme)) {
            AccentPicker(selected = state.accent, onSelect = onSelectAccent)
            ThemeModePicker(selected = state.themeMode, onSelect = onSelectThemeMode)
        }
    }

    state.disableTwoFactor?.let { dialog ->
        DisableTwoFactorDialog(
            state = dialog,
            codeField = disableCodeField,
            onConfirm = onDisableTwoFactor,
            onDismiss = onDismissDisableTwoFactor,
        )
    }
}

/** Who is signed in. Leads to the profile menu, where the modules of the account and sign-out are. */
@Composable
private fun AccountRow(account: SettingsAccount, onClick: () -> Unit) {
    MahamCard(modifier = Modifier.fillMaxWidth(), contentPadding = PaddingValues(0.dp)) {
        ListRow(
            title = account.name.ifBlank { stringResource(R.string.user_profile) },
            subtitle = account.accountType.labelRes?.let { stringResource(it) },
            leading = { Avatar(name = null, imageUrl = account.imageUrl) },
            onClick = onClick,
        )
    }
}

@Composable
private fun SettingsSectionCard(
    section: SettingsMenuSection,
    isTwoFactorEnabled: Boolean,
    onToggleTwoFactor: () -> Unit,
    onChooseTheme: () -> Unit,
    onOpen: (route: Any) -> Unit,
) {
    Column {
        SectionHeader(title = stringResource(section.section.titleRes), modifier = Modifier.padding(top = Spacing.small))
        MahamCard(modifier = Modifier.fillMaxWidth(), contentPadding = PaddingValues(vertical = Spacing.small)) {
            section.entries.forEachIndexed { index, entry ->
                if (index > 0) MenuDivider()
                key(entry.item) {
                    SettingsEntry(entry, isTwoFactorEnabled, onToggleTwoFactor, onChooseTheme, onOpen)
                }
            }
        }
    }
}

@Composable
private fun SettingsEntry(
    entry: SettingsMenuEntry,
    isTwoFactorEnabled: Boolean,
    onToggleTwoFactor: () -> Unit,
    onChooseTheme: () -> Unit,
    onOpen: (route: Any) -> Unit,
) {
    when (entry.item) {
        SettingsMenuItem.TWO_FACTOR -> SwitchRow(
            title = stringResource(entry.item.labelRes),
            checked = isTwoFactorEnabled,
            onToggle = onToggleTwoFactor,
        )
        else -> MenuEntryRow(
            entry = entry,
            label = { stringResource(it.labelRes) },
            icon = { it.iconRes },
            onOpen = { item ->
                if (item == SettingsMenuItem.CHANGE_THEME) onChooseTheme() else item.route?.let(onOpen)
            },
        )
    }
}

/**
 * A row whose switch shows a state of the account. Tapping it starts a flow (a screen, a
 * dialog) and the switch moves only when the account has changed.
 */
@Composable
private fun SwitchRow(title: String, checked: Boolean, onToggle: () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .toggleable(value = checked, role = Role.Switch, onValueChange = { onToggle() })
            .heightIn(min = 56.dp)
            .padding(horizontal = Spacing.normal, vertical = Spacing.small),
        horizontalArrangement = Arrangement.spacedBy(Spacing.medium),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            text = title,
            modifier = Modifier.weight(1f),
            style = MaterialTheme.typography.titleSmall,
            color = MaterialTheme.colorScheme.onSurface,
        )
        // The row is the control; the switch only draws the state.
        Switch(checked = checked, onCheckedChange = null)
    }
}

/** The four accent colours as swatches; the chosen one carries a tick. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun AccentPicker(selected: ThemeAccent, onSelect: (ThemeAccent) -> Unit) {
    FlowRow(
        modifier = Modifier
            .fillMaxWidth()
            .selectableGroup()
            .padding(horizontal = Spacing.normal, vertical = Spacing.small),
        horizontalArrangement = Arrangement.spacedBy(Spacing.medium),
        verticalArrangement = Arrangement.spacedBy(Spacing.medium),
    ) {
        ThemeAccent.entries.forEach { accent ->
            val swatch = accent.brand.swatch
            val name = stringResource(accent.nameRes)
            Box(
                modifier = Modifier
                    .size(56.dp)
                    .clip(MaterialTheme.shapes.small)
                    .background(swatch)
                    // The light swatch would vanish on a light sheet without an edge.
                    .border(1.dp, MaterialTheme.colorScheme.outlineVariant, MaterialTheme.shapes.small)
                    .selectable(selected = accent == selected, role = Role.RadioButton, onClick = { onSelect(accent) })
                    .semantics { contentDescription = name },
                contentAlignment = Alignment.Center,
            ) {
                if (accent == selected) {
                    Icon(painterResource(R.drawable.ic_tick), contentDescription = null, tint = readableOn(swatch))
                }
            }
        }
    }
}

private val ThemeAccent.nameRes: Int
    get() = when (this) {
        ThemeAccent.NEUTRAL -> R.string.theme_accent_grey
        ThemeAccent.GREEN -> R.string.theme_accent_green
        ThemeAccent.RED -> R.string.theme_accent_pink
        ThemeAccent.YELLOW -> R.string.theme_accent_orange
    }

/**
 * Asks for a code from the authenticator app before two-factor is turned off. A tap outside
 * does not close it, as in the Flutter app; the close button and the back button do.
 */
@Composable
private fun DisableTwoFactorDialog(
    state: DisableTwoFactorUi,
    codeField: TextFieldState,
    onConfirm: () -> Unit,
    onDismiss: () -> Unit,
) {
    AlertDialog(
        onDismissRequest = { if (!state.isSubmitting) onDismiss() },
        confirmButton = {
            MahamTextButton(
                text = stringResource(R.string.disable),
                onClick = onConfirm,
                enabled = state.canSubmit || state.isSubmitting,
                loading = state.isSubmitting,
                destructive = true,
            )
        },
        dismissButton = {
            MahamTextButton(text = stringResource(R.string.close), onClick = onDismiss, enabled = !state.isSubmitting)
        },
        title = { Text(stringResource(R.string.disable2fa_authentication)) },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(Spacing.medium),
            ) {
                Text(stringResource(R.string.please_enter_the_verification_code_from_your_google_authenticator_app))
                AuthenticatorCodeField(
                    state = codeField,
                    error = state.codeError?.let { stringResource(it) },
                    enabled = !state.isSubmitting,
                )
            }
        },
        shape = MaterialTheme.shapes.large,
        containerColor = MaterialTheme.colorScheme.surfaceContainerLow,
        titleContentColor = MaterialTheme.colorScheme.onSurface,
        textContentColor = MaterialTheme.colorScheme.onSurfaceVariant,
        properties = DialogProperties(dismissOnBackPress = !state.isSubmitting, dismissOnClickOutside = false),
    )
}

/** The six digits of an authenticator app, for turning two-factor on and off. */
@Composable
internal fun AuthenticatorCodeField(
    state: TextFieldState,
    error: String?,
    enabled: Boolean,
    modifier: Modifier = Modifier,
) {
    MahamTextField(
        state = state,
        label = stringResource(R.string.enter_verification_code),
        modifier = modifier,
        error = error,
        enabled = enabled,
        maxLength = Validators.AUTHENTICATOR_CODE_LENGTH,
        inputTransformation = DigitsOnly,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword, imeAction = ImeAction.Done),
        textDirection = TextDirection.Ltr,
    )
}
