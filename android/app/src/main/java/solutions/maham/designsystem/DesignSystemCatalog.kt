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
import solutions.maham.designsystem.component.AddButtonBar
import solutions.maham.designsystem.component.Avatar
import solutions.maham.designsystem.component.ButtonRow
import solutions.maham.designsystem.component.ButtonRowArrangement
import solutions.maham.designsystem.component.ButtonSize
import solutions.maham.designsystem.component.CheckboxRow
import solutions.maham.designsystem.component.ChoiceChip
import solutions.maham.designsystem.component.ChoiceChips
import solutions.maham.designsystem.component.ChoiceRow
import solutions.maham.designsystem.component.CountryCodeButton
import solutions.maham.designsystem.component.DecisionButtons
import solutions.maham.designsystem.component.DigitsOnly
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.FilterButton
import solutions.maham.designsystem.component.KeyActionButton
import solutions.maham.designsystem.component.LanguagePicker
import solutions.maham.designsystem.component.ListRow
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamIconButton
import solutions.maham.designsystem.component.MahamPasswordField
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextButton
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.component.SectionHeader
import solutions.maham.designsystem.component.SegmentedChoice
import solutions.maham.designsystem.component.StackedButtons
import solutions.maham.designsystem.component.StatusChip
import solutions.maham.designsystem.component.StatusTone
import solutions.maham.designsystem.component.SwitchRow
import solutions.maham.designsystem.component.ThemeModePicker
import solutions.maham.designsystem.component.TopBarAction
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.designsystem.theme.Spacing

/**
 * Every shared component on one page, for the preview pane. Check a new or changed component
 * here in the five variants below before using it on a screen: light, dark, Arabic
 * (right-to-left), the largest font size and the narrowest phone.
 */
@Composable
internal fun DesignSystemCatalog() {
    MahamScreen(
        title = stringResource(R.string.settings),
        onBack = {},
        actions = {
            FilterButton(isApplied = true, onClick = {})
            TopBarAction(icon = painterResource(R.drawable.ic_add), label = stringResource(R.string.add), onClick = {})
        },
        bottomBar = { AddButtonBar(text = stringResource(R.string.add_visitor_entry), onClick = {}, size = ButtonSize.KEY) },
    ) { padding ->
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
                KeyActionButton(text = stringResource(R.string.checkin), icon = painterResource(R.drawable.ic_clock), onClick = {})
                KeyActionButton(text = stringResource(R.string.sos), icon = painterResource(R.drawable.ic_sos), onClick = {}, destructive = true)
                PrimaryButton(text = stringResource(R.string.save), onClick = {}, modifier = Modifier.fillMaxWidth())
                PrimaryButton(text = stringResource(R.string.save), onClick = {}, loading = true)
                PrimaryButton(text = stringResource(R.string.logout), onClick = {}, destructive = true)
                PrimaryButton(text = stringResource(R.string.save), onClick = {}, enabled = false)
                SecondaryButton(text = stringResource(R.string.cancel), onClick = {})
                SecondaryButton(text = stringResource(R.string.reject), onClick = {}, destructive = true)
                StackedButtons(modifier = Modifier.fillMaxWidth()) {
                    DecisionButtons(onApprove = {}, onReject = {})
                }
                ButtonRow {
                    MahamTextButton(text = stringResource(R.string.delete), onClick = {}, destructive = true, leadingIcon = painterResource(R.drawable.ic_delete))
                    MahamTextButton(text = stringResource(R.string.edit), onClick = {}, leadingIcon = painterResource(R.drawable.ic_edit))
                }
                ButtonRow(arrangement = ButtonRowArrangement.APART) {
                    SecondaryButton(text = stringResource(R.string.read_more).trim(), onClick = {}, leadingIcon = painterResource(R.drawable.ic_arrow_down))
                    SecondaryButton(text = stringResource(R.string.delete), onClick = {}, destructive = true, leadingIcon = painterResource(R.drawable.ic_delete))
                }
                Row(horizontalArrangement = Arrangement.spacedBy(Spacing.betweenButtons)) {
                    MahamIconButton(icon = painterResource(R.drawable.ic_edit), contentDescription = stringResource(R.string.edit), onClick = {})
                    MahamIconButton(
                        icon = painterResource(R.drawable.ic_send),
                        contentDescription = stringResource(R.string.send),
                        onClick = {},
                        showLabel = true,
                    )
                }
                SegmentedChoice(
                    options = listOf(R.string.employees, R.string.site_supervisors),
                    selected = R.string.employees,
                    label = { stringResource(it) },
                    onSelect = {},
                )
                ChoiceChips {
                    listOf(R.string.monday, R.string.tuesday, R.string.wednesday).forEachIndexed { index, day ->
                        ChoiceChip(label = stringResource(day), selected = index != 1, onClick = {})
                    }
                }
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
                    SwitchRow(
                        label = stringResource(R.string.dark_mode),
                        checked = true,
                        onCheckedChange = {},
                        leading = { Icon(painterResource(R.drawable.ic_theme), contentDescription = null) },
                    )
                    HorizontalDivider()
                    CheckboxRow(label = stringResource(R.string.select_all), checked = false, onCheckedChange = {})
                    HorizontalDivider()
                    ChoiceRow(label = stringResource(R.string.all), selected = true, onClick = {})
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

@Preview(name = "Light", heightDp = 2800)
@Preview(name = "Dark", heightDp = 2800, uiMode = Configuration.UI_MODE_NIGHT_YES)
@Preview(name = "Arabic", heightDp = 2800, locale = "ar")
@Preview(name = "Urdu, largest text", heightDp = 4400, locale = "ur", fontScale = 2f)
@Preview(name = "Smallest phone", widthDp = 320, heightDp = 2800)
@Composable
private fun DesignSystemCatalogPreview() {
    MahamTheme { DesignSystemCatalog() }
}
