package solutions.maham.feature.settings

import android.content.ClipData
import android.content.ClipDescription
import android.graphics.BitmapFactory
import android.os.Build
import android.os.PersistableBundle
import android.util.Base64
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.FilterQuality
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.platform.ClipEntry
import androidx.compose.ui.platform.LocalClipboard
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDirection
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MahamTextButton
import solutions.maham.designsystem.component.NoticeDialog
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

private const val AUTHENTICATOR_APP_URL =
    "https://play.google.com/store/apps/details?id=com.google.android.apps.authenticator2"

private val QrCodeSize = 200.dp

/** Turns two-factor on. [onDone] is called when the user has acknowledged the success. */
@Composable
fun TwoFactorSetupScreen(
    viewModel: TwoFactorSetupViewModel,
    onBack: () -> Unit,
    onDone: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    TwoFactorSetupContent(
        state = state,
        codeField = viewModel.codeField,
        onNext = viewModel::next,
        onPrevious = viewModel::previous,
        onJumpTo = viewModel::jumpTo,
        onSubmit = viewModel::submit,
        onSecretCopied = viewModel::onSecretCopied,
        onBack = onBack,
        onDone = onDone,
        modifier = modifier,
    )
}

@Composable
internal fun TwoFactorSetupContent(
    state: TwoFactorSetupUiState,
    codeField: TextFieldState,
    onNext: () -> Unit,
    onPrevious: () -> Unit,
    onJumpTo: (TwoFactorStep) -> Unit,
    onSubmit: () -> Unit,
    onSecretCopied: () -> Unit,
    onBack: () -> Unit,
    onDone: () -> Unit,
    modifier: Modifier = Modifier,
) {
    MahamScreen(
        title = stringResource(R.string.enable2fa_authentication),
        modifier = modifier,
        onBack = onBack,
        bottomBar = { StepButtons(state, onNext = onNext, onPrevious = onPrevious, onSubmit = onSubmit) },
    ) { padding ->
        Column(
            modifier = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            StepBar(current = state.step, onJumpTo = onJumpTo)
            Column(
                modifier = Modifier
                    .weight(1f)
                    .widthIn(max = Sizes.contentMaxWidth)
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .padding(Spacing.large),
                verticalArrangement = Arrangement.spacedBy(Spacing.normal, Alignment.CenterVertically),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                when (state.step) {
                    TwoFactorStep.DOWNLOAD_APP -> DownloadAppStep()
                    TwoFactorStep.SCAN_QR_CODE -> ScanQrCodeStep(state, onSecretCopied)
                    TwoFactorStep.BACKUP_KEY -> BackupKeyStep(state, onSecretCopied)
                    TwoFactorStep.VERIFY -> VerifyStep(state, codeField)
                }
            }
        }
    }

    if (state.isDone) {
        // Leaving the dialog any way closes the screen, as in the Flutter app.
        NoticeDialog(
            title = stringResource(R.string.two_factor_authenticator_has_been_set_up_successfully),
            message = stringResource(R.string.you_have_successfully_enabled_two_factor_authenticator_for_your_account),
            confirmLabel = stringResource(R.string.continue_label),
            onConfirm = onDone,
            onDismiss = onDone,
        )
    }
}

private val TwoFactorStep.titleRes: Int
    get() = when (this) {
        TwoFactorStep.DOWNLOAD_APP -> R.string.download_app
        TwoFactorStep.SCAN_QR_CODE -> R.string.scan_qr_code
        TwoFactorStep.BACKUP_KEY -> R.string.backup_key
        TwoFactorStep.VERIFY -> R.string.verify
    }

