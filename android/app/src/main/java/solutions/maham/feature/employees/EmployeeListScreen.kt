package solutions.maham.feature.employees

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
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.DialogProperties
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.employee.Employee
import solutions.maham.core.employee.EmployeeAction
import solutions.maham.core.employee.EmployeeCardLine
import solutions.maham.core.employee.EmployeeListRules
import solutions.maham.core.model.ActiveStatusFilter
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.Avatar
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.FilterButton
import solutions.maham.designsystem.component.FilterButtons
import solutions.maham.designsystem.component.FilterHeading
import solutions.maham.designsystem.component.FlowButtons
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.complaints.FormSubmitBar
import solutions.maham.feature.settings.AuthenticatorCodeField

/** "Employee List", of the company or of one site. */
@Composable
internal fun EmployeeListScreen(
    viewModel: EmployeeListViewModel,
    onBack: () -> Unit,
    onOpenDetails: (String) -> Unit,
    onOpenForm: (String?) -> Unit,
    onOpenPeerVerification: (String, String?) -> Unit,
    onOpenTwoFactorSetup: () -> Unit,
    onOpenPasswordReset: (PasswordTarget) -> Unit,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val openDetails by rememberUpdatedState(onOpenDetails)
    val openForm by rememberUpdatedState(onOpenForm)
    val openPeerVerification by rememberUpdatedState(onOpenPeerVerification)
    val openTwoFactorSetup by rememberUpdatedState(onOpenTwoFactorSetup)
    val openPasswordReset by rememberUpdatedState(onOpenPasswordReset)
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is EmployeeListEvent.OpenDetails -> openDetails(event.employeeId)
                is EmployeeListEvent.OpenForm -> openForm(event.employeeId)
                is EmployeeListEvent.OpenPeerVerification -> openPeerVerification(event.employeeId, event.name)
                EmployeeListEvent.OpenTwoFactorSetup -> openTwoFactorSetup()
                is EmployeeListEvent.OpenPasswordReset -> openPasswordReset(event.target)
            }
        }
    }
    MahamScreen(
        title = state.fixedSiteName ?: stringResource(R.string.employee_list_title),
        onBack = onBack,
        bottomBar = {
            if (state.canView && state.canAdd) {
                FormSubmitBar(
                    text = stringResource(R.string.add_employee),
                    enabled = true,
                    loading = false,
                    onClick = viewModel::add,
                    leadingIcon = painterResource(R.drawable.ic_person_add),
                )
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (!state.canView) {
            AccessDeniedState(onGoBack = onBack, modifier = area)
            return@MahamScreen
        }
        Column(modifier = area) {
            Row(
                modifier = Modifier.fillMaxWidth().padding(horizontal = Spacing.normal).padding(top = Spacing.small),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                SearchField(state = viewModel.search, modifier = Modifier.weight(1f))
                FilterButton(isApplied = state.isFilterApplied, onClick = viewModel::openFilter)
            }
            PaginatedList(
                list = state.list,
                onRefresh = viewModel::refresh,
                onLoadMore = viewModel::loadMore,
                onRetry = viewModel::retry,
                modifier = Modifier.fillMaxSize(),
                key = { employee -> employee.id ?: employee.hashCode() },
                contentPadding = PaddingValues(Spacing.normal),
                itemSpacing = Spacing.normal,
                empty = {
                    // The Flutter hint points at a corner button; the labelled button under the list speaks for itself.
                    EmptyState(title = stringResource(R.string.empty_employee_title), icon = painterResource(R.drawable.ic_multi_person))
                },
            ) { employee ->
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                    EmployeeCard(
                        employee = employee,
                        state = state,
                        imageUrl = viewModel.pictureUrl(employee.profileImage),
                        onOpen = if (state.canViewDetails) ({ viewModel.open(employee) }) else null,
                        onAction = { viewModel.act(employee, it) },
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                    )
                }
            }
        }
    }
    state.filterSheet?.let { EmployeeFilterSheetView(it, viewModel) }
    state.question?.let { QuestionDialog(it, isBusy = state.busyEmployeeId != null, viewModel = viewModel) }
    state.passwordGate?.let { gate ->
        if (gate.needsTwoFactor) {
            ConfirmationDialog(
                title = stringResource(R.string.two_factor_authentication),
                message = stringResource(R.string.employee_change_password_requires2fa_message),
                confirmLabel = stringResource(R.string.continue_label),
                onConfirm = viewModel::openTwoFactorSetup,
                onDismiss = viewModel::cancelPasswordChange,
            )
        } else {
            VerifyCodeDialog(gate = gate, canVerify = state.canVerifyCode, viewModel = viewModel)
        }
    }
}

