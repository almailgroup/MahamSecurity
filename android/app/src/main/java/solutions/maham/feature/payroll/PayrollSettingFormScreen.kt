package solutions.maham.feature.payroll

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextDirection
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.payroll.PayrollSettingField
import solutions.maham.core.payroll.PayrollSettingForm

import solutions.maham.core.time.CompanyTime
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.BottomActionBar
import solutions.maham.designsystem.component.DigitsOnly
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.KeyActionButton
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.text.message
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** "Edit Payroll": the person, the effective month, the wages and the bank account. */
@Composable
internal fun PayrollSettingFormScreen(viewModel: PayrollSettingFormViewModel, onBack: () -> Unit) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    LaunchedEffect(viewModel) {
        viewModel.events.collect { event ->
            when (event) {
                PayrollSettingFormEvent.Saved -> onBack()
            }
        }
    }
    val formats = rememberPayrollFormats(CompanyTime.zoneOf(null))
    val setting = state.setting
    MahamScreen(
        title = stringResource(R.string.edit_payroll),
        onBack = onBack,
        bottomBar = {
            if (state.canUse && setting != null) {
                BottomActionBar {
                    KeyActionButton(
                        text = stringResource(R.string.update),
                        icon = painterResource(R.drawable.ic_tick),
                        onClick = viewModel::save,
                        enabled = state.canSave,
                        loading = state.isSaving,
                        onIncomplete = (viewModel::showAllErrors).takeIf { state.canAskForMissing },
                    )
                }
            }
        },
    ) { padding ->
        val area = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)
        when {
            !state.canUse -> AccessDeniedState(onGoBack = onBack, modifier = area)
            setting == null -> EmptyState(
                title = stringResource(R.string.no_data_found),
                modifier = area,
                icon = painterResource(R.drawable.ic_pay),
                action = { PrimaryButton(text = stringResource(R.string.go_back), onClick = onBack) },
            )
            else -> Box(modifier = area.imePadding().verticalScroll(rememberScrollState()), contentAlignment = Alignment.TopCenter) {
                Column(
                    modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.normal),
                    verticalArrangement = Arrangement.spacedBy(Spacing.medium),
                ) {
                    MahamTextField(
                        state = rememberTextFieldState(setting.person?.name?.trim().orEmpty()),
                        label = personTitle(state.workforce),
                        readOnly = true,
                    )
                    PickerField(
                        label = stringResource(R.string.effective_date),
                        value = state.effectiveMonth?.let { formats.month(it, "MMM yyyy") },
                        onClick = viewModel::openMonthPicker,
                        onClear = null,
                        iconRes = R.drawable.ic_calendar,
                        error = stringResource(R.string.please_select_date).takeIf { state.monthMissing },
                    )
                    PayrollSettingField.entries.forEach { field -> SettingField(field, state, viewModel) }
                }
            }
        }
    }
    if (state.showsMonthPicker) {
        MonthPickerSheet(
            title = stringResource(R.string.select_effective_date),
            years = viewModel.years(),
            initial = state.pickerStart,
            monthsOf = viewModel::monthsOf,
            onPick = viewModel::selectEffectiveMonth,
            onDismiss = viewModel::dismissMonthPicker,
        )
    }
}

@Composable
private fun SettingField(field: PayrollSettingField, state: PayrollSettingFormUiState, viewModel: PayrollSettingFormViewModel) {
    val (title, hint) = when (field) {
        PayrollSettingField.BASIC_WAGE -> R.string.basic_wage_title to R.string.please_enter_basic_wage
        PayrollSettingField.GROSS_WAGE -> R.string.gross_wage_title to R.string.please_enter_gross_wage
        PayrollSettingField.NET_WAGE -> R.string.net_wage_title to R.string.please_enter_net_wage
        PayrollSettingField.ACCOUNT_NUMBER -> R.string.bank_account_number to R.string.please_enter_bank_account_number
        PayrollSettingField.ACCOUNT_HOLDER_NAME -> R.string.bank_account_holder_name to R.string.please_enter_account_holder_name
        PayrollSettingField.BANK_NAME -> R.string.bank_name_title to R.string.please_enter_bank_name
        PayrollSettingField.SWIFT_CODE -> R.string.swift_code to R.string.please_enter_swift_code
    }
    val isNumber = field.isWage || field == PayrollSettingField.ACCOUNT_NUMBER
    MahamTextField(
        state = viewModel.fields.getValue(field),
        label = stringResource(title),
        placeholder = stringResource(hint),
        error = state.errors[field]?.message(field.typedRule),
        inputTransformation = when {
            field.isWage -> DecimalInput(PayrollSettingForm.WAGE_MAX_LENGTH)
            field == PayrollSettingField.ACCOUNT_NUMBER -> DigitsOnly
            else -> null
        },
        keyboardOptions = KeyboardOptions(
            keyboardType = when {
                field.isWage -> KeyboardType.Decimal
                isNumber -> KeyboardType.Number
                else -> KeyboardType.Text
            },
            imeAction = if (field == PayrollSettingField.SWIFT_CODE) ImeAction.Done else ImeAction.Next,
        ),
        textDirection = if (isNumber || field == PayrollSettingField.SWIFT_CODE) TextDirection.Ltr else TextDirection.Unspecified,
    )
}
