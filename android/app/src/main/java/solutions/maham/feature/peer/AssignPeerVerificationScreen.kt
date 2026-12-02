package solutions.maham.feature.peer

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.model.PeerPerson
import solutions.maham.designsystem.component.DigitsOnly
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.text.asString
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

private enum class PeerPicker { SITE, EMPLOYEE }

/** "Assign Peer Verification", or "Assign again" for a failed check. */
@Composable
internal fun AssignPeerVerificationScreen(viewModel: AssignPeerVerificationViewModel, onBack: () -> Unit, onSaved: (reassigned: Boolean) -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    var picker by rememberSaveable { mutableStateOf<PeerPicker?>(null) }
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is AssignPeerVerificationEvent.Saved -> onSaved(event.reassigned)
            }
        }
    }
    val title = stringResource(if (state.isReassign) R.string.assign_peer_verification_again else R.string.assign_peer_verification)
    MahamScreen(
        title = title,
        onBack = onBack,
        bottomBar = {
            Surface(color = MaterialTheme.colorScheme.surface) {
                Box(modifier = Modifier.fillMaxWidth().navigationBarsPadding().padding(Spacing.normal), contentAlignment = Alignment.Center) {
                    PrimaryButton(
                        text = stringResource(if (state.isReassign) R.string.assign_peer_verification_again else R.string.assign),
                        onClick = viewModel::submit,
                        loading = state.isSaving,
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth(),
                    )
                }
            }
        },
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .consumeWindowInsets(padding)
                .verticalScroll(rememberScrollState())
                .padding(Spacing.normal),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            Column(
                modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(Spacing.medium),
            ) {
                if (state.hasFixedEmployee) {
                    Column {
                        Text(stringResource(R.string.guard), style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        Text(state.fixedEmployee?.ifEmpty { null } ?: "—", style = MaterialTheme.typography.bodyLarge)
                    }
                } else {
                    PickerOrProgress(
                        loading = state.loadingSites,
                        label = "${stringResource(R.string.peer_verification_select_site)} *",
                        value = state.siteName,
                        onClick = { picker = PeerPicker.SITE },
                    )
                    PickerOrProgress(
                        loading = state.loadingGuards,
                        label = "${stringResource(R.string.peer_verification_select_employee)} *",
                        value = state.guardName,
                        onClick = { if (state.siteId != null) picker = PeerPicker.EMPLOYEE },
                    )
                    if (state.noGuardsCheckedIn) {
                        Text(stringResource(R.string.peer_verification_no_checked_in_employees), style = MaterialTheme.typography.bodySmall)
                    }
                }
                Text(
                    stringResource(R.string.peer_verification_select_colleagues),
                    modifier = Modifier.semantics { heading() },
                    style = MaterialTheme.typography.titleSmall,
                )
                when {
                    state.loadingColleagues -> SmallProgress()
                    state.noColleagues -> Text(
                        text = state.colleagueMessage?.asString() ?: stringResource(R.string.peer_verification_no_colleagues),
                        style = MaterialTheme.typography.bodySmall,
                    )
                    else -> Column {
                        state.colleagues.forEach { colleague -> ColleagueRow(colleague, checked = colleague.id in state.selected, onToggle = viewModel::toggleColleague) }
                    }
                }
                MahamTextField(
                    state = viewModel.deadline,
                    label = "${stringResource(R.string.peer_verification_deadline_minutes)} *",
                    helper = stringResource(R.string.peer_verification_deadline_range),
                    inputTransformation = DigitsOnly,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                )
            }
        }
    }

    when (picker) {
        PeerPicker.SITE -> PeoplePicker(
            title = stringResource(R.string.peer_verification_select_site),
            options = state.sites,
            selectedId = state.siteId,
            emptyText = stringResource(R.string.peer_verification_search_site),
            onPick = viewModel::selectSite,
            onDismiss = { picker = null },
        )
        PeerPicker.EMPLOYEE -> PeoplePicker(
            title = stringResource(R.string.peer_verification_select_employee),
            options = state.guards,
            selectedId = state.guardId,
            emptyText = stringResource(R.string.peer_verification_employee_not_found),
            onPick = viewModel::selectGuard,
            onDismiss = { picker = null },
        )
        null -> Unit
    }
}

@Composable
private fun PickerOrProgress(loading: Boolean, label: String, value: String?, onClick: () -> Unit) {
    if (loading) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
            Text(label, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            SmallProgress()
        }
    } else {
        PickerField(label = label, value = value?.trim()?.ifEmpty { null }, onClick = onClick, onClear = null)
    }
}

@Composable
private fun SmallProgress() {
    CircularProgressIndicator(modifier = Modifier.size(28.dp), strokeWidth = 2.dp)
}

@Composable
private fun ColleagueRow(colleague: PeerPerson, checked: Boolean, onToggle: (String) -> Unit) {
    val id = colleague.id.orEmpty()
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = Sizes.touchTarget)
            .toggleable(value = checked, enabled = id.isNotEmpty(), role = Role.Checkbox, onValueChange = { onToggle(id) }),
        horizontalArrangement = Arrangement.spacedBy(Spacing.small),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Checkbox(checked = checked, onCheckedChange = null)
        Text(colleague.name?.trim()?.ifEmpty { null } ?: "—", style = MaterialTheme.typography.bodyLarge)
    }
}

/** The searchable list of a site or employee picker. */
@Composable
private fun PeoplePicker(
    title: String,
    options: List<PeerPerson>,
    selectedId: String?,
    emptyText: String,
    onPick: (String) -> Unit,
    onDismiss: () -> Unit,
) {
    MahamBottomSheet(onDismiss = onDismiss, scrollsContent = false) {
        OptionPage(
            title = title,
            options = options,
            label = { it.name?.trim().orEmpty() },
            isSelected = { it.id == selectedId },
            emptyText = emptyText,
            searchable = true,
            onPick = {
                it.id?.let(onPick)
                onDismiss()
            },
            onBack = onDismiss,
        )
    }
}