@Composable
private fun EmployeeCard(
    employee: Employee,
    state: EmployeeListUiState,
    imageUrl: String?,
    onOpen: (() -> Unit)?,
    onAction: (EmployeeAction) -> Unit,
    modifier: Modifier = Modifier,
) {
    val actions = state.actions(employee)
    val busy = state.busyEmployeeId == employee.id
    MahamCard(modifier = modifier.fillMaxWidth(), onClick = onOpen) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium), verticalAlignment = Alignment.CenterVertically) {
                Avatar(name = employee.name, imageUrl = imageUrl)
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                    Text(
                        text = employee.name.filled() ?: "-",
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.SemiBold,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis,
                    )
                    employee.details?.guardNumber.filled()?.let { number ->
                        Text(
                            text = "${stringResource(R.string.employee_id_label)}: $number",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                    ActiveStatusChip(active = employee.isActiveEmployee)
                }
                if (busy) CircularProgressIndicator(modifier = Modifier.size(24.dp), strokeWidth = 2.dp)
            }
            EmployeeListRules.cardLines(employee, state.zone).forEach { line -> CardLine(line) }
            if (actions.isNotEmpty()) {
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                val safe = actions - EmployeeAction.DELETE
                if (safe.isNotEmpty()) {
                    FlowButtons {
                        safe.forEach { action ->
                            val (label, icon) = actionLabel(action, employee.isActiveEmployee)
                            SecondaryButton(text = label, onClick = { onAction(action) }, enabled = !busy, leadingIcon = icon?.let { painterResource(it) })
                        }
                    }
                }
                // Delete stands apart from the safe actions, in the error colour; it asks first.
                if (EmployeeAction.DELETE in actions) {
                    PrimaryButton(
                        text = stringResource(R.string.delete),
                        onClick = { onAction(EmployeeAction.DELETE) },
                        enabled = !busy,
                        destructive = true,
                        leadingIcon = painterResource(R.drawable.ic_delete),
                        modifier = Modifier.fillMaxWidth().padding(top = Spacing.medium),
                    )
                }
            }
        }
    }
}

@Composable
private fun CardLine(line: EmployeeCardLine) {
    when (line) {
        is EmployeeCardLine.Email -> IconLine(R.drawable.ic_email, line.text, maxLines = 1)
        is EmployeeCardLine.Phone -> IconLine(R.drawable.ic_support, line.text, maxLines = 1)
        is EmployeeCardLine.Notes -> IconLine(R.drawable.ic_note, line.text, maxLines = 3)
        is EmployeeCardLine.Day -> IconLine(R.drawable.ic_calendar, line.date.toString())
        is EmployeeCardLine.Nationality -> IconLine(R.drawable.ic_language, line.text)
        is EmployeeCardLine.Type -> IconLine(R.drawable.ic_multi_person, line.text)
        is EmployeeCardLine.Site -> IconLine(R.drawable.ic_site, line.text)
    }
}

/** The label and icon of a card button. */
@Composable
private fun actionLabel(action: EmployeeAction, active: Boolean): Pair<String, Int?> = when (action) {
    EmployeeAction.PEER_VERIFICATION -> stringResource(R.string.peer_verification) to R.drawable.ic_multi_person
    EmployeeAction.SELFIE_REMINDER -> stringResource(R.string.send_selfie_reminder_tooltip) to R.drawable.ic_camera
    EmployeeAction.DOCUMENT_NOTIFICATION -> stringResource(R.string.send_notification) to R.drawable.ic_bell
    EmployeeAction.TOGGLE_STATUS -> stringResource(if (active) R.string.in_active else R.string.active) to null
    EmployeeAction.EDIT -> stringResource(R.string.edit) to R.drawable.ic_edit
    EmployeeAction.CHANGE_PASSWORD -> stringResource(R.string.change_password) to R.drawable.ic_security
    EmployeeAction.DELETE -> stringResource(R.string.delete) to R.drawable.ic_delete
}

