package solutions.maham.designsystem.component

import androidx.annotation.StringRes
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.intl.LocaleList
import androidx.compose.ui.unit.dp
import solutions.maham.R
import solutions.maham.core.settings.AppLanguage
import solutions.maham.core.settings.ThemeMode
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

/** One option of a single-choice list. Put the rows in a column with `Modifier.selectableGroup()`. */
@Composable
fun ChoiceRow(
    label: String,
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    textStyle: TextStyle = MaterialTheme.typography.bodyLarge,
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .selectable(selected = selected, role = Role.RadioButton, onClick = onClick)
            .heightIn(min = 56.dp)
            .padding(horizontal = Spacing.normal, vertical = Spacing.small),
        horizontalArrangement = Arrangement.spacedBy(Spacing.normal),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(label, modifier = Modifier.weight(1f), style = textStyle, color = MaterialTheme.colorScheme.onSurface)
        // The row is the control; the button only draws the state.
        RadioButton(selected = selected, onClick = null)
    }
}
