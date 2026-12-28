package solutions.maham.feature.payroll

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.border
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
import androidx.compose.foundation.lazy.LazyListScope
import androidx.compose.foundation.lazy.LazyListState
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.model.PayrollPerson
import solutions.maham.core.payroll.PayrollAmountText
import solutions.maham.core.payroll.PayrollBankField
import solutions.maham.core.payroll.PayrollBankFieldError
import solutions.maham.core.payroll.PayrollBonusRules
import solutions.maham.core.task.TaskWorkforce
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.BottomActionBar
import solutions.maham.designsystem.component.CheckboxRow
import solutions.maham.designsystem.component.DetailRow
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.KeyActionButton
import solutions.maham.designsystem.component.LocalFormErrorFields
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.SearchField
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.component.StackedButtons
import solutions.maham.designsystem.component.StatusChip
import solutions.maham.designsystem.component.StatusTone
import solutions.maham.designsystem.component.clearAction
import solutions.maham.designsystem.theme.IconSizes
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** "Bank Details" of a payroll month. */
@Composable
internal fun PayrollBankDetailsScreen(viewModel: PayrollBankDetailsViewModel, onBack: () -> Unit) {
    val checked by viewModel.checkedIds.collectAsStateWithLifecycle()
    PayrollPeopleEditor(
        viewModel = viewModel,
        title = stringResource(R.string.bank_details),
        emptyTitle = stringResource(R.string.no_bank_details),
        onBack = onBack,
        onSave = viewModel::save,
    ) { person, isSelected ->
        val draft = viewModel.draft(person)
        val showsErrors = person.id in checked
        PayrollBankField.entries.forEach { field ->
            val state = if (isSelected && draft != null) {
                draft.fields.getValue(field)
            } else {
                val saved = savedBankText(person, field)
                remember(person.id, saved) { TextFieldState(saved) }
            }
            MahamTextField(
                state = state,
                label = stringResource(field.title),
                placeholder = stringResource(field.hint),
                error = if (showsErrors && isSelected) bankFieldMessage(field, field.error(state.text.toString())) else null,
                enabled = isSelected,
                inputTransformation = remember(field) { BankFieldInput(field) },
                keyboardOptions = KeyboardOptions(
                    capitalization = if (field == PayrollBankField.SWIFT_CODE) KeyboardCapitalization.Characters else KeyboardCapitalization.Words,
                    autoCorrectEnabled = false,
                    keyboardType = KeyboardType.Ascii,
                ),
                textDirection = TextDirection.Ltr,
            )
        }
    }
}

/** "Bonus and Penalty Deductions" of a payroll month. */
@Composable
internal fun PayrollBonusesScreen(viewModel: PayrollBonusesViewModel, onBack: () -> Unit) {
    val bonus by viewModel.bonusState.collectAsStateWithLifecycle()
    val issues = viewModel.openIssues(bonus.issues)
    PayrollPeopleEditor(
        viewModel = viewModel,
        title = stringResource(R.string.bonus_and_penalty_deductions),
        emptyTitle = stringResource(R.string.no_bonus_details),
        onBack = onBack,
        onSave = viewModel::save,
        highlightedId = bonus.highlightedId,
        headerCount = if (issues.isEmpty()) 1 else 2,
        header = {
            item(key = "hint") {
                Text(
                    stringResource(R.string.net_pay_hint),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
            if (issues.isNotEmpty()) {
                item(key = "issues") {
                    BonusIssuesBanner(issues = issues, onFocus = viewModel::focus, onDismiss = viewModel::dismissIssues)
                }
            }
        },
    ) { person, isSelected ->
        val draft = viewModel.draft(person)
        val bonusState = if (isSelected && draft != null) {
            draft.bonus
        } else {
            val saved = PayrollAmountText.editable(person.salary?.bonus)
            remember(person.id, saved) { TextFieldState(saved) }
        }
        val noteState = if (isSelected && draft != null) {
            draft.note
        } else {
            val saved = person.salary?.bonusNote.orEmpty()
            remember(person.id, saved) { TextFieldState(saved) }
        }
        MahamTextField(
            state = bonusState,
            label = stringResource(R.string.bonus),
            placeholder = stringResource(R.string.enter_bonus),
            enabled = isSelected,
            inputTransformation = BonusInput,
            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
            textDirection = TextDirection.Ltr,
        )
        MahamTextField(
            state = noteState,
            label = stringResource(R.string.bonus_note),
            placeholder = stringResource(R.string.enter_bonus_note),
            error = if (person.id in bonus.noteErrorIds && viewModel.showsNoteError(person)) stringResource(R.string.bonus_note_required) else null,
            enabled = isSelected,
            lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 2, maxHeightInLines = 5),
            maxLength = PayrollBonusRules.NOTE_MAX_LENGTH,
            keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
        )
        DetailRow(stringResource(R.string.penalty_deduction), kwd(PayrollAmountText.decimal(person.salary?.penaltyDeductions ?: 0.0)))
        val netPay = PayrollBonusRules.netPay(person.salary, PayrollAmountText.parse(bonusState.text.toString()))
        Row(
            modifier = Modifier.fillMaxWidth().semantics(mergeDescendants = true) {},
            horizontalArrangement = Arrangement.spacedBy(Spacing.small),
        ) {
            Text(
                stringResource(R.string.net_pay),
                modifier = Modifier.weight(1f),
                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.SemiBold),
            )
            Text(
                kwd(PayrollAmountText.decimal(netPay)),
                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.SemiBold),
                color = MaterialTheme.colorScheme.primary,
            )
        }
    }
}