@Composable
private fun QuestionDialog(question: EmployeeQuestion, isBusy: Boolean, viewModel: EmployeeListViewModel) {
    val employee = question.employee
    val name = employee.name.filled() ?: stringResource(R.string.guard)
    when (question.action) {
        EmployeeAction.SELFIE_REMINDER -> ConfirmationDialog(
            title = stringResource(R.string.send_selfie_reminder_title),
            message = stringResource(R.string.send_selfie_reminder_description, name),
            confirmLabel = stringResource(R.string.okay),
            onConfirm = viewModel::confirmQuestion,
            onDismiss = viewModel::dismissQuestion,
            confirmLoading = isBusy,
        )
        EmployeeAction.DOCUMENT_NOTIFICATION -> ConfirmationDialog(
            title = stringResource(R.string.send_expired_document_notification_title),
            message = stringResource(R.string.send_expired_document_notification_message, name),
            confirmLabel = stringResource(R.string.yes_label),
            onConfirm = viewModel::confirmQuestion,
            onDismiss = viewModel::dismissQuestion,
            confirmLoading = isBusy,
        )
        EmployeeAction.TOGGLE_STATUS -> {
            val active = employee.isActiveEmployee
            ConfirmationDialog(
                title = stringResource(if (active) R.string.inactive_employee else R.string.active_employee),
                message = stringResource(
                    R.string.active_inactive_employee_desc,
                    stringResource(if (active) R.string.in_active_this_employee else R.string.active_this_employee),
                ),
                confirmLabel = stringResource(if (active) R.string.in_active else R.string.active),
                onConfirm = viewModel::confirmQuestion,
                onDismiss = viewModel::dismissQuestion,
                destructive = active,
                confirmLoading = isBusy,
            )
        }
        EmployeeAction.DELETE -> ConfirmationDialog(
            title = stringResource(R.string.delete),
            message = stringResource(R.string.delete_desc),
            confirmLabel = stringResource(R.string.delete),
            onConfirm = viewModel::confirmQuestion,
            onDismiss = viewModel::dismissQuestion,
            destructive = true,
            confirmLoading = isBusy,
        )
        EmployeeAction.PEER_VERIFICATION, EmployeeAction.EDIT, EmployeeAction.CHANGE_PASSWORD -> Unit
    }
}

/** "Verify your identity": a code from the authenticator app before a password is changed. */
@Composable
private fun VerifyCodeDialog(gate: PasswordGate, canVerify: Boolean, viewModel: EmployeeListViewModel) {
    AlertDialog(
        onDismissRequest = { if (!gate.isVerifying) viewModel.cancelPasswordChange() },
        // Stacked full-width buttons, the safe choice at the bottom where the thumb rests.
        confirmButton = {
            Column(modifier = Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
                PrimaryButton(
                    text = stringResource(R.string.verify),
                    onClick = viewModel::verifyCode,
                    enabled = canVerify || gate.isVerifying,
                    loading = gate.isVerifying,
                    leadingIcon = painterResource(R.drawable.ic_tick),
                    modifier = Modifier.fillMaxWidth(),
                )
                SecondaryButton(
                    text = stringResource(R.string.cancel),
                    onClick = viewModel::cancelPasswordChange,
                    enabled = !gate.isVerifying,
                    modifier = Modifier.fillMaxWidth(),
                )
            }
        },
        title = { Text(stringResource(R.string.verify_identity_for_employee_password_title)) },
        text = {
            Column(modifier = Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
                Text(stringResource(R.string.please_enter_the_verification_code_from_your_google_authenticator_app))
                AuthenticatorCodeField(state = viewModel.passwordCode, error = null, enabled = !gate.isVerifying)
            }
        },
        shape = MaterialTheme.shapes.large,
        containerColor = MaterialTheme.colorScheme.surfaceContainerLow,
        titleContentColor = MaterialTheme.colorScheme.onSurface,
        textContentColor = MaterialTheme.colorScheme.onSurfaceVariant,
        properties = DialogProperties(dismissOnBackPress = !gate.isVerifying, dismissOnClickOutside = false),
    )
}

