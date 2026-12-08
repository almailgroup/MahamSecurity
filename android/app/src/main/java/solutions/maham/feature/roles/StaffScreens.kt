package solutions.maham.feature.roles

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
import androidx.compose.foundation.verticalScroll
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
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.employee.EmployeeRules
import solutions.maham.core.role.StaffAction
import solutions.maham.core.role.StaffMember
import solutions.maham.core.validation.EmailError
import solutions.maham.core.validation.MobileError
import solutions.maham.core.validation.NameError
import solutions.maham.core.validation.NewPasswordError
import solutions.maham.core.validation.ValidationError
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.AddButtonBar
import solutions.maham.designsystem.component.Avatar
import solutions.maham.designsystem.component.ButtonRow
import solutions.maham.designsystem.component.ButtonSize
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.CountryCodeButton
import solutions.maham.designsystem.component.CountryPickerSheet
import solutions.maham.designsystem.component.DigitsOnly
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.FilterButton
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamPasswordField
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.OptionPage
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.text.leftToRight
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing
import solutions.maham.feature.auth.messageRes
import solutions.maham.feature.complaints.FormSubmitBar
import solutions.maham.feature.employees.ActiveStatusChip
import solutions.maham.feature.employees.ActiveStatusFilterSheet
import solutions.maham.feature.employees.IconLine
import solutions.maham.feature.employees.PasswordGateDialogs
import solutions.maham.feature.employees.PasswordTarget
import solutions.maham.feature.employees.filled
import solutions.maham.feature.employees.requiredLabel

/** "Member List". */
@Composable
internal fun StaffListScreen(
    viewModel: StaffListViewModel,
    onBack: () -> Unit,
    onOpenForm: (StaffMember?) -> Unit,
    onOpenTwoFactorSetup: () -> Unit,
    onOpenPasswordReset: (PasswordTarget) -> Unit,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val openForm by rememberUpdatedState(onOpenForm)
    val openTwoFactorSetup by rememberUpdatedState(onOpenTwoFactorSetup)
    val openPasswordReset by rememberUpdatedState(onOpenPasswordReset)
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                is StaffListEvent.OpenForm -> openForm(event.member)
                StaffListEvent.OpenTwoFactorSetup -> openTwoFactorSetup()
                is StaffListEvent.OpenPasswordReset -> openPasswordReset(event.target)
            }
        }
    }
    MahamScreen(
        title = stringResource(R.string.supervisors_list),
        onBack = onBack,
        bottomBar = {
            if (state.canView && state.canAdd) AddButtonBar(text = stringResource(R.string.add_supervisor), onClick = viewModel::add)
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
                horizontalArrangement = Arrangement.spacedBy(Spacing.betweenButtons),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                SearchField(state = viewModel.search, modifier = Modifier.weight(1f))
                FilterButton(isApplied = state.isFilterApplied, onClick = viewModel::openStatusFilter)
            }
            PaginatedList(
                list = state.list,
                onRefresh = viewModel::refresh,
                onLoadMore = viewModel::loadMore,
                onRetry = viewModel::retry,
                modifier = Modifier.fillMaxSize(),
                key = { member -> member.id ?: member.hashCode() },
                contentPadding = PaddingValues(Spacing.normal),
                itemSpacing = Spacing.normal,
                onClearFilters = (viewModel::clearFilterAndSearch).takeIf { state.isFilterApplied || viewModel.search.text.isNotEmpty() },
                empty = {
                    EmptyState(
                        title = stringResource(R.string.no_supervisor_list_found),
                        icon = painterResource(R.drawable.ic_multi_person),
                    )
                },
            ) { member ->
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                    StaffCard(
                        member = member,
                        actions = state.actions(member),
                        busy = state.busyMemberId == member.id,
                        imageUrl = viewModel.pictureUrl(member.profileImage),
                        onAction = { viewModel.act(member, it) },
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                    )
                }
            }
        }
    }
    state.statusDraft?.let { draft ->
        ActiveStatusFilterSheet(
            subtitle = stringResource(R.string.supervisors_list),
            draft = draft,
            canClear = state.isFilterApplied,
            onChoose = viewModel::chooseStatus,
            onDismiss = viewModel::dismissStatusFilter,
            onClear = viewModel::clearStatusFilter,
            onApply = viewModel::applyStatusFilter,
        )
    }
    state.question?.let { StaffQuestionDialog(it, isBusy = state.busyMemberId != null, viewModel = viewModel) }
    PasswordGateDialogs(
        state = state.password,
        code = viewModel.passwordCode,
        onVerify = viewModel::verifyCode,
        onIncomplete = viewModel::showPasswordCodeError,
        onCancel = viewModel::cancelPasswordChange,
        onOpenTwoFactorSetup = viewModel::openTwoFactorSetup,
    )
}

