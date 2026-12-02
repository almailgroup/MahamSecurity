package solutions.maham.feature.assets

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Checkbox
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import java.util.Locale
import solutions.maham.R
import solutions.maham.core.asset.AssetAssignTarget
import solutions.maham.core.asset.pickerLabel
import solutions.maham.core.model.Asset
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.BackButton
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.complaints.FieldNote
import solutions.maham.feature.complaints.LoadingField

/** "Assign Asset", "Assign to employee" and "Reassign Asset". */
@Composable
internal fun AssetAssignScreen(viewModel: AssetAssignViewModel, onBack: () -> Unit, onSaved: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                AssetAssignEvent.Saved -> onSaved()
            }
        }
    }
    val draft = state.draft
    val title = when {
        draft.reassign -> R.string.reassign_asset
        draft.siteActor -> R.string.asset_assign_to_employee
        else -> R.string.assign_asset
    }
    MahamScreen(
        title = stringResource(title),
        onBack = onBack,
        bottomBar = {
            if (state.allowed && !state.missing) {
                Surface(color = MaterialTheme.colorScheme.surface) {
                    Row(
                        modifier = Modifier.fillMaxWidth().navigationBarsPadding().padding(Spacing.normal),
                        horizontalArrangement = Arrangement.spacedBy(Spacing.small),
                    ) {
                        SecondaryButton(text = stringResource(R.string.cancel), onClick = onBack, enabled = !state.isSaving, modifier = Modifier.weight(1f))
                        PrimaryButton(
                            text = stringResource(if (draft.reassign) R.string.reassign_asset else R.string.asset_assign),
                            onClick = viewModel::submit,
                            loading = state.isSaving,
                            modifier = Modifier.weight(1f),
                        )
                    }
                }
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        when {
            !state.allowed -> AccessDeniedState(onGoBack = onBack, modifier = area)
            state.missing -> EmptyState(title = stringResource(R.string.asset_not_found), modifier = area)
            else -> Box(modifier = area.verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
                AssignFields(state, viewModel, Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal))
            }
        }
    }
    state.picker?.let { AssignPickerSheet(it, state, viewModel) }
}

@Composable
private fun targetLabel(target: AssetAssignTarget): String =
    stringResource(if (target == AssetAssignTarget.EMPLOYEE) R.string.asset_assign_to_employee else R.string.asset_assign_to_site)

