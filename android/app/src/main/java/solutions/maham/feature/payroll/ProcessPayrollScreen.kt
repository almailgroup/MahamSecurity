package solutions.maham.feature.payroll

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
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
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.model.IncompleteTaskPenalty
import solutions.maham.core.model.MonthlyPayrollSummary
import solutions.maham.core.payroll.IncompleteTaskAmountError
import solutions.maham.core.payroll.IncompleteTaskChoice
import solutions.maham.core.payroll.IncompleteTaskCommentError
import solutions.maham.core.payroll.IncompleteTaskRules
import solutions.maham.core.payroll.PayrollAmountText
import solutions.maham.core.payroll.PayrollRelease
import solutions.maham.core.payroll.PayrollReleaseFailure
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.BottomActionBar
import solutions.maham.designsystem.component.CheckboxRow
import solutions.maham.designsystem.component.ChoiceRow
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.DetailRow
import solutions.maham.designsystem.component.DialogMessage
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.FilterButtons
import solutions.maham.designsystem.component.FilterHeading
import solutions.maham.designsystem.component.KeyActionButton
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamBottomSheet
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamDialog
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.NoticeDialog
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.component.SheetButtons
import solutions.maham.designsystem.component.StackedButtons
import solutions.maham.designsystem.component.TopBarAction
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** "Process Payroll": the month's people, chosen to release their payslips or to email them. */
@Composable
internal fun ProcessPayrollScreen(viewModel: ProcessPayrollViewModel, onBack: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val period = state.period
    MahamScreen(
        title = "${workforceTitle(period.workforce)} - ${monthTitle(period.month)}, ${period.year}",
        onBack = onBack,
        actions = {
            if (state.canUse) {
                TopBarAction(
                    icon = painterResource(R.drawable.ic_filter),
                    label = stringResource(R.string.filter),
                    onClick = viewModel::openTypeFilter,
                    marked = state.employeeType != null,
                )
            }
        },
        bottomBar = { if (state.canUse) ProcessPayrollActions(state, viewModel) },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (!state.canUse) {
            AccessDeniedState(onGoBack = onBack, modifier = area)
            return@MahamScreen
        }
        Column(modifier = area) {
            SearchField(state = viewModel.search, modifier = Modifier.padding(horizontal = Spacing.normal).padding(top = Spacing.small))
            if (state.canSelectAll) {
                CheckboxRow(
                    label = stringResource(R.string.select_all),
                    checked = state.isAllSelected,
                    onCheckedChange = { viewModel.toggleAll() },
                )
            }
            PaginatedList(
                list = state.list,
                onRefresh = viewModel::refresh,
                onLoadMore = viewModel::loadMore,
                onRetry = viewModel::retry,
                modifier = Modifier.fillMaxSize(),
                key = { summary -> summary.id ?: summary.hashCode() },
                contentPadding = PaddingValues(Spacing.normal),
                itemSpacing = Spacing.normal,
                onClearFilters = (viewModel::clearFilterAndSearch).takeIf { state.employeeType != null || viewModel.search.text.isNotEmpty() },
                empty = { EmptyState(title = stringResource(R.string.no_process_payroll), icon = painterResource(R.drawable.ic_pay)) },
            ) { summary ->
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                    ProcessPayrollCard(
                        summary = summary,
                        imageUrl = viewModel.imageUrl(summary.person?.profileImage),
                        isSelected = summary.id in state.selectedIds,
                        onToggle = { viewModel.toggle(summary) },
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                    )
                }
            }
        }
    }
    state.typeSheet?.let { sheet -> EmployeeTypeFilterSheet(sheet, state.employeeType?.id, viewModel) }
    ProcessPayrollPrompts(state, viewModel)
}

@Composable
private fun ProcessPayrollActions(state: ProcessPayrollUiState, viewModel: ProcessPayrollViewModel) {
    BottomActionBar {
        StackedButtons(modifier = Modifier.fillMaxWidth()) {
            KeyActionButton(
                text = stringResource(R.string.release_payslips),
                icon = painterResource(R.drawable.ic_tick),
                onClick = viewModel::startRelease,
                enabled = state.canRelease,
                loading = state.work == ProcessPayrollWork.RELEASE,
            )
            SecondaryButton(
                text = stringResource(R.string.send_payslips_by_email),
                onClick = viewModel::emailPayslips,
                enabled = state.canEmail,
                loading = state.work == ProcessPayrollWork.EMAIL,
                leadingIcon = painterResource(R.drawable.ic_email),
            )
        }
    }
}