/** One account, as the Flutter card shows it: picture, name and status, number, email and role, then the actions. */
@Composable
private fun StaffCard(
    member: StaffMember,
    actions: List<StaffAction>,
    busy: Boolean,
    imageUrl: String?,
    onAction: (StaffAction) -> Unit,
    modifier: Modifier = Modifier,
) {
    val active = member.isActiveMember
    MahamCard(modifier = modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.medium), verticalAlignment = Alignment.CenterVertically) {
                Avatar(name = member.name, imageUrl = imageUrl)
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                    Text(member.name.filled() ?: "-", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.SemiBold)
                    ActiveStatusChip(active = active)
                }
                if (busy) CircularProgressIndicator(modifier = Modifier.size(24.dp), strokeWidth = 2.dp)
            }
            member.mobile.filled()?.let { IconLine(R.drawable.ic_support, it.leftToRight()) }
            member.email.filled()?.let { IconLine(R.drawable.ic_email, it) }
            member.role?.roleName.filled()?.let { IconLine(R.drawable.ic_privacy_policy, it) }
            if (actions.isNotEmpty()) {
                HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
                val safe = actions - StaffAction.DELETE
                if (safe.isNotEmpty()) {
                    ButtonRow {
                        safe.forEach { action ->
                            val (label, icon) = when (action) {
                                StaffAction.TOGGLE_STATUS -> stringResource(if (active) R.string.in_active else R.string.active) to null
                                StaffAction.EDIT -> stringResource(R.string.edit) to R.drawable.ic_edit
                                StaffAction.CHANGE_PASSWORD -> stringResource(R.string.change_password) to R.drawable.ic_security
                                StaffAction.DELETE -> stringResource(R.string.delete) to R.drawable.ic_delete
                            }
                            SecondaryButton(text = label, onClick = { onAction(action) }, enabled = !busy, leadingIcon = icon?.let { painterResource(it) })
                        }
                    }
                }
                // Delete stands apart from the safe actions, in the error colour, as a compact action
                // of its own; it asks first.
                if (StaffAction.DELETE in actions) {
                    SecondaryButton(
                        text = stringResource(R.string.delete),
                        onClick = { onAction(StaffAction.DELETE) },
                        enabled = !busy,
                        destructive = true,
                        leadingIcon = painterResource(R.drawable.ic_delete),
                        modifier = Modifier.fillMaxWidth().padding(top = Spacing.medium),
                        size = ButtonSize.COMPACT,
                    )
                }
            }
        }
    }
}

@Composable
private fun StaffQuestionDialog(question: StaffQuestion, isBusy: Boolean, viewModel: StaffListViewModel) {
    when (question.action) {
        StaffAction.TOGGLE_STATUS -> {
            val active = question.member.isActiveMember
            ConfirmationDialog(
                title = stringResource(if (active) R.string.inactive_supervisor else R.string.active_supervisor),
                message = stringResource(
                    R.string.active_inactive_employee_desc,
                    stringResource(if (active) R.string.in_active_this_supervisor else R.string.active_this_supervisor),
                ),
                confirmLabel = stringResource(if (active) R.string.in_active else R.string.active),
                onConfirm = viewModel::confirmQuestion,
                onDismiss = viewModel::dismissQuestion,
                destructive = active,
                confirmLoading = isBusy,
            )
        }
        StaffAction.DELETE -> ConfirmationDialog(
            title = stringResource(R.string.delete),
            message = stringResource(R.string.delete_desc),
            confirmLabel = stringResource(R.string.delete),
            onConfirm = viewModel::confirmQuestion,
            onDismiss = viewModel::dismissQuestion,
            destructive = true,
            confirmLoading = isBusy,
        )
        StaffAction.EDIT, StaffAction.CHANGE_PASSWORD -> Unit
    }
}

