package solutions.maham.designsystem.component

import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.InputTransformation
import androidx.compose.foundation.text.input.KeyboardActionHandler
import androidx.compose.foundation.text.input.TextFieldBuffer
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.input.TextObfuscationMode
import androidx.compose.foundation.text.input.maxLengthTrim
import androidx.compose.foundation.text.input.then
import androidx.compose.material3.LocalTextStyle
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedSecureTextField
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.TextFieldColors
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.unit.LayoutDirection
import solutions.maham.R
import solutions.maham.core.validation.Validators
import solutions.maham.core.visitor.VisitorInput
import solutions.maham.designsystem.theme.Sizes

/**
 * The text field of every form, at least [Sizes.touchTarget] tall.
 *
 * The text lives in a [TextFieldState], which the ViewModel of the form holds (one per field)
 * and reads with `state.text`; `snapshotFlow { state.text }` observes it for validation while
 * typing.
 *
 * @param error shown under the field in the error colour, in place of [helper]; null when the
 *   value is fine.
 * @param maxLength longer input is cut, as in the Flutter fields.
 * @param inputTransformation what may be typed, for example [DigitsOnly]; it runs before the
 *   length limit.
 * @param textDirection set [TextDirection.Ltr] for values that are always left-to-right, such
 *   as an email address or a phone number, so that they read correctly in Arabic and Urdu.
 */
@Composable
fun MahamTextField(
    state: TextFieldState,
    label: String,
    modifier: Modifier = Modifier,
    placeholder: String? = null,
    helper: String? = null,
    error: String? = null,
    enabled: Boolean = true,
    readOnly: Boolean = false,
    lineLimits: TextFieldLineLimits = TextFieldLineLimits.SingleLine,
    maxLength: Int? = null,
    inputTransformation: InputTransformation? = null,
    leadingIcon: (@Composable () -> Unit)? = null,
    trailingIcon: (@Composable () -> Unit)? = null,
    keyboardOptions: KeyboardOptions = KeyboardOptions.Default,
    onKeyboardAction: KeyboardActionHandler? = null,
    textDirection: TextDirection = TextDirection.Unspecified,
) {
    val supporting = error ?: helper
    // A value that is always written left to right would otherwise sit at the far left of a
    // right-to-left screen, away from its label and its leading icon.
    val alignment =
        if (textDirection == TextDirection.Ltr && LocalLayoutDirection.current == LayoutDirection.Rtl) {
            TextAlign.Right
        } else {
            TextAlign.Unspecified
        }
    OutlinedTextField(
        state = state,
        modifier = modifier.then(errorAnchor(error != null)).fillMaxWidth().defaultMinSize(minHeight = Sizes.touchTarget),
        enabled = enabled,
        readOnly = readOnly,
        textStyle = LocalTextStyle.current.copy(textDirection = textDirection, textAlign = alignment),
        label = { Text(label) },
        placeholder = placeholder?.let { { Text(it) } },
        leadingIcon = leadingIcon,
        trailingIcon = trailingIcon,
        supportingText = supporting?.let { { Text(it) } },
        isError = error != null,
        inputTransformation = listOfNotNull(inputTransformation, maxLength?.let { InputTransformation.maxLengthTrim(it) })
            .reduceOrNull { first, second -> first.then(second) },
        keyboardOptions = keyboardOptions,
        onKeyboardAction = onKeyboardAction,
        lineLimits = lineLimits,
        shape = MaterialTheme.shapes.small,
        colors = fieldColors(),
    )
}

/**
 * A password field with a button that shows and hides the value. The length is capped at the
 * limit of the Flutter password fields, and the value is never offered to autocorrect.
 */