/** One person of the month, with a labelled checkbox while there is something left to do for them. */
@Composable
private fun ProcessPayrollCard(
    summary: MonthlyPayrollSummary,
    imageUrl: String?,
    isSelected: Boolean,
    onToggle: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val name = summary.person?.name?.trim().orEmpty()
    val canSelect = PayrollRelease.isSelectable(summary)
    MahamCard(modifier = modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            PayrollPersonHeader(name = name, email = summary.person?.email, imageUrl = imageUrl)
            if (canSelect) {
                val select = stringResource(R.string.select)
                CheckboxRow(
                    label = select,
                    checked = isSelected,
                    onCheckedChange = { onToggle() },
                    // Every card's box says "Select"; the name tells them apart when read aloud.
                    modifier = Modifier.semantics { contentDescription = "$select, $name" },
                    contentPadding = PaddingValues(0.dp),
                )
            }
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)
            Text(stringResource(R.string.employee_details), style = MaterialTheme.typography.titleSmall)
            DetailRow(stringResource(R.string.employee_type), summary.person?.details?.guardType?.title.orDash())
            DetailRow(stringResource(R.string.job_title), stringResource(R.string.security_employee))
            DetailRow(stringResource(R.string.net_salary), summary.salary?.netSalary?.let(PayrollAmountText::rounded) ?: "-")
            DetailRow(stringResource(R.string.payslip_released), yesNo(summary.isReleased))
            DetailRow(stringResource(R.string.email_sent), yesNo(summary.isEmailed))
            if (PayrollRelease.lacksBankDetails(summary)) {
                Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small), verticalAlignment = Alignment.CenterVertically) {
                    Icon(
                        painterResource(R.drawable.ic_warning),
                        contentDescription = null,
                        modifier = Modifier.size(20.dp),
                        tint = MaterialTheme.colorScheme.error,
                    )
                    Text(
                        text = stringResource(R.string.no_bank_details_caps),
                        style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                        color = MaterialTheme.colorScheme.error,
                    )
                }
            }
        }
    }
}

@Composable
private fun yesNo(value: Boolean): String = stringResource(if (value) R.string.yes_label else R.string.no_label)

/** The employee type filter: "All" or one type, applied with the sheet's button. */
@Composable
private fun EmployeeTypeFilterSheet(sheet: EmployeeTypeSheet, appliedId: String?, viewModel: ProcessPayrollViewModel) {
    var draftId by rememberSaveable { mutableStateOf(appliedId) }
    MahamBottomSheet(onDismiss = viewModel::dismissTypeFilter) {
        Column(modifier = Modifier.padding(horizontal = Spacing.normal)) {
            FilterHeading(subtitle = stringResource(R.string.employee_type))
        }
        if (sheet.isLoading) {
            LoadingState(modifier = Modifier.heightIn(min = Sizes.listRowMinHeight * 2))
        } else {
            Column(modifier = Modifier.selectableGroup().padding(vertical = Spacing.small)) {
                ChoiceRow(label = stringResource(R.string.all), selected = draftId == null, onClick = { draftId = null })
                sheet.types.forEach { type ->
                    ChoiceRow(label = type.displayTitle.ifEmpty { "-" }, selected = draftId == type.id, onClick = { draftId = type.id })
                }
            }
        }
        Column(modifier = Modifier.padding(horizontal = Spacing.normal)) {
            FilterButtons(
                canClear = appliedId != null,
                onClear = { viewModel.chooseType(null) },
                onApply = { viewModel.chooseType(sheet.types.firstOrNull { it.id == draftId }) },
            )
        }
    }
}

