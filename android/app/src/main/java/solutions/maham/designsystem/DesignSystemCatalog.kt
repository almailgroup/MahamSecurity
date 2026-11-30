package solutions.maham.designsystem

import android.content.res.Configuration
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.Switch
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import solutions.maham.R
import solutions.maham.core.country.Countries
import solutions.maham.core.network.ApiException
import solutions.maham.core.settings.AppLanguage
import solutions.maham.core.settings.ThemeMode
import solutions.maham.designsystem.component.Avatar
import solutions.maham.designsystem.component.CountryCodeButton
import solutions.maham.designsystem.component.DigitsOnly
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.LanguagePicker
import solutions.maham.designsystem.component.ListRow
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamPasswordField
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextButton
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.component.SectionHeader
import solutions.maham.designsystem.component.StatusChip
import solutions.maham.designsystem.component.StatusTone
import solutions.maham.designsystem.component.ThemeModePicker
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.designsystem.theme.Spacing

/**
 * Every shared component on one page, for the preview pane. Check a new or changed component
 * here in the four variants below before using it on a screen: light, dark, Arabic
 * (right-to-left) and the largest font size.
 */
@Composable
internal fun DesignSystemCatalog() {
    MahamScreen(title = stringResource(R.string.settings), onBack = {}) { padding ->
        Column(
            modifier = Modifier.padding(padding).verticalScroll(rememberScrollState()).padding(vertical = Spacing.normal),
            verticalArrangement = Arrangement.spacedBy(Spacing.normal),
        ) {
            SectionHeader(
                title = stringResource(R.string.language),
                action = { MahamTextButton(text = stringResource(R.string.retry), onClick = {}) },
            )
            Column(
                modifier = Modifier.padding(horizontal = Spacing.normal),
                verticalArrangement = Arrangement.spacedBy(Spacing.medium),
            ) {
                PrimaryButton(text = stringResource(R.string.save), onClick = {}, modifier = Modifier.fillMaxWidth())
                PrimaryButton(text = stringResource(R.string.save), onClick = {}, loading = true)
                PrimaryButton(text = stringResource(R.string.logout), onClick = {}, destructive = true)
                PrimaryButton(text = stringResource(R.string.save), onClick = {}, enabled = false)
                SecondaryButton(text = stringResource(R.string.cancel), onClick = {})
                MahamTextField(
                    state = rememberTextFieldState("guard@example.com"),
                    label = stringResource(R.string.search),
                    helper = stringResource(R.string.not_available),
                )
                MahamTextField(
                    state = rememberTextFieldState("55512345"),
                    label = stringResource(R.string.mobile_number),
                    leadingIcon = { CountryCodeButton(country = Countries.default, onClick = {}) },
                    inputTransformation = DigitsOnly,
                    textDirection = TextDirection.Ltr,
                )
                MahamPasswordField(
                    state = rememberTextFieldState("secret"),
                    label = stringResource(R.string.change_language),
                    error = stringResource(R.string.unknown_error_title),
                )
                Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
                    StatusChip(stringResource(R.string.success), StatusTone.SUCCESS)
                    StatusChip(stringResource(R.string.warning), StatusTone.PENDING)
                    StatusChip(stringResource(R.string.access_denied), StatusTone.DANGER)
                }
                MahamCard(contentPadding = PaddingValues(0.dp)) {
                    ListRow(
                        title = "Ahmed Al Khalid",
                        subtitle = stringResource(R.string.welcome),
                        leading = { Avatar(name = "Ahmed Al Khalid", imageUrl = null) },
                        badgeCount = 120,
                        onClick = {},
                    )
                    HorizontalDivider()
                    ListRow(
                        title = stringResource(R.string.dark_mode),
                        leading = { Icon(painterResource(R.drawable.ic_theme), contentDescription = null) },
                        trailing = { Switch(checked = true, onCheckedChange = null) },
                    )
                }
                MahamCard(contentPadding = PaddingValues(0.dp)) {
                    LanguagePicker(selected = AppLanguage.ARABIC, onSelect = {})
                    HorizontalDivider()
                    ThemeModePicker(selected = ThemeMode.SYSTEM, onSelect = {})
                }
            }
            EmptyState(title = stringResource(R.string.no_data_found), modifier = Modifier.height(280.dp))
            ErrorState(error = ApiException.NoConnection(), modifier = Modifier.height(360.dp), onRetry = {})
        }
    }
}

@Preview(name = "Light", heightDp = 1800)
@Preview(name = "Dark", heightDp = 1800, uiMode = Configuration.UI_MODE_NIGHT_YES)
@Preview(name = "Arabic", heightDp = 1800, locale = "ar")
@Preview(name = "Urdu, largest text", heightDp = 2600, locale = "ur", fontScale = 2f)
@Composable
private fun DesignSystemCatalogPreview() {
    MahamTheme { DesignSystemCatalog() }
}
