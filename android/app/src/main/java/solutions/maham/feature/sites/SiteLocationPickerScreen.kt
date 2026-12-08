package solutions.maham.feature.sites

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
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
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.clearText
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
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
import com.google.android.gms.maps.CameraUpdateFactory
import com.google.android.gms.maps.model.CameraPosition
import com.google.android.gms.maps.model.LatLng
import com.google.maps.android.compose.ComposeMapColorScheme
import com.google.maps.android.compose.GoogleMap
import com.google.maps.android.compose.MapProperties
import com.google.maps.android.compose.MapUiSettings
import com.google.maps.android.compose.Marker
import com.google.maps.android.compose.rememberCameraPositionState
import com.google.maps.android.compose.rememberUpdatedMarkerState
import solutions.maham.BuildConfig
import solutions.maham.R
import solutions.maham.core.location.DevicePosition
import solutions.maham.core.site.SiteLocationRules
import solutions.maham.core.site.SitePlace
import solutions.maham.designsystem.component.ButtonSize
import solutions.maham.designsystem.component.ListRow
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamIconButton
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.component.errorAnchor
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.text.uiText
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.complaints.FormSubmitBar
import solutions.maham.platform.FusedDeviceLocator
import solutions.maham.platform.openMapAt

/**
 * "Select Location" for a site's point: a search by name, the phone's position, the point's
 * address and the details put before the address.
 *
 * @param showsMap the point is chosen on a Google Map, as on iOS. Only a build with a Maps key
 *   can show one, since the Maps SDK fails at the start of a map without a key; a build without
 *   one keeps the map-free screen, with a check of the point in the phone's maps app.
 */
@Composable
internal fun SiteLocationPickerScreen(
    viewModel: SiteLocationPickerViewModel,
    messenger: AppMessenger,
    onBack: () -> Unit,
    onChosen: (SitePlace) -> Unit,
    showsMap: Boolean = BuildConfig.HAS_MAPS_KEY,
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
    if (showsMap) MapPicker(state, viewModel, onBack) else FormPicker(state, viewModel, onBack)
}

/** The picker without a map: the search, the phone's position and the point's address in a column. */
@Composable
private fun FormPicker(state: SiteLocationUiState, viewModel: SiteLocationPickerViewModel, onBack: () -> Unit) {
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
                onIncomplete = (viewModel::showMissing).takeIf { state.canAskForPoint },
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

/**
 * The picker on a Google Map: the search over the top of the map, and the point's address,
 * "Use my location" and the details under it. A tap on the map moves the point.
 */
@Composable
private fun MapPicker(state: SiteLocationUiState, viewModel: SiteLocationPickerViewModel, onBack: () -> Unit) {
    val colors = MaterialTheme.colorScheme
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
                onIncomplete = (viewModel::showMissing).takeIf { state.canAskForPoint },
            )
        },
    ) { padding ->
        BoxWithConstraints(modifier = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)) {
            // At large text sizes the panel scrolls rather than squeeze the map away.
            val panelMaxHeight = maxHeight / 2
            Column(modifier = Modifier.fillMaxSize()) {
                Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
                    SiteMap(state, onTap = viewModel::placeAt, modifier = Modifier.fillMaxSize())
                    Surface(
                        modifier = Modifier
                            .align(Alignment.TopCenter)
                            .padding(Spacing.medium)
                            .widthIn(max = Sizes.contentMaxWidth)
                            .fillMaxWidth(),
                        shape = MaterialTheme.shapes.medium,
                        color = colors.surfaceContainerLow,
                        shadowElevation = 4.dp,
                    ) {
                        Column(
                            modifier = Modifier.verticalScroll(rememberScrollState()).padding(Spacing.small),
                            verticalArrangement = Arrangement.spacedBy(Spacing.small),
                        ) { SearchPart(state, viewModel) }
                    }
                }
                Surface(modifier = Modifier.fillMaxWidth().heightIn(max = panelMaxHeight), color = colors.surfaceContainerLow) {
                    Box(modifier = Modifier.verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
                        Column(
                            modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
                            verticalArrangement = Arrangement.spacedBy(Spacing.medium),
                        ) {
                            PinAddress(state)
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
                                    color = colors.error,
                                )
                            }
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
        }
    }
}

/**
 * The map with the point's pin. It moves to [SiteLocationUiState.mapFocus] each time that
 * changes, and once only: back from the background or after a turn of the phone it stays where
 * the user left it.
 */
@Composable
private fun SiteMap(state: SiteLocationUiState, onTap: (DevicePosition) -> Unit, modifier: Modifier = Modifier) {
    val focus = state.mapFocus
    val camera = rememberCameraPositionState {
        focus?.let { position = CameraPosition.fromLatLngZoom(it.position.latLng(), FOCUS_ZOOM) }
    }
    var shownMove by rememberSaveable { mutableIntStateOf(focus?.move ?: -1) }
    LaunchedEffect(focus) {
        if (focus == null || focus.move == shownMove) return@LaunchedEffect
        shownMove = focus.move
        camera.animate(CameraUpdateFactory.newLatLngZoom(focus.position.latLng(), FOCUS_ZOOM))
    }
    val dark = MaterialTheme.colorScheme.surface.luminance() < 0.5f
    GoogleMap(
        modifier = modifier,
        cameraPositionState = camera,
        contentDescription = stringResource(R.string.select_location),
        properties = MapProperties(isMyLocationEnabled = state.showsPhone),
        // The worded "Use my location" button stands in for the map's own icon.
        uiSettings = MapUiSettings(myLocationButtonEnabled = false, mapToolbarEnabled = false, zoomControlsEnabled = false),
        mapColorScheme = if (dark) ComposeMapColorScheme.DARK else ComposeMapColorScheme.LIGHT,
        onMapClick = { point -> onTap(DevicePosition(point.latitude, point.longitude)) },
    ) {
        state.position?.let { position ->
            Marker(state = rememberUpdatedMarkerState(position = position.latLng()), title = stringResource(R.string.location))
        }
    }
}

/** The pin's address, or the coordinates where the phone cannot name it. */
@Composable
private fun PinAddress(state: SiteLocationUiState) {
    val colors = MaterialTheme.colorScheme
    Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalAlignment = Alignment.Top) {
        Icon(painterResource(R.drawable.ic_location), contentDescription = null, tint = colors.primary)
        if (state.isFinding || state.isLocating) {
            CircularProgressIndicator(modifier = Modifier.size(20.dp), strokeWidth = 2.dp)
        } else {
            Text(
                text = state.address.ifBlank { stringResource(R.string.please_select_location) },
                modifier = Modifier.weight(1f).then(errorAnchor(state.pointMissing)),
                style = MaterialTheme.typography.bodyLarge,
                color = addressColor(state),
            )
        }
    }
}

/** "Select a location" stands in the error colour once "Save" was tapped without a point. */
@Composable
private fun addressColor(state: SiteLocationUiState): Color {
    val colors = MaterialTheme.colorScheme
    return when {
        state.pointMissing -> colors.error
        state.address.isBlank() -> colors.onSurfaceVariant
        else -> colors.onSurface
    }
}

/** About the width of a few streets, as the Flutter map's zoom. */
private const val FOCUS_ZOOM = 16f

private fun DevicePosition.latLng() = LatLng(latitude, longitude)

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
                modifier = errorAnchor(state.pointMissing),
                style = MaterialTheme.typography.bodyLarge,
                color = addressColor(state),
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
                size = ButtonSize.COMPACT,
            )
        }
    }
}