/** The questions and notices of the release, one at a time. */
@Composable
private fun ProcessPayrollPrompts(state: ProcessPayrollUiState, viewModel: ProcessPayrollViewModel) {
    when (val prompt = state.prompt) {
        null -> Unit
        ProcessPayrollPrompt.ConfirmRelease -> ConfirmationDialog(
            title = stringResource(R.string.release_payslips),
            message = stringResource(R.string.do_you_want_to_release_payslips_for_selected_employees),
            confirmLabel = stringResource(R.string.yes_release),
            onConfirm = viewModel::confirmRelease,
            onDismiss = viewModel::dismissPrompt,
            dismissible = false,
        )
        ProcessPayrollPrompt.RecalculationRequired -> ConfirmationDialog(
            title = stringResource(R.string.warning),
            message = stringResource(R.string.salary_recalculation_required_desc),
            confirmLabel = stringResource(if (state.isCalculating) R.string.calculating else R.string.calculate),
            onConfirm = viewModel::calculateAndRetry,
            onDismiss = viewModel::dismissPrompt,
            confirmLoading = state.isCalculating,
            dismissible = false,
        )
        is ProcessPayrollPrompt.MissingNetWage -> MissingNetWageDialog(prompt.names, onClose = viewModel::dismissPrompt)
        is ProcessPayrollPrompt.PartiallyReleased -> PartialReleaseDialog(prompt.failures, onClose = viewModel::dismissPrompt)
        is ProcessPayrollPrompt.IncompleteTasks -> IncompleteTasksSheet(prompt.form, viewModel)
    }
}

/** "Some salaries were not released": each person with the server's reason. */
@Composable
private fun PartialReleaseDialog(failures: List<PayrollReleaseFailure>, onClose: () -> Unit) {
    NoticeDialog(
        title = stringResource(R.string.some_salaries_were_not_released),
        message = failures.joinToString("\n") { "${it.name}: ${it.reason}" },
        confirmLabel = stringResource(R.string.okay),
        onConfirm = onClose,
    )
}

/** "Update the salary package before running payroll", naming the people on request when there are several. */
@Composable
private fun MissingNetWageDialog(names: List<String>, onClose: () -> Unit) {
    var showsNames by rememberSaveable { mutableStateOf(true) }
    MahamDialog(
        title = stringResource(R.string.update_salary_before_payroll),
        onDismissRequest = {},
        buttons = { PrimaryButton(text = stringResource(R.string.okay), onClick = onClose) },
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            DialogMessage(
                if (names.size == 1) {
                    stringResource(R.string.net_wage_missing_one, names.first())
                } else {
                    stringResource(R.string.net_wage_missing_many, names.size.toString())
                },
            )
            if (names.size > 1) {
                SecondaryButton(
                    text = stringResource(if (showsNames) R.string.hide_employees else R.string.view_employees),
                    onClick = { showsNames = !showsNames },
                    modifier = Modifier.fillMaxWidth(),
                    leadingIcon = painterResource(R.drawable.ic_eye),
                )
                if (showsNames) {
                    names.forEach { name -> Text(name, style = MaterialTheme.typography.bodyLarge) }
                }
            }
        }
    }
}

/**
 * "Incomplete Task Penalties": a decision on each incomplete task day of the people being paid.
 * Once saved the sheet closes, and only when it has left the screen is the release asked for.
 */
