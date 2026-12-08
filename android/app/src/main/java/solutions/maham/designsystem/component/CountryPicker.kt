package solutions.maham.designsystem.component

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.material3.Icon
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.VerticalDivider
import androidx.compose.runtime.Composable
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.unit.dp
import solutions.maham.R
import solutions.maham.core.country.Countries
import solutions.maham.core.country.Country
import solutions.maham.designsystem.theme.IconSizes
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** The share of the window the country list fills, so the sheet keeps its height while the list is filtered. */
private const val LIST_HEIGHT_FRACTION = 0.6f

/** A calling code as it is read and written everywhere: a plus sign and the digits. */
private val Country.dialLabel: String
    get() = "+$dialCode"

/**
 * The flag and calling code in front of a mobile number, as the leading icon of a text field.
 * Tapping it opens the country list; show a [CountryPickerSheet] from [onClick].
 */
@Composable
fun CountryCodeButton(
    country: Country,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
) {
    val language = LocalConfiguration.current.locales[0].language
    val description = "${stringResource(R.string.country)}: ${country.displayName(language)} ${country.dialLabel}"
    Row(
        modifier = modifier
            .clickable(enabled = enabled, role = Role.Button, onClick = onClick)
            .heightIn(min = Sizes.touchTarget)
            .padding(start = Spacing.medium)
            // Read as one control; the flag emoji alone would be read as two letters.
            .clearAndSetSemantics { contentDescription = description },
        horizontalArrangement = Arrangement.spacedBy(Spacing.xSmall),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(country.flagEmoji)
        Text(
            text = country.dialLabel,
            style = MaterialTheme.typography.bodyLarge.copy(textDirection = TextDirection.Ltr),
            color = MaterialTheme.colorScheme.onSurface,
        )
        Icon(painterResource(R.drawable.ic_arrow_down), contentDescription = null, modifier = Modifier.size(IconSizes.rowTrailing))
        VerticalDivider(modifier = Modifier.height(20.dp).padding(start = Spacing.xSmall))
    }
}

/**
 * The list of countries with their calling codes in a bottom sheet, with a search field over
 * it. The names are in Arabic when the app is; the other languages show the English names.
 */
@Composable
fun CountryPickerSheet(
    onSelect: (Country) -> Unit,
    onDismiss: () -> Unit,
) {
    MahamBottomSheet(onDismiss = onDismiss, title = stringResource(R.string.country_list), scrollsContent = false) {
        val search = rememberTextFieldState()
        val matches by remember { derivedStateOf { Countries.search(search.text.toString()) } }
        val language = LocalConfiguration.current.locales[0].language
        val listHeight = with(LocalDensity.current) {
            (LocalWindowInfo.current.containerSize.height * LIST_HEIGHT_FRACTION).toDp()
        }

        MahamTextField(
            state = search,
            label = stringResource(R.string.search_country_by_name_or_code),
            modifier = Modifier.padding(horizontal = Spacing.normal),
            leadingIcon = { Icon(painterResource(R.drawable.ic_search), contentDescription = null) },
            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
        )
        Box(modifier = Modifier.fillMaxWidth().height(listHeight)) {
            if (matches.isEmpty()) {
                EmptyState(title = stringResource(R.string.no_data_found), icon = painterResource(R.drawable.ic_search))
            } else {
                LazyColumn {
                    items(matches, key = Country::isoCode) { country ->
                        CountryRow(country = country, name = country.displayName(language), onClick = { onSelect(country) })
                    }
                }
            }
        }
    }
}

@Composable
private fun CountryRow(country: Country, name: String, onClick: () -> Unit) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(role = Role.Button, onClick = onClick)
            .heightIn(min = Sizes.listRowMinHeight)
            .padding(horizontal = Spacing.normal, vertical = Spacing.small)
            .semantics(mergeDescendants = true) {},
        horizontalArrangement = Arrangement.spacedBy(Spacing.normal),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(country.flagEmoji, modifier = Modifier.clearAndSetSemantics {})
        Text(
            text = name,
            modifier = Modifier.weight(1f),
            style = MaterialTheme.typography.bodyLarge,
            color = MaterialTheme.colorScheme.onSurface,
        )
        Text(
            text = country.dialLabel,
            style = LocalTextStyle.current.copy(textDirection = TextDirection.Ltr),
            color = MaterialTheme.colorScheme.onSurfaceVariant,
        )
    }
}
