package solutions.maham.designsystem.component

import androidx.annotation.StringRes
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.selection.toggleable
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.intl.LocaleList
import solutions.maham.R
import solutions.maham.core.settings.AppLanguage
import solutions.maham.core.settings.ThemeMode
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/**
 * The four languages as a single-choice list, each under its own name.
 *
 * The picker only reports the choice. Applying it is `LanguageManager.select`, which switches
 * every screen at once; the language screen in Settings also tells the server.
 */
@Composable
fun LanguagePicker(
    selected: AppLanguage,
    onSelect: (AppLanguage) -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(modifier = modifier.selectableGroup()) {
        AppLanguage.entries.forEach { language ->
            ChoiceRow(
                label = language.nativeName,
                selected = language == selected,
                onClick = { onSelect(language) },
                // Each name in the letter forms of its own language, whatever the app shows.
                textStyle = MaterialTheme.typography.bodyLarge.copy(localeList = LocaleList(language.code)),
            )
        }
    }
}

/** [LanguagePicker] in a bottom sheet titled "Change Language". */
@Composable
fun LanguagePickerSheet(
    selected: AppLanguage,
    onSelect: (AppLanguage) -> Unit,
    onDismiss: () -> Unit,
) {
    MahamBottomSheet(onDismiss = onDismiss, title = stringResource(R.string.change_language)) {
        LanguagePicker(selected = selected, onSelect = onSelect)
    }
}

@get:StringRes
val ThemeMode.labelRes: Int
    get() = when (this) {
        ThemeMode.LIGHT -> R.string.light_mode
        ThemeMode.DARK -> R.string.dark_mode
        ThemeMode.SYSTEM -> R.string.theme_follows_device
    }

/** Light, dark or the device's own setting, as a single-choice list. Apply with `ThemeManager.select`. */
@Composable
fun ThemeModePicker(
    selected: ThemeMode,
    onSelect: (ThemeMode) -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(modifier = modifier.selectableGroup()) {
        ThemeMode.entries.forEach { mode ->
            ChoiceRow(
                label = stringResource(mode.labelRes),
                selected = mode == selected,
                onClick = { onSelect(mode) },
            )
        }
    }
}

/** [ThemeModePicker] in a bottom sheet titled "Change Theme". */
@Composable
fun ThemeModePickerSheet(
    selected: ThemeMode,
    onSelect: (ThemeMode) -> Unit,
    onDismiss: () -> Unit,
) {
    MahamBottomSheet(onDismiss = onDismiss, title = stringResource(R.string.change_theme)) {
        ThemeModePicker(selected = selected, onSelect = onSelect)
    }
}

/**
 * One option of a single-choice list, at least [Sizes.listRowMinHeight] tall. The whole row is
 * the control. Put the rows in a column with `Modifier.selectableGroup()`.
 *
 * @param contentPadding the room around the row's content; no side room inside a dialog or a form.
 */
@Composable
fun ChoiceRow(
    label: String,
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    textStyle: TextStyle = MaterialTheme.typography.bodyLarge,
    contentPadding: PaddingValues = ToggleRowPadding,
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .selectable(selected = selected, role = Role.RadioButton, onClick = onClick)
            .heightIn(min = Sizes.listRowMinHeight)
            .padding(contentPadding),
        horizontalArrangement = Arrangement.spacedBy(Spacing.normal),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(label, modifier = Modifier.weight(1f), style = textStyle, color = MaterialTheme.colorScheme.onSurface)
        // The row is the control; the button only draws the state.
        RadioButton(selected = selected, onClick = null)
    }
}

/**
 * A checkbox with its label, as one control at least [Sizes.listRowMinHeight] tall: a tap
 * anywhere on the row, the words included, ticks or clears it.
 *
 * @param subtitle a second line under the label.
 * @param leading something in front of the label, such as an [Avatar].
 * @param contentPadding the room around the row's content; no side room inside a form that has its own.
 * @param muted greys the row out while it still answers a tap, for a choice that can only be cleared.
 */
@Composable
fun CheckboxRow(
    label: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    subtitle: String? = null,
    leading: (@Composable () -> Unit)? = null,
    contentPadding: PaddingValues = ToggleRowPadding,
    muted: Boolean = false,
) {
    ToggleRow(label, subtitle, checked, onCheckedChange, Role.Checkbox, modifier, enabled, leading, contentPadding, muted) {
        val colors = MaterialTheme.colorScheme
        // The row is the control; the box only draws the state.
        Checkbox(
            checked = checked,
            onCheckedChange = null,
            enabled = enabled,
            colors = if (muted) CheckboxDefaults.colors(checkedColor = colors.onSurfaceVariant) else CheckboxDefaults.colors(),
        )
    }
}

/**
 * A switch with its label, as one control at least [Sizes.listRowMinHeight] tall: a tap
 * anywhere on the row, the words included, turns it on or off.
 *
 * @param subtitle a second line under the label.
 * @param leading something in front of the label, such as a [MenuIcon].
 * @param contentPadding the room around the row's content; no side room inside a form that has its own.
 */
@Composable
fun SwitchRow(
    label: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    subtitle: String? = null,
    leading: (@Composable () -> Unit)? = null,
    contentPadding: PaddingValues = ToggleRowPadding,
) {
    ToggleRow(label, subtitle, checked, onCheckedChange, Role.Switch, modifier, enabled, leading, contentPadding) {
        Switch(checked = checked, onCheckedChange = null, enabled = enabled)
    }
}

private val ToggleRowPadding = PaddingValues(horizontal = Spacing.normal, vertical = Spacing.small)

@Composable
private fun ToggleRow(
    label: String,
    subtitle: String?,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit,
    role: Role,
    modifier: Modifier,
    enabled: Boolean,
    leading: (@Composable () -> Unit)?,
    contentPadding: PaddingValues,
    muted: Boolean = false,
    control: @Composable () -> Unit,
) {
    val colors = MaterialTheme.colorScheme
    Row(
        modifier = modifier
            .fillMaxWidth()
            .toggleable(value = checked, enabled = enabled, role = role, onValueChange = onCheckedChange)
            .heightIn(min = Sizes.listRowMinHeight)
            .padding(contentPadding),
        horizontalArrangement = Arrangement.spacedBy(Spacing.medium),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        CompositionLocalProvider(LocalContentColor provides colors.onSurfaceVariant) {
            leading?.invoke()
        }
        Column(modifier = Modifier.weight(1f)) {
            Text(
                text = label,
                style = MaterialTheme.typography.bodyLarge,
                color = if (enabled && !muted) colors.onSurface else colors.onSurfaceVariant,
            )
            if (subtitle != null) {
                Text(subtitle, style = MaterialTheme.typography.bodySmall, color = colors.onSurfaceVariant)
            }
        }
        control()
    }
}
