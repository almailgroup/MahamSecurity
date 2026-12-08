package solutions.maham.feature.auth

import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.InputTransformation
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.maxLengthTrim
import androidx.compose.foundation.text.input.then
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.autofill.ContentType
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.contentType
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import solutions.maham.R
import solutions.maham.core.country.Country
import solutions.maham.designsystem.component.CountryCodeButton
import solutions.maham.designsystem.component.CountryPickerSheet
import solutions.maham.designsystem.component.DigitsOnly
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.errorAnchor
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/**
 * The frame of the screens before the shell: an untitled bar, and a form that scrolls, stays
 * above the keyboard and stops growing on wide screens.
 */
@Composable
internal fun AuthFormScreen(
    modifier: Modifier = Modifier,
    onBack: (() -> Unit)? = null,
    title: String = "",
    actions: @Composable RowScope.() -> Unit = {},
    content: @Composable ColumnScope.() -> Unit,
) {
    MahamScreen(title = title, modifier = modifier, onBack = onBack, actions = actions) { padding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .consumeWindowInsets(padding)
                .imePadding()
                .verticalScroll(rememberScrollState()),
            contentAlignment = Alignment.TopCenter,
        ) {
            Column(
                modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth().padding(Spacing.large),
                verticalArrangement = Arrangement.spacedBy(Spacing.xLarge),
                content = content,
            )
        }
    }
}

/** The heading of a form with the line that explains it. */
@Composable
internal fun AuthTitle(title: String, modifier: Modifier = Modifier, description: @Composable (() -> Unit)? = null) {
    Column(modifier = modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
        Text(
            text = title,
            modifier = Modifier.semantics { heading() },
            style = MaterialTheme.typography.headlineMedium,
            color = MaterialTheme.colorScheme.onSurface,
        )
        if (description != null) {
            CompositionLocalProvider(
                LocalTextStyle provides MaterialTheme.typography.bodyLarge,
                LocalContentColor provides MaterialTheme.colorScheme.onSurfaceVariant,
                content = description,
            )
        }
    }
}

/**
 * The "email or mobile" field. While it holds digits only, the flag and calling code of the
 * chosen country stand in front of it and open the country list; with anything else it shows
 * the email icon.
 */
@Composable
internal fun EmailOrMobileField(
    state: TextFieldState,
    ui: EmailOrMobileUi,
    onSelectCountry: (Country) -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    imeAction: ImeAction = ImeAction.Done,
) {
    var pickingCountry by rememberSaveable { mutableStateOf(false) }

    MahamTextField(
        state = state,
        label = stringResource(R.string.email_mobile_title),
        modifier = modifier.semantics { contentType = ContentType.Username },
        placeholder = stringResource(R.string.email_phone_number_hint),
        error = ui.error?.let { stringResource(it) },
        enabled = enabled,
        leadingIcon = when (ui.kind) {
            IdentifierKind.NONE -> null
            IdentifierKind.MOBILE -> {
                { CountryCodeButton(country = ui.country, onClick = { pickingCountry = true }, enabled = enabled) }
            }
            IdentifierKind.EMAIL -> {
                { Icon(painterResource(R.drawable.ic_email), contentDescription = null) }
            }
        },
        keyboardOptions = KeyboardOptions(
            capitalization = KeyboardCapitalization.None,
            autoCorrectEnabled = false,
            keyboardType = KeyboardType.Email,
            imeAction = imeAction,
        ),
        textDirection = TextDirection.Ltr,
    )

    if (pickingCountry) {
        CountryPickerSheet(
            onSelect = { country ->
                pickingCountry = false
                onSelectCountry(country)
            },
            onDismiss = { pickingCountry = false },
        )
    }
}

/**
 * The one-time code as a row of boxes, one per digit. It is one text field underneath, so
 * pasting and the keyboard's code suggestion fill it in one go.
 *
 * @param error shown under the boxes in the error colour, which also edges the empty boxes.
 */
@Composable
internal fun OtpCodeField(
    state: TextFieldState,
    length: Int,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
    error: String? = null,
) {
    val label = stringResource(R.string.otp_verification_screen_title)
    var focused by remember { mutableStateOf(false) }
    Column(modifier = modifier.then(errorAnchor(error != null)), verticalArrangement = Arrangement.spacedBy(Spacing.xSmall)) {
        OtpBoxes(state, length, label, enabled, isError = error != null, focused = focused, onFocus = { focused = it })
        if (error != null) {
            Text(
                text = error,
                modifier = Modifier.fillMaxWidth(),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.error,
                textAlign = TextAlign.Center,
            )
        }
    }
}

@Composable
private fun OtpBoxes(
    state: TextFieldState,
    length: Int,
    label: String,
    enabled: Boolean,
    isError: Boolean,
    focused: Boolean,
    onFocus: (Boolean) -> Unit,
) {
    BasicTextField(
        state = state,
        modifier = Modifier
            .fillMaxWidth()
            .onFocusChanged { onFocus(it.isFocused) }
            .semantics {
                contentDescription = label
                contentType = ContentType.SmsOtpCode
            },
        enabled = enabled,
        inputTransformation = DigitsOnly.then(InputTransformation.maxLengthTrim(length)),
        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.NumberPassword, imeAction = ImeAction.Done),
        lineLimits = TextFieldLineLimits.SingleLine,
        decorator = {
            // Digits are written left to right in every language of the app.
            CompositionLocalProvider(LocalLayoutDirection provides LayoutDirection.Ltr) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(Spacing.medium, Alignment.CenterHorizontally),
                ) {
                    val code = state.text
                    repeat(length) { index ->
                        OtpDigitBox(
                            digit = code.getOrNull(index)?.toString().orEmpty(),
                            // The box the next digit goes into; the last one once the code is complete.
                            active = focused && index == code.length.coerceAtMost(length - 1),
                            isError = isError,
                        )
                    }
                }
            }
        },
    )
}

@Composable
private fun OtpDigitBox(digit: String, active: Boolean, isError: Boolean) {
    val colors = MaterialTheme.colorScheme
    val borderColor = when {
        active -> colors.primary
        digit.isNotEmpty() -> colors.onSurfaceVariant
        isError -> colors.error
        else -> colors.outline
    }
    Surface(
        modifier = Modifier.border(if (active) 2.dp else 1.dp, borderColor, MaterialTheme.shapes.small),
        shape = MaterialTheme.shapes.small,
        color = colors.surfaceContainerLowest,
        contentColor = colors.onSurface,
    ) {
        Box(modifier = Modifier.defaultMinSize(minWidth = 56.dp, minHeight = 56.dp), contentAlignment = Alignment.Center) {
            Text(
                text = digit,
                modifier = Modifier.padding(horizontal = Spacing.medium, vertical = Spacing.small),
                style = MaterialTheme.typography.headlineSmall,
                textAlign = TextAlign.Center,
            )
        }
    }
}