@Composable
fun MahamPasswordField(
    state: TextFieldState,
    label: String,
    modifier: Modifier = Modifier,
    placeholder: String? = null,
    helper: String? = null,
    error: String? = null,
    enabled: Boolean = true,
    imeAction: ImeAction = ImeAction.Done,
    onKeyboardAction: KeyboardActionHandler? = null,
) {
    var revealed by rememberSaveable { mutableStateOf(false) }
    // Dots have no direction of their own, so a hidden password follows the screen; a
    // revealed one follows its letters.
    val direction =
        if (LocalLayoutDirection.current == LayoutDirection.Rtl) TextDirection.ContentOrRtl else TextDirection.ContentOrLtr
    val supporting = error ?: helper
    OutlinedSecureTextField(
        state = state,
        modifier = modifier.then(errorAnchor(error != null)).fillMaxWidth().defaultMinSize(minHeight = Sizes.touchTarget),
        enabled = enabled,
        textStyle = LocalTextStyle.current.copy(textDirection = direction),
        label = { Text(label) },
        placeholder = placeholder?.let { { Text(it) } },
        trailingIcon = {
            MahamIconButton(
                icon = painterResource(if (revealed) R.drawable.ic_eye_slash else R.drawable.ic_eye),
                contentDescription = stringResource(if (revealed) R.string.hide_password else R.string.show_password),
                onClick = { revealed = !revealed },
            )
        },
        supportingText = supporting?.let { { Text(it) } },
        isError = error != null,
        inputTransformation = InputTransformation.maxLengthTrim(Validators.PASSWORD_FIELD_MAX_LENGTH),
        textObfuscationMode = if (revealed) TextObfuscationMode.Visible else TextObfuscationMode.RevealLastTyped,
        keyboardOptions = KeyboardOptions(
            capitalization = KeyboardCapitalization.None,
            autoCorrectEnabled = false,
            keyboardType = KeyboardType.Password,
            imeAction = imeAction,
        ),
        onKeyboardAction = onKeyboardAction,
        shape = MaterialTheme.shapes.small,
        colors = fieldColors(),
    )
}

/**
 * Keeps the ASCII digits of what is typed or pasted and drops everything else, like the
 * digits-only formatter of the Flutter fields. Pair it with a number keyboard.
 */
object DigitsOnly : InputTransformation {
    override fun TextFieldBuffer.transformInput() {
        val typed = asCharSequence()
        if (typed.all { it in '0'..'9' }) return
        replace(0, length, typed.filter { it in '0'..'9' }.toString())
    }
}

/**
 * Keeps the letters A to Z and writes them in upper case, for a word the user has to type to
 * confirm an action.
 */
object UpperCaseLetters : InputTransformation {
    override fun TextFieldBuffer.transformInput() {
        val typed = asCharSequence()
        val wanted = typed.filter { it in 'a'..'z' || it in 'A'..'Z' }.toString().uppercase()
        if (wanted.contentEquals(typed)) return
        replace(0, length, wanted)
    }
}

/** Keeps the characters of a person's name: letters of any script with their marks, spaces and hyphens. */
object PersonNameCharacters : InputTransformation {
    override fun TextFieldBuffer.transformInput() {
        val typed = asCharSequence().toString()
        val wanted = VisitorInput.nameCharacters(typed)
        if (wanted != typed) replace(0, length, wanted)
    }
}

/** Upper case A to Z, digits and hyphens, for a number plate. */
object CodeCharacters : InputTransformation {
    override fun TextFieldBuffer.transformInput() {
        val typed = asCharSequence().toString()
        val wanted = VisitorInput.codeCharacters(typed)
        if (wanted != typed) replace(0, length, wanted)
    }
}

/** Upper case A to Z and digits, for a passport number. */
object PassportCharacters : InputTransformation {
    override fun TextFieldBuffer.transformInput() {
        val typed = asCharSequence().toString()
        val wanted = VisitorInput.passportCharacters(typed)
        if (wanted != typed) replace(0, length, wanted)
    }
}

/** Fields are filled with the card colour and outlined, so that they show on a screen and on a card. */
@Composable
private fun fieldColors(): TextFieldColors {
    val colors = MaterialTheme.colorScheme
    return OutlinedTextFieldDefaults.colors(
        focusedContainerColor = colors.surfaceContainerLowest,
        unfocusedContainerColor = colors.surfaceContainerLowest,
        errorContainerColor = colors.surfaceContainerLowest,
        disabledContainerColor = colors.onSurface.copy(alpha = 0.1f),
        unfocusedBorderColor = colors.outline,
    )
}