@Composable
private fun EmployeeFilterSheetView(sheet: EmployeeFilterSheet, viewModel: EmployeeListViewModel) {
    val draft = sheet.draft
    val all = stringResource(R.string.all)
    MahamBottomSheet(onDismiss = viewModel::dismissFilter, scrollsContent = false) {
        if (sheet.loading) {
            Box(modifier = Modifier.fillMaxWidth().padding(Spacing.xLarge), contentAlignment = Alignment.Center) {
                CircularProgressIndicator()
            }
            return@MahamBottomSheet
        }
        when (sheet.page) {
            EmployeeFilterPage.FORM -> Column(
                modifier = Modifier.verticalScroll(rememberScrollState()).padding(horizontal = Spacing.normal),
                verticalArrangement = Arrangement.spacedBy(Spacing.medium),
            ) {
                FilterHeading(subtitle = stringResource(R.string.employee_list))
                SwitchRow(
                    label = stringResource(R.string.employee_filter_expired),
                    checked = draft.expiredOnly,
                    onCheckedChange = viewModel::setExpiredOnly,
                )
                if (sheet.showsSiteFilter) {
                    PickerField(
                        label = stringResource(R.string.site),
                        value = sheet.siteLabel ?: all,
                        onClick = { viewModel.showFilterPage(EmployeeFilterPage.SITE) },
                        onClear = null,
                    )
                }
                PickerField(
                    label = stringResource(R.string.employee_type),
                    value = sheet.typeTitle ?: all,
                    onClick = { viewModel.showFilterPage(EmployeeFilterPage.TYPE) },
                    onClear = null,
                )
                PickerField(
                    label = stringResource(R.string.select_status),
                    value = stringResource(draft.status.labelRes),
                    onClick = { viewModel.showFilterPage(EmployeeFilterPage.STATUS) },
                    onClear = null,
                )
                FilterButtons(canClear = sheet.canClear, onClear = viewModel::clearFilter, onApply = viewModel::applyFilter)
            }
            EmployeeFilterPage.SITE -> OptionPage(
                title = stringResource(R.string.select_site),
                options = listOf(null) + sheet.sites,
                label = { it?.label?.ifEmpty { null } ?: if (it == null) all else "-" },
                isSelected = { it?.id == draft.siteId },
                emptyText = stringResource(R.string.no_site_available),
                searchable = true,
                onPick = viewModel::chooseSite,
                onBack = { viewModel.showFilterPage(EmployeeFilterPage.FORM) },
            )
            EmployeeFilterPage.TYPE -> OptionPage(
                title = stringResource(R.string.select_employee_type),
                options = listOf(null) + sheet.types,
                label = { it?.displayTitle?.ifEmpty { null } ?: if (it == null) all else "-" },
                isSelected = { it?.id == draft.employeeTypeId },
                emptyText = stringResource(R.string.no_data_found),
                searchable = true,
                onPick = viewModel::chooseType,
                onBack = { viewModel.showFilterPage(EmployeeFilterPage.FORM) },
            )
            EmployeeFilterPage.STATUS -> {
                val labels = ActiveStatusFilter.entries.associateWith { stringResource(it.labelRes) }
                OptionPage(
                    title = stringResource(R.string.select_status),
                    options = ActiveStatusFilter.entries,
                    label = labels::getValue,
                    isSelected = { it == draft.status },
                    emptyText = stringResource(R.string.no_data_found),
                    searchable = false,
                    onPick = viewModel::chooseStatus,
                    onBack = { viewModel.showFilterPage(EmployeeFilterPage.FORM) },
                )
            }
        }
    }
}