/** The four steps side by side. A step that is already done can be tapped to return to it. */
@Composable
private fun StepBar(current: TwoFactorStep, onJumpTo: (TwoFactorStep) -> Unit) {
    val colors = MaterialTheme.colorScheme
    Row(
        modifier = Modifier
            .widthIn(max = Sizes.contentMaxWidth)
            .fillMaxWidth()
            .padding(horizontal = Spacing.small, vertical = Spacing.small),
    ) {
        TwoFactorStep.entries.forEach { step ->
            val isCurrent = step == current
            val isBehind = step < current
            val reached = isCurrent || isBehind
            Column(
                modifier = Modifier
                    .weight(1f)
                    .clip(MaterialTheme.shapes.small)
                    .clickable(enabled = isBehind, role = Role.Tab, onClick = { onJumpTo(step) })
                    .semantics { selected = isCurrent }
                    .padding(Spacing.xSmall),
                verticalArrangement = Arrangement.spacedBy(Spacing.xSmall),
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                Box(
                    modifier = Modifier
                        .size(28.dp)
                        .background(if (reached) colors.primary else colors.surfaceContainerHighest, CircleShape),
                    contentAlignment = Alignment.Center,
                ) {
                    if (isBehind) {
                        Icon(
                            painter = painterResource(R.drawable.ic_tick),
                            contentDescription = null,
                            modifier = Modifier.size(16.dp),
                            tint = colors.onPrimary,
                        )
                    } else {
                        Text(
                            text = (step.ordinal + 1).toString(),
                            style = MaterialTheme.typography.labelMedium,
                            color = if (reached) colors.onPrimary else colors.onSurfaceVariant,
                        )
                    }
                }
                Text(
                    text = stringResource(step.titleRes),
                    style = MaterialTheme.typography.labelSmall,
                    color = if (reached) colors.onSurface else colors.onSurfaceVariant,
                    textAlign = TextAlign.Center,
                )
            }
        }
    }
}

@Composable
private fun DownloadAppStep() {
    val uriHandler = LocalUriHandler.current
    StepText(stringResource(R.string.download_and_install_the_google_authenticator_app), emphasised = true)
    SecondaryButton(
        text = stringResource(R.string.get_it_on_google_play),
        onClick = {
            try {
                uriHandler.openUri(AUTHENTICATOR_APP_URL)
            } catch (_: IllegalArgumentException) {
                // No app on this phone can open the store page; the step can be done without it.
            }
        },
    )
}

@Composable
private fun ScanQrCodeStep(state: TwoFactorSetupUiState, onSecretCopied: () -> Unit) {
    StepText(stringResource(R.string.scan_this_qr_code_in_the_google_authenticator_app), emphasised = true)
    QrCode(dataUrl = state.qrCode, isLoading = state.isLoadingSecret)
    StepText(stringResource(R.string.if_you_are_unable_to_scan_the_qr_code_please))
    SecretTile(secret = state.secret, onCopied = onSecretCopied)
}

@Composable
private fun BackupKeyStep(state: TwoFactorSetupUiState, onSecretCopied: () -> Unit) {
    StepText(stringResource(R.string.please_save_this_key_on_paper_this_key_will_allow), emphasised = true)
    StepText(stringResource(R.string.resetting_your_google_authentication_requires_opening_a_support_ticket_and))
    SecretTile(secret = state.secret, onCopied = onSecretCopied)
}

@Composable
private fun VerifyStep(state: TwoFactorSetupUiState, codeField: TextFieldState) {
    StepText(stringResource(R.string.please_enter_the_verification_code_from_your_google_authenticator_app))
    AuthenticatorCodeField(
        state = codeField,
        error = state.codeError?.let { stringResource(it) },
        enabled = !state.isSubmitting,
    )
}

@Composable
private fun StepText(text: String, emphasised: Boolean = false) {
    Text(
        text = text,
        modifier = if (emphasised) Modifier.semantics { heading() } else Modifier,
        style = if (emphasised) MaterialTheme.typography.bodyLarge else MaterialTheme.typography.bodyMedium,
        color = if (emphasised) MaterialTheme.colorScheme.onSurface else MaterialTheme.colorScheme.onSurfaceVariant,
        textAlign = TextAlign.Center,
    )
}

/**
 * The QR code the server drew for the new secret. It stays black on white in the dark theme,
 * because that is what a camera reads best.
 */
