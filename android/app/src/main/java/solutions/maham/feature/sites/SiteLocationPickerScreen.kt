package solutions.maham.feature.sites

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.clearText
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.site.SiteLocationRules
import solutions.maham.core.site.SitePlace
import solutions.maham.designsystem.component.ListRow
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamIconButton
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.complaints.FormSubmitBar
import solutions.maham.platform.FusedDeviceLocator
import solutions.maham.platform.openMapAt

/**
 * "Select Location" for a site's point: a search by name, the phone's position, the point's
 * address with a check in the maps app, and the details put before the address.
 */
@Composable
internal fun SiteLocationPickerScreen(
    viewModel: SiteLocationPickerViewModel,
    messenger: AppMessenger,
    onBack: () -> Unit,
    onChosen: (SitePlace) -> Unit,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val context = LocalContext.current
    val chosen by rememberUpdatedState(onChosen)
    val askLocation = rememberLauncherForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { answers ->
        viewModel.onLocationPermission(answers.values.any { it })
    }
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                SiteLocationEvent.AskLocationPermission -> askLocation.launch(FusedDeviceLocator.LOCATION_PERMISSIONS)
                is SiteLocationEvent.ShowOnMap ->
                    if (!context.openMapAt(event.position.latitude, event.position.longitude)) {
                        messenger.show(uiText(R.string.attendance_map_unavailable))
                    }
                is SiteLocationEvent.Chosen -> chosen(event.place)
            }
        }
    }
    MahamScreen(
        title = stringResource(R.string.select_location),
        onBack = onBack,
        bottomBar = {
            FormSubmitBar(
                text = stringResource(R.string.save),
                enabled = state.canSave,
                loading = false,
                onClick = viewModel::save,
                leadingIcon = painterResource(R.drawable.ic_tick),
            )
        },
    ) { padding ->
        Box(
            modifier = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding).verticalScroll(rememberScrollState()),
            contentAlignment = Alignment.TopCenter,
        ) {
            Column(
                modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
                verticalArrangement = Arrangement.spacedBy(Spacing.medium),
            ) {
                SearchPart(state, viewModel)
                SecondaryButton(
                    text = stringResource(R.string.site_location_use_current),
                    onClick = viewModel::useMyLocation,
                    loading = state.isLocating,
                    leadingIcon = painterResource(R.drawable.ic_location),
                    modifier = Modifier.fillMaxWidth(),
                )
                if (state.locationDenied) {
                    Text(
                        stringResource(R.string.please_enable_location_services_or_grant_permission_in_app_settings),
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.error,
                    )
                }
                ChosenPoint(state, onShowOnMap = viewModel::showOnMap)
                MahamTextField(
                    state = viewModel.details,
                    label = stringResource(R.string.address_details),
                    placeholder = stringResource(R.string.add_more_location_details),
                    maxLength = SiteLocationRules.DETAILS_LIMIT,
                )
            }
        }
    }
}

/** The search field and what it found, each result a row to tap. */
@Composable
private fun SearchPart(state: SiteLocationUiState, viewModel: SiteLocationPickerViewModel) {
    val search = viewModel.search
    MahamTextField(
        state = search,
        label = stringResource(R.string.search_location),
        leadingIcon = { Icon(painterResource(R.drawable.ic_search), contentDescription = null) },
        trailingIcon = when {
            state.isSearching -> {
                { CircularProgressIndicator(modifier = Modifier.size(20.dp), strokeWidth = 2.dp) }
            }
            search.text.isNotEmpty() -> {
                {
                    MahamIconButton(
                        icon = painterResource(R.drawable.ic_close_circle),
                        contentDescription = stringResource(R.string.clear),
                        onClick = { search.clearText() },
                    )
                }
            }
            else -> null
        },
        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
    )
    if (state.results.isNotEmpty()) {
        MahamCard(modifier = Modifier.fillMaxWidth(), contentPadding = PaddingValues(0.dp)) {
            state.results.forEachIndexed { index, result ->
                if (index > 0) HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                ListRow(
                    title = result.label,
                    leading = { Icon(painterResource(R.drawable.ic_location), contentDescription = null) },
                    onClick = { viewModel.choose(result) },
                )
            }
        }
    } else if (state.searchedNothing) {
        Text(stringResource(R.string.no_data_found), style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

/** The chosen point: its address, its coordinates, and a way to see it in the maps app. */
@Composable
private fun ChosenPoint(state: SiteLocationUiState, onShowOnMap: () -> Unit) {
    val colors = MaterialTheme.colorScheme
    val position = state.position
    MahamCard(modifier = Modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalAlignment = Alignment.CenterVertically) {
                Icon(painterResource(R.drawable.ic_location), contentDescription = null, tint = colors.primary)
                Text(
                    stringResource(R.string.location),
                    modifier = Modifier.weight(1f).semantics { heading() },
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                )
                if (state.isFinding || state.isLocating) CircularProgressIndicator(modifier = Modifier.size(20.dp), strokeWidth = 2.dp)
            }
            Text(
                text = state.address.ifBlank { stringResource(R.string.please_select_location) },
                style = MaterialTheme.typography.bodyLarge,
                color = if (state.address.isBlank()) colors.onSurfaceVariant else colors.onSurface,
            )
            if (position != null) {
                Text(
                    SiteLocationRules.coordinatesText(position),
                    style = MaterialTheme.typography.bodySmall.copy(textDirection = TextDirection.Ltr),
                    color = colors.onSurfaceVariant,
                )
            }
            SecondaryButton(
                text = stringResource(R.string.site_location_view_on_map),
                onClick = onShowOnMap,
                enabled = position != null,
                leadingIcon = painterResource(R.drawable.ic_arrow_up_right),
                modifier = Modifier.fillMaxWidth().padding(top = Spacing.small),
            )
        }
    }
}