/**
 * The month's people, searched, with a card each: a labelled box to choose a person whose
 * payslip is not released, and their [fields], which only a chosen person can type in.
 * "Save" appears once someone is chosen.
 *
 * @param headerCount the rows [header] adds before the people, to scroll to a person's row.
 */
@Composable
private fun <D> PayrollPeopleEditor(
    viewModel: PayrollPeopleEditorViewModel<D>,
    title: String,
    emptyTitle: String,
    onBack: () -> Unit,
    onSave: () -> Unit,
    highlightedId: String? = null,
    headerCount: Int = 0,
    header: (LazyListScope.() -> Unit)? = null,
    fields: @Composable (person: PayrollPerson, isSelected: Boolean) -> Unit,
) {
    val state by viewModel.people.collectAsStateWithLifecycle()
    val listState = rememberLazyListState()
    ScrollToRequestedRows(viewModel, state.list.items, headerCount, listState)
    MahamScreen(
        title = title,
        onBack = onBack,
        bottomBar = {
            if (state.canUse && state.selectedIds.isNotEmpty()) {
                BottomActionBar {
                    // The rows are a lazy list, so the view model brings the first wrong row into
                    // view itself; the form's own scroll would only find the rows on screen.
                    CompositionLocalProvider(LocalFormErrorFields provides null) {
                        KeyActionButton(
                            text = stringResource(R.string.save),
                            icon = painterResource(R.drawable.ic_tick),
                            onClick = onSave,
                            enabled = state.canSave && !viewModel.hasMistakes,
                            loading = state.isSaving,
                            onIncomplete = viewModel::showMistakes,
                        )
                    }
                }
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        if (!state.canUse) {
            AccessDeniedState(onGoBack = onBack, modifier = area)
            return@MahamScreen
        }
        Column(modifier = area) {
            SearchField(state = viewModel.search, modifier = Modifier.padding(horizontal = Spacing.normal).padding(top = Spacing.small))
            if (state.canSelectAll) {
                CheckboxRow(label = stringResource(R.string.select_all), checked = state.isAllSelected, onCheckedChange = { viewModel.toggleAll() })
            }
            PaginatedList(
                list = state.list,
                onRefresh = viewModel::refresh,
                onLoadMore = viewModel::loadMore,
                onRetry = viewModel::retry,
                modifier = Modifier.fillMaxSize(),
                key = { person -> person.id ?: person.hashCode() },
                contentPadding = PaddingValues(Spacing.normal),
                itemSpacing = Spacing.normal,
                listState = listState,
                header = header,
                onClearFilters = viewModel.search.clearAction(),
                empty = {
                    EmptyState(
                        title = emptyTitle,
                        message = stringResource(R.string.no_bank_bonus_details_desc),
                        icon = painterResource(R.drawable.ic_pay),
                    )
                },
            ) { person ->
                val isSelected = person.id in state.selectedIds
                Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
                    PayrollEditorCard(
                        person = person,
                        imageUrl = viewModel.imageUrl(person.profileImage),
                        isSelected = isSelected,
                        isHighlighted = person.id != null && person.id == highlightedId,
                        onToggle = { viewModel.toggle(person) },
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                    ) {
                        fields(person, isSelected)
                    }
                }
            }
        }
    }
}

@Composable
private fun <D> ScrollToRequestedRows(
    viewModel: PayrollPeopleEditorViewModel<D>,
    items: List<PayrollPerson>,
    headerCount: Int,
    listState: LazyListState,
) {
    val rows by rememberUpdatedState(items)
    val offset by rememberUpdatedState(headerCount)
    LaunchedEffect(viewModel) {
        viewModel.scrollRequests.collect { id ->
            val index = rows.indexOfFirst { it.id == id }
            if (index >= 0) listState.animateScrollToItem(index + offset)
        }
    }
}

@Composable
private fun PayrollEditorCard(
    person: PayrollPerson,
    imageUrl: String?,
    isSelected: Boolean,
    isHighlighted: Boolean,
    onToggle: () -> Unit,
    modifier: Modifier = Modifier,
    fields: @Composable () -> Unit,
) {
    val name = person.name?.trim().orEmpty()
    val highlight = if (isHighlighted) {
        Modifier.border(BorderStroke(2.dp, MaterialTheme.colorScheme.error), MaterialTheme.shapes.medium)
    } else {
        Modifier
    }
    MahamCard(modifier = modifier.fillMaxWidth().then(highlight)) {
        Column(verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            Column(
                modifier = Modifier.alpha(if (person.isPayslipReleased) RELEASED_ALPHA else 1f),
                verticalArrangement = Arrangement.spacedBy(Spacing.xSmall),
            ) {
                PayrollPersonHeader(name = name, email = person.email, imageUrl = imageUrl)
                TaskWorkforce.of(person.userType ?: -1)?.let { workforce ->
                    Text(personTitle(workforce), style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
            if (person.isPayslipReleased) {
                StatusChip(label = stringResource(R.string.payslip_released), tone = StatusTone.NEUTRAL)
            } else {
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
            fields()
        }
    }
}

private const val RELEASED_ALPHA = 0.6f

/** The people whose bonus has no note, each a full-size button that brings their row into view. */
@Composable
private fun BonusIssuesBanner(issues: List<PayrollBonusIssue>, onFocus: (PayrollBonusIssue) -> Unit, onDismiss: () -> Unit) {
    val error = MaterialTheme.colorScheme.error
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.medium,
        color = MaterialTheme.colorScheme.errorContainer,
        contentColor = MaterialTheme.colorScheme.onErrorContainer,
        border = BorderStroke(1.dp, error),
    ) {
        Column(modifier = Modifier.padding(Spacing.medium), verticalArrangement = Arrangement.spacedBy(Spacing.medium)) {
            Row(horizontalArrangement = Arrangement.spacedBy(Spacing.small)) {
                Icon(painterResource(R.drawable.ic_warning), contentDescription = null, modifier = Modifier.size(IconSizes.listLeading))
                Text(
                    stringResource(R.string.bonus_note_issues_summary, issues.size.toString()),
                    style = MaterialTheme.typography.titleSmall.copy(fontWeight = FontWeight.SemiBold),
                )
            }
            StackedButtons(modifier = Modifier.fillMaxWidth()) {
                issues.forEach { issue ->
                    SecondaryButton(text = issue.name, onClick = { onFocus(issue) }, leadingIcon = painterResource(R.drawable.ic_arrow_right))
                }
                SecondaryButton(
                    text = stringResource(R.string.bonus_note_issues_dismiss),
                    onClick = onDismiss,
                    leadingIcon = painterResource(R.drawable.ic_close_circle),
                )
            }
        }
    }
}

private fun savedBankText(person: PayrollPerson, field: PayrollBankField): String = when (field) {
    PayrollBankField.ACCOUNT_HOLDER_NAME -> person.bank?.accountHolderName
    PayrollBankField.ACCOUNT_NUMBER -> person.bank?.accountNumber
    PayrollBankField.BANK_NAME -> person.bank?.bankName
    PayrollBankField.SWIFT_CODE -> person.bank?.swiftCode
}.orEmpty()

private val PayrollBankField.title: Int
    get() = when (this) {
        PayrollBankField.ACCOUNT_HOLDER_NAME -> R.string.account_holder_name
        PayrollBankField.ACCOUNT_NUMBER -> R.string.account_number
        PayrollBankField.BANK_NAME -> R.string.bank_name
        PayrollBankField.SWIFT_CODE -> R.string.swift_code
    }

private val PayrollBankField.hint: Int
    get() = when (this) {
        PayrollBankField.ACCOUNT_HOLDER_NAME -> R.string.enter_account_holder_name
        PayrollBankField.ACCOUNT_NUMBER -> R.string.enter_account_number
        PayrollBankField.BANK_NAME -> R.string.enter_bank_name
        PayrollBankField.SWIFT_CODE -> R.string.enter_swift_code
    }

@Composable
private fun bankFieldMessage(field: PayrollBankField, error: PayrollBankFieldError?): String? {
    val id = when (error) {
        null -> return null
        PayrollBankFieldError.REQUIRED -> when (field) {
            PayrollBankField.ACCOUNT_HOLDER_NAME -> R.string.please_enter_account_holder_name
            PayrollBankField.ACCOUNT_NUMBER -> R.string.please_enter_bank_account_number
            PayrollBankField.BANK_NAME -> R.string.please_enter_bank_name
            PayrollBankField.SWIFT_CODE -> R.string.please_enter_swift_code
        }
        PayrollBankFieldError.TOO_SHORT -> when (field) {
            PayrollBankField.ACCOUNT_HOLDER_NAME -> R.string.account_holder_name_min
            PayrollBankField.ACCOUNT_NUMBER -> R.string.account_number_min
            PayrollBankField.BANK_NAME -> R.string.bank_name_min
            PayrollBankField.SWIFT_CODE -> R.string.swift_code_min
        }
        PayrollBankFieldError.TOO_LONG -> when (field) {
            PayrollBankField.ACCOUNT_HOLDER_NAME -> R.string.account_holder_name_max
            PayrollBankField.ACCOUNT_NUMBER -> R.string.account_number_max
            PayrollBankField.BANK_NAME -> R.string.bank_name_max
            PayrollBankField.SWIFT_CODE -> R.string.swift_code_max
        }
        PayrollBankFieldError.NOT_A_NAME -> R.string.name_only_letters
    }
    return stringResource(id)
}