@Composable
private fun QrCode(dataUrl: String?, isLoading: Boolean) {
    val image = remember(dataUrl) { decodeImageDataUrl(dataUrl) }
    val description = stringResource(R.string.scan_qr_code)
    Box(
        modifier = Modifier
            .size(QrCodeSize)
            .clip(MaterialTheme.shapes.medium)
            .background(Color.White)
            .border(1.dp, MaterialTheme.colorScheme.outlineVariant, MaterialTheme.shapes.medium),
        contentAlignment = Alignment.Center,
    ) {
        when {
            isLoading -> {
                val loading = stringResource(R.string.loading)
                CircularProgressIndicator(modifier = Modifier.semantics { contentDescription = loading })
            }
            image != null -> Image(
                bitmap = image,
                contentDescription = description,
                modifier = Modifier.fillMaxSize(),
                // The code is drawn small and shown large; its squares must stay sharp.
                filterQuality = FilterQuality.None,
            )
        }
    }
}

/** The picture of a `data:image/…;base64,` address, or null when it is missing or not a picture. */
internal fun decodeImageDataUrl(dataUrl: String?): ImageBitmap? {
    val encoded = dataUrl?.substringAfter("base64,", missingDelimiterValue = "")?.takeIf { it.isNotEmpty() } ?: return null
    return try {
        val bytes = Base64.decode(encoded, Base64.DEFAULT)
        BitmapFactory.decodeByteArray(bytes, 0, bytes.size)?.asImageBitmap()
    } catch (_: IllegalArgumentException) {
        null
    }
}

/** The secret as text, with a button that copies it. */
@Composable
private fun SecretTile(secret: String, onCopied: () -> Unit) {
    val clipboard = LocalClipboard.current
    val scope = rememberCoroutineScope()
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.medium,
        color = MaterialTheme.colorScheme.surfaceContainerLowest,
        contentColor = MaterialTheme.colorScheme.onSurface,
        border = BorderStroke(1.dp, MaterialTheme.colorScheme.outlineVariant),
    ) {
        Row(
            modifier = Modifier.padding(start = Spacing.normal, end = Spacing.xSmall),
            horizontalArrangement = Arrangement.spacedBy(Spacing.small),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            SelectionContainer(modifier = Modifier.weight(1f)) {
                Text(
                    text = secret,
                    modifier = Modifier.padding(vertical = Spacing.medium),
                    // Letters and digits that are easy to confuse must be told apart when copied by hand.
                    style = MaterialTheme.typography.bodyLarge.copy(
                        fontFamily = FontFamily.Monospace,
                        textDirection = TextDirection.Ltr,
                    ),
                )
            }
            MahamTextButton(
                text = stringResource(R.string.copy),
                onClick = {
                    scope.launch {
                        clipboard.setClipEntry(ClipEntry(secretClip(secret)))
                        onCopied()
                    }
                },
                enabled = secret.isNotEmpty(),
            )
        }
    }
}

/** The secret for the clipboard, marked so that the system does not show it in its preview. */
private fun secretClip(secret: String): ClipData =
    ClipData.newPlainText("", secret).apply {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            description.extras = PersistableBundle().apply { putBoolean(ClipDescription.EXTRA_IS_SENSITIVE, true) }
        }
    }

@Composable
private fun StepButtons(
    state: TwoFactorSetupUiState,
    onNext: () -> Unit,
    onPrevious: () -> Unit,
    onSubmit: () -> Unit,
) {
    Surface(color = MaterialTheme.colorScheme.surface) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .windowInsetsPadding(WindowInsets.navigationBars)
                .imePadding()
                .padding(horizontal = Spacing.normal, vertical = Spacing.medium),
            contentAlignment = Alignment.Center,
        ) {
            Row(
                modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(Spacing.normal),
            ) {
                if (state.step != TwoFactorStep.DOWNLOAD_APP) {
                    SecondaryButton(
                        text = stringResource(R.string.previous),
                        onClick = onPrevious,
                        modifier = Modifier.weight(1f),
                        enabled = !state.isSubmitting,
                    )
                }
                if (state.step == TwoFactorStep.VERIFY) {
                    PrimaryButton(
                        text = stringResource(if (state.isSubmitting) R.string.verifying else R.string.submit),
                        onClick = onSubmit,
                        modifier = Modifier.weight(1f),
                        loading = state.isSubmitting,
                    )
                } else {
                    PrimaryButton(text = stringResource(R.string.next), onClick = onNext, modifier = Modifier.weight(1f))
                }
            }
        }
    }
}