/** "Add Member" and "Edit Member". */
@Composable
internal fun StaffFormScreen(viewModel: StaffFormViewModel, onBack: () -> Unit, onSaved: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val saved by rememberUpdatedState(onSaved)
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                StaffFormEvent.Saved -> saved()
            }
        }
    }
    MahamScreen(
        title = stringResource(if (state.isEditing) R.string.edit_supervisor else R.string.add_supervisor),
        onBack = onBack,
        bottomBar = {
            if (state.canUse && state.isLoaded) {
                FormSubmitBar(
                    text = stringResource(if (state.isEditing) R.string.update else R.string.create),
                    enabled = state.canSave,
                    loading = state.isSaving,
                    onClick = viewModel::save,
                    onIncomplete = (viewModel::showAllErrors).takeIf { state.canAskForMissing },
                )
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        val error = state.loadError
        when {
            !state.canUse -> AccessDeniedState(onGoBack = onBack, modifier = area)
            state.isLoaded -> Box(modifier = area.verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
                Column(
                    modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
                    verticalArrangement = Arrangement.spacedBy(Spacing.medium),
                ) {
                    StaffFields(state, viewModel)
                }
            }
            error != null && !state.loading -> ErrorState(error = error, onRetry = viewModel::load, modifier = area)
            else -> LoadingState(modifier = area)
        }
    }
    if (state.isPickingCountry) CountryPickerSheet(onSelect = viewModel::chooseCountry, onDismiss = viewModel::dismissPicker)
    if (state.isPickingRole) {
        MahamBottomSheet(onDismiss = viewModel::dismissPicker, scrollsContent = false) {
            OptionPage(
                title = stringResource(R.string.role),
                options = state.roles,
                label = { it.roleName.filled() ?: "-" },
                isSelected = { it.id == state.roleId },
                emptyText = stringResource(R.string.no_role_list_found),
                searchable = state.roles.size > SEARCHABLE_ROLE_COUNT,
                onPick = viewModel::chooseRole,
                onBack = viewModel::dismissPicker,
            )
        }
    }
}

/** A role list longer than this gets a search field. */
private const val SEARCHABLE_ROLE_COUNT = 8

@Composable
private fun StaffFields(state: StaffFormUiState, viewModel: StaffFormViewModel) {
    MahamTextField(
        state = viewModel.input(StaffField.NAME),
        label = requiredLabel(stringResource(R.string.full_name)),
        placeholder = stringResource(R.string.enter_first_name),
        error = state.errors[StaffField.NAME]?.let { stringResource(it.staffMessageRes) },
        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words),
    )
    MahamTextField(
        state = viewModel.input(StaffField.EMAIL),
        label = requiredLabel(stringResource(R.string.email_address)),
        placeholder = stringResource(R.string.enter_your_email_address),
        error = state.errors[StaffField.EMAIL]?.let { stringResource(it.staffMessageRes) },
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
        textDirection = TextDirection.Ltr,
    )
    MahamTextField(
        state = viewModel.input(StaffField.MOBILE),
        label = requiredLabel(stringResource(R.string.mobile_number)),
        placeholder = stringResource(R.string.enter_mobile_number),
        error = state.errors[StaffField.MOBILE]?.let { stringResource(it.staffMessageRes) },
        leadingIcon = { CountryCodeButton(country = state.mobileCountry, onClick = viewModel::openCountryPicker) },
        inputTransformation = DigitsOnly,
        maxLength = EmployeeRules.MOBILE_LIMIT,
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
        textDirection = TextDirection.Ltr,
    )
    if (!state.isEditing) {
        MahamPasswordField(
            state = viewModel.input(StaffField.PASSWORD),
            label = requiredLabel(stringResource(R.string.password)),
            placeholder = stringResource(R.string.enter_password),
            error = state.errors[StaffField.PASSWORD]?.let { stringResource(it.staffMessageRes) },
        )
    }
    PickerField(
        label = requiredLabel(stringResource(R.string.role)),
        value = state.roleTitle,
        onClick = viewModel::openRolePicker,
        onClear = null,
        error = stringResource(R.string.role_is_required).takeIf { state.roleMissing },
    )
    if (state.roles.isEmpty()) {
        Text(stringResource(R.string.no_role_list_found), style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

/** The message under a field of the staff form, in the words of the Flutter inputs. */
private val ValidationError.staffMessageRes: Int
    get() = when (this) {
        NameError.REQUIRED -> R.string.error_extra_input_required
        NameError.INVALID_FORMAT -> R.string.error_invalid_full_name
        EmailError.REQUIRED -> R.string.error_email_address_required
        EmailError.INVALID_FORMAT -> R.string.error_email_address_invalid_format
        MobileError.REQUIRED -> R.string.please_enter_mobile_number
        MobileError.INVALID_FORMAT -> R.string.error_mobile_invalid_format
        is NewPasswordError -> messageRes
        else -> R.string.please_enter_a_valid_input
    }