@Composable
private fun AssignFields(state: AssetAssignUiState, viewModel: AssetAssignViewModel, modifier: Modifier) {
    val draft = state.draft
    val shows = draft.submitted
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
        if (!draft.siteActor) {
            val siteLabel = "${stringResource(R.string.site)} *"
            if (state.sitesLoading) {
                LoadingField(siteLabel)
            } else {
                PickerField(
                    label = siteLabel,
                    value = state.selectedSite?.name?.trim()?.ifEmpty { null } ?: draft.siteId?.let { "-" },
                    onClick = { viewModel.openPicker(AssetAssignPicker.SITE) },
                    onClear = null,
                    error = stringResource(R.string.please_select_site).takeIf { shows && !draft.hasSite },
                )
            }
            if (draft.hasSite) {
                PickerField(
                    label = stringResource(R.string.asset_assignment_level),
                    value = targetLabel(draft.target),
                    onClick = { viewModel.openPicker(AssetAssignPicker.TARGET) },
                    onClear = null,
                )
            }
        }
        if (state.showsPeople) {
            val supervisor = draft.toSupervisor
            val label = "${stringResource(if (supervisor) R.string.asset_select_supervisor else R.string.asset_select_employee)} *"
            when {
                state.peopleLoading -> LoadingField(label)
                state.people.isEmpty() -> FieldNote(
                    label = label,
                    note = stringResource(if (supervisor) R.string.asset_no_site_supervisors else R.string.no_employee_available),
                    isError = false,
                )
                else -> PickerField(
                    label = label,
                    value = state.selectedPerson?.label,
                    onClick = { viewModel.openPicker(AssetAssignPicker.PERSON) },
                    onClear = null,
                    error = stringResource(if (supervisor) R.string.asset_please_select_supervisor else R.string.asset_please_select_employee)
                        .takeIf { shows && draft.userId.isNullOrEmpty() },
                )
            }
        }
        if (draft.reassign) {
            PickerField(
                label = stringResource(R.string.asset_select_assets),
                value = draft.preset?.pickerLabel ?: "-",
                onClick = {},
                onClear = null,
            )
        } else {
            val label = "${stringResource(R.string.asset_select_assets)} *"
            val offered = draft.siteActor || draft.hasSite
            if (state.assetsLoading) {
                LoadingField(label)
            } else {
                PickerField(
                    label = label,
                    value = state.selectedAssets.takeIf { it.isNotEmpty() }?.joinToString(", ") { it.pickerLabel },
                    onClick = { viewModel.openPicker(AssetAssignPicker.ASSETS) },
                    onClear = null,
                    error = stringResource(R.string.asset_please_select_assets).takeIf { shows && draft.assetIds.isEmpty() },
                )
                if (offered && state.assets.isEmpty()) {
                    Text(stringResource(R.string.asset_no_assets_to_assign), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
        }
        MahamTextField(
            state = viewModel.notes,
            label = stringResource(R.string.asset_notes),
            placeholder = stringResource(R.string.asset_notes),
            error = stringResource(R.string.asset_description_max_length).takeIf { state.notesTooLong },
            lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 3, maxHeightInLines = 5),
        )
    }
}

@Composable
private fun AssignPickerSheet(picker: AssetAssignPicker, state: AssetAssignUiState, viewModel: AssetAssignViewModel) {
    val noData = stringResource(R.string.no_data_found)
    MahamBottomSheet(onDismiss = viewModel::closePicker, scrollsContent = false) {
        when (picker) {
            AssetAssignPicker.SITE -> OptionPage(
                title = stringResource(R.string.select_site),
                options = state.sites,
                label = { it.name?.trim()?.ifEmpty { null } ?: "-" },
                isSelected = { it.id == state.draft.siteId },
                emptyText = noData,
                searchable = true,
                onPick = viewModel::chooseSite,
                onBack = viewModel::closePicker,
            )
            AssetAssignPicker.TARGET -> {
                val labels = AssetAssignTarget.entries.associateWith { targetLabel(it) }
                OptionPage(
                    title = stringResource(R.string.asset_assignment_level),
                    options = listOf(AssetAssignTarget.SUPERVISOR, AssetAssignTarget.EMPLOYEE),
                    label = labels::getValue,
                    isSelected = { it == state.draft.target },
                    emptyText = noData,
                    searchable = false,
                    onPick = viewModel::chooseTarget,
                    onBack = viewModel::closePicker,
                )
            }
            AssetAssignPicker.PERSON -> OptionPage(
                title = stringResource(if (state.draft.toSupervisor) R.string.asset_select_supervisor_placeholder else R.string.asset_select_employee_placeholder),
                options = state.people,
                label = { it.label },
                isSelected = { it.id == state.draft.userId },
                emptyText = noData,
                searchable = true,
                onPick = viewModel::choosePerson,
                onBack = viewModel::closePicker,
            )
            AssetAssignPicker.ASSETS -> AssetChecklist(
                assets = state.assets,
                selected = state.draft.assetIds.toSet(),
                onToggle = viewModel::toggleAsset,
                onDone = viewModel::closePicker,
            )
        }
    }
}

/** The assets of the step, several of which can be picked, with a search over their serial and name. */
@Composable
private fun AssetChecklist(assets: List<Asset>, selected: Set<String>, onToggle: (Asset) -> Unit, onDone: () -> Unit) {
    val search = rememberTextFieldState()
    val matches by remember(assets) {
        derivedStateOf {
            val wanted = search.text.toString().trim().lowercase(Locale.ROOT)
            if (wanted.isEmpty()) assets else assets.filter { it.pickerLabel.lowercase(Locale.ROOT).contains(wanted) }
        }
    }
    val listHeight = with(LocalDensity.current) { (LocalWindowInfo.current.containerSize.height * LIST_HEIGHT_FRACTION).toDp() }
    Row(verticalAlignment = Alignment.CenterVertically) {
        BackButton(onClick = onDone)
        Text(
            stringResource(R.string.asset_select_assets_placeholder),
            modifier = Modifier.weight(1f).semantics { heading() },
            style = MaterialTheme.typography.titleLarge,
        )
    }
    MahamTextField(
        state = search,
        label = stringResource(R.string.search),
        modifier = Modifier.padding(horizontal = Spacing.normal),
        leadingIcon = { Icon(painterResource(R.drawable.ic_search), contentDescription = null) },
        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
    )
    Box(modifier = Modifier.fillMaxWidth().height(listHeight)) {
        if (matches.isEmpty()) {
            EmptyState(title = stringResource(R.string.asset_no_assets_to_assign), icon = painterResource(R.drawable.ic_assignment))
        } else {
            LazyColumn {
                items(matches, key = { it.id ?: it.hashCode() }) { asset ->
                    val checked = asset.id in selected
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .toggleable(value = checked, role = Role.Checkbox, onValueChange = { onToggle(asset) })
                            .heightIn(min = 56.dp)
                            .padding(horizontal = Spacing.normal),
                        horizontalArrangement = Arrangement.spacedBy(Spacing.small),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Checkbox(checked = checked, onCheckedChange = null)
                        Text(asset.pickerLabel, modifier = Modifier.weight(1f), style = MaterialTheme.typography.bodyLarge)
                    }
                }
            }
        }
    }
    PrimaryButton(text = stringResource(R.string.done_label), onClick = onDone, modifier = Modifier.fillMaxWidth().padding(horizontal = Spacing.normal))
}

/** The share of the window the checklist fills, so the sheet keeps its height while it is searched. */
private const val LIST_HEIGHT_FRACTION = 0.5f
