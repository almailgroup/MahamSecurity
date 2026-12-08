package solutions.maham.feature.sites

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextDirection
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.employee.EmployeeRules
import solutions.maham.core.site.SiteFormField
import solutions.maham.core.site.SiteLocationRules
import solutions.maham.core.site.SitePlace
import solutions.maham.core.site.SiteRules
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.CountryCodeButton
import solutions.maham.designsystem.component.CountryPickerSheet
import solutions.maham.designsystem.component.DigitsOnly
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamPasswordField
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.RefreshBox
import solutions.maham.designsystem.text.asString
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.complaints.FormSubmitBar
import solutions.maham.feature.employees.FilteredInput
import solutions.maham.feature.employees.PlaceFields
import solutions.maham.feature.employees.PlaceOptionPage
import solutions.maham.feature.employees.message
import solutions.maham.feature.employees.requiredLabel

/** "Add Site" and "Edit Site". */
@Composable
internal fun SiteFormScreen(
    viewModel: SiteFormViewModel,
    onBack: () -> Unit,
    onSaved: () -> Unit,
    onPickLocation: (SitePlace?) -> Unit,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val saved by rememberUpdatedState(onSaved)
    val pickLocation by rememberUpdatedState(onPickLocation)
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                SiteFormEvent.Saved -> saved()
                is SiteFormEvent.PickLocation -> pickLocation(event.place)
            }
        }
    }
    MahamScreen(
        title = stringResource(if (state.isEditing) R.string.edit_site else R.string.add_site),
        onBack = onBack,
        bottomBar = {
            if (state.canUse && state.isLoaded) {
                FormSubmitBar(
                    text = stringResource(if (state.isEditing) R.string.update else R.string.create),
                    enabled = state.canSave,
                    loading = state.isSaving,
                    onClick = viewModel::save,
                    leadingIcon = painterResource(R.drawable.ic_tick),
                    onIncomplete = (viewModel::showAllErrors).takeIf { state.canAskForMissing },
                )
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        val error = state.loadError
        when {
            !state.canUse -> AccessDeniedState(onGoBack = onBack, modifier = area)
            state.isLoaded -> RefreshBox(isRefreshing = state.isRefreshing, onRefresh = viewModel::refresh, modifier = area) {
                Box(modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
                    Column(
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
                        verticalArrangement = Arrangement.spacedBy(Spacing.medium),
                    ) {
                        SiteFields(state, viewModel)
                    }
                }
            }
            error != null && !state.loading -> ErrorState(error = error, onRetry = viewModel::load, modifier = area)
            else -> LoadingState(modifier = area)
        }
    }
    state.sheet?.let { sheet -> SiteFormSheetView(sheet, state, viewModel) }
}

@Composable
private fun errorOf(state: SiteFormUiState, field: SiteFormField): String? = state.errors[field]?.message()?.asString()

@Composable
private fun SiteFields(state: SiteFormUiState, viewModel: SiteFormViewModel) {
    val values = state.values
    val radiusInput = remember { FilteredInput(SiteRules::radiusInput) }
    // The map first: its point fills the address and the country while they are empty.
    // The address, or the coordinates of a point the phone could not name.
    PickerField(
        label = requiredLabel(stringResource(R.string.location)),
        value = values.place?.let { place -> place.address.ifBlank { SiteLocationRules.coordinatesText(place.position) } },
        onClick = viewModel::pickLocation,
        onClear = null,
        iconRes = R.drawable.ic_location,
        error = stringResource(R.string.please_select_location).takeIf { state.locationMissing },
    )
    MahamTextField(
        state = viewModel.input(SiteFormField.NAME),
        label = requiredLabel(stringResource(R.string.site_name)),
        placeholder = stringResource(R.string.please_enter_site_name),
        error = errorOf(state, SiteFormField.NAME),
        maxLength = SiteRules.NAME_LIMIT,
        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words),
    )
    MahamTextField(
        state = viewModel.input(SiteFormField.EMAIL),
        label = requiredLabel(stringResource(R.string.site_email_address)),
        placeholder = stringResource(R.string.please_enter_site_email_address),
        error = errorOf(state, SiteFormField.EMAIL),
        maxLength = SiteRules.EMAIL_LIMIT,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
        textDirection = TextDirection.Ltr,
    )
    MahamTextField(
        state = viewModel.input(SiteFormField.MOBILE),
        label = requiredLabel(stringResource(R.string.site_mobile_number)),
        placeholder = stringResource(R.string.please_enter_site_mobile_number),
        error = errorOf(state, SiteFormField.MOBILE),
        leadingIcon = { CountryCodeButton(country = values.mobile.country, onClick = { viewModel.openSheet(SiteFormSheet.MobileCountry) }) },
        inputTransformation = DigitsOnly,
        maxLength = EmployeeRules.MOBILE_LIMIT,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
        textDirection = TextDirection.Ltr,
    )
    if (!state.isEditing) {
        MahamPasswordField(
            state = viewModel.input(SiteFormField.PASSWORD),
            label = requiredLabel(stringResource(R.string.password)),
            placeholder = stringResource(R.string.please_enter_password),
            error = errorOf(state, SiteFormField.PASSWORD),
        )
    }
    MahamTextField(
        state = viewModel.input(SiteFormField.ADDRESS),
        label = requiredLabel(stringResource(R.string.address_label)),
        placeholder = stringResource(R.string.please_enter_address),
        error = errorOf(state, SiteFormField.ADDRESS),
        maxLength = EmployeeRules.ADDRESS_LIMIT,
    )
    PlaceFields(
        address = values.address,
        countryRequired = true,
        locked = false,
        missing = state.missingPlace,
        onOpen = { level -> viewModel.openSheet(SiteFormSheet.Place(level)) },
        onExplain = viewModel::explainPlace,
    )
    MahamTextField(
        state = viewModel.input(SiteFormField.RADIUS),
        label = requiredLabel(stringResource(R.string.allowed_radius_label)),
        placeholder = stringResource(R.string.enter_kilometers),
        helper = stringResource(R.string.radius_distance_description),
        error = errorOf(state, SiteFormField.RADIUS),
        inputTransformation = radiusInput,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
        textDirection = TextDirection.Ltr,
    )
}

@Composable
private fun SiteFormSheetView(sheet: SiteFormSheet, state: SiteFormUiState, viewModel: SiteFormViewModel) {
    when (sheet) {
        SiteFormSheet.MobileCountry -> CountryPickerSheet(onSelect = viewModel::chooseMobileCountry, onDismiss = viewModel::dismissSheet)
        is SiteFormSheet.Place -> MahamBottomSheet(onDismiss = viewModel::dismissSheet, scrollsContent = false) {
            PlaceOptionPage(
                level = sheet.level,
                address = state.values.address,
                countries = state.countries,
                onCountry = viewModel::chooseCountry,
                onState = viewModel::chooseState,
                onCity = viewModel::chooseCity,
                onBack = viewModel::dismissSheet,
            )
        }
    }
}