@Composable
private fun IncompleteTasksSheet(form: IncompleteTaskForm, viewModel: ProcessPayrollViewModel) {
    val choices by form.state.collectAsStateWithLifecycle()
    val listState = rememberLazyListState()
    val scope = rememberCoroutineScope()
    val formats = rememberPayrollFormats(form.zone)
    DisposableEffect(form) { onDispose { viewModel.decisionsClosed() } }
    MahamBottomSheet(
        onDismiss = { if (!choices.isSubmitting) viewModel.dismissPrompt() },
        title = stringResource(R.string.incomplete_task_penalties_title),
        scrollsContent = false,
    ) {
        LazyColumn(
            modifier = Modifier.weight(1f, fill = false),
            state = listState,
            contentPadding = PaddingValues(horizontal = Spacing.normal),
            verticalArrangement = Arrangement.spacedBy(Spacing.normal),
        ) {
            item(key = "intro") {
                Column(verticalArrangement = Arrangement.spacedBy(Spacing.small)) {
                    Text(
                        stringResource(R.string.incomplete_task_penalties_description),
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    Text(
                        stringResource(
                            R.string.incomplete_tasks_pending_count,
                            form.tasks.size.toString(),
                            form.pendingCount(choices).toString(),
                        ),
                        style = MaterialTheme.typography.titleSmall,
                    )
                }
            }
            itemsIndexed(form.tasks, key = { index, task -> task.id ?: "task-$index" }) { _, task ->
                IncompleteTaskCard(
                    task = task,
                    form = form,
                    choice = choices.choices[task.id],
                    showsErrors = choices.hasTried,
                    startDay = formats.instant(task.startDate, "dd MMM yyyy"),
                )
            }
        }
        SheetButtons {
            KeyActionButton(
                text = stringResource(R.string.save_and_continue_release_button_label),
                icon = painterResource(R.drawable.ic_tick),
                onClick = {
                    viewModel.submitDecisions(form)
                    // The intro is the list's first row.
                    form.firstInvalidIndex()?.let { index -> scope.launch { listState.animateScrollToItem(index + 1) } }
                },
                loading = choices.isSubmitting,
            )
            SecondaryButton(
                text = stringResource(R.string.cancel),
                onClick = viewModel::dismissPrompt,
                enabled = !choices.isSubmitting,
                leadingIcon = painterResource(R.drawable.ic_close_circle),
            )
        }
    }
}

@Composable
private fun IncompleteTaskCard(
    task: IncompleteTaskPenalty,
    form: IncompleteTaskForm,
    choice: IncompleteTaskChoice?,
    showsErrors: Boolean,
    startDay: String,
) {
    MahamCard(modifier = Modifier.fillMaxWidth()) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            Column(verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
                Text(task.personName.orDash(), style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.SemiBold))
                task.taskTitle?.takeIf { it.isNotBlank() }?.let { Text(it, style = MaterialTheme.typography.bodyLarge) }
                if (startDay.isNotEmpty()) {
                    Text(startDay, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
            Column(modifier = Modifier.selectableGroup()) {
                ChoiceRow(
                    label = stringResource(R.string.apply_penalty_button_label),
                    selected = choice == IncompleteTaskChoice.APPLY,
                    onClick = { form.choose(task, IncompleteTaskChoice.APPLY) },
                    contentPadding = PaddingValues(0.dp),
                )
                ChoiceRow(
                    label = stringResource(R.string.do_not_apply_penalty_button_label),
                    selected = choice == IncompleteTaskChoice.SKIP,
                    onClick = { form.choose(task, IncompleteTaskChoice.SKIP) },
                    contentPadding = PaddingValues(0.dp),
                )
            }
            when (choice) {
                null -> if (showsErrors) {
                    Text(
                        stringResource(R.string.penalty_please_choose_apply_or_skip),
                        style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                        color = MaterialTheme.colorScheme.error,
                    )
                }
                IncompleteTaskChoice.SKIP -> Text(
                    stringResource(R.string.penalty_skipped_notice),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                IncompleteTaskChoice.APPLY -> {
                    val amount = form.amount(task)
                    val comment = form.comment(task)
                    MahamTextField(
                        state = amount,
                        label = "${stringResource(R.string.penalty_amount_label)} *",
                        error = if (showsErrors) amountMessage(IncompleteTaskRules.amountError(amount.text.toString())) else null,
                        inputTransformation = remember { DecimalInput() },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                    )
                    MahamTextField(
                        state = comment,
                        label = "${stringResource(R.string.penalty_comments)} *",
                        error = if (showsErrors) commentMessage(IncompleteTaskRules.commentError(comment.text.toString())) else null,
                        lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 2, maxHeightInLines = 5),
                    )
                }
            }
        }
    }
}

@Composable
private fun amountMessage(error: IncompleteTaskAmountError?): String? = when (error) {
    null -> null
    IncompleteTaskAmountError.REQUIRED -> stringResource(R.string.penalty_please_enter_amount)
    IncompleteTaskAmountError.INVALID -> stringResource(R.string.penalty_enter_valid_amount)
    IncompleteTaskAmountError.OUT_OF_RANGE -> stringResource(R.string.penalty_amount_range_error)
}

@Composable
private fun commentMessage(error: IncompleteTaskCommentError?): String? = when (error) {
    null -> null
    IncompleteTaskCommentError.REQUIRED -> stringResource(R.string.penalty_please_enter_comments)
    IncompleteTaskCommentError.TOO_SHORT -> stringResource(R.string.penalty_comments_min_length)
}
