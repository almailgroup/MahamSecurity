package solutions.maham.feature.signedout

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextAlign
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.settings.AppLanguage
import solutions.maham.core.settings.ThemeMode
import solutions.maham.designsystem.component.BrandMark
import solutions.maham.designsystem.component.LanguagePickerSheet
import solutions.maham.designsystem.component.ThemeModePickerSheet
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/**
 * PLACEHOLDER FOR SIGN-IN. This is what a signed-out user sees until the sign-in feature
 * exists: the brand, a notice, and the language and theme controls.
 *
 * The sign-in step replaces it without touching navigation code: register
 * `app.entryScreen(EntryScreen.SIGN_IN) { ... }` (and `INTRO`, `TWO_FACTOR`) from the new
 * feature, then delete this package. `SignedOutNavHost` shows this screen only while nothing
 * is registered for `EntryScreen.SIGN_IN`.
 */
@Composable
fun SignedOutPlaceholderScreen(
    modifier: Modifier = Modifier,
    viewModel: SignedOutPlaceholderViewModel = hiltViewModel(),
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    SignedOutPlaceholderContent(
        language = state.language,
        themeMode = state.themeMode,
        onSelectLanguage = viewModel::selectLanguage,
        onSelectTheme = viewModel::selectTheme,
        modifier = modifier,
    )
}

@Composable
internal fun SignedOutPlaceholderContent(
    language: AppLanguage,
    themeMode: ThemeMode,
    onSelectLanguage: (AppLanguage) -> Unit,
    onSelectTheme: (ThemeMode) -> Unit,
    modifier: Modifier = Modifier,
) {
    var choosingLanguage by rememberSaveable { mutableStateOf(false) }
    var choosingTheme by rememberSaveable { mutableStateOf(false) }

    Surface(modifier = modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
        Column(modifier = Modifier.windowInsetsPadding(WindowInsets.safeDrawing)) {
            Row(
                modifier = Modifier.fillMaxWidth().padding(horizontal = Spacing.xSmall),
                horizontalArrangement = Arrangement.End,
            ) {
                IconButton(onClick = { choosingTheme = true }) {
                    Icon(painterResource(R.drawable.ic_theme), contentDescription = stringResource(R.string.change_theme))
                }
                IconButton(onClick = { choosingLanguage = true }) {
                    Icon(
                        painterResource(R.drawable.ic_language),
                        contentDescription = stringResource(R.string.change_language),
                    )
                }
            }
            Column(
                modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(Spacing.xLarge),
                verticalArrangement = Arrangement.Center,
                horizontalAlignment = Alignment.CenterHorizontally,
            ) {
                BrandMark()
                Spacer(Modifier.height(Spacing.normal))
                Text(stringResource(R.string.app_name), style = MaterialTheme.typography.headlineLarge)
                Spacer(Modifier.height(Spacing.xxLarge))
                Text(
                    text = stringResource(R.string.feature_unavailable_title),
                    modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                    style = MaterialTheme.typography.titleLarge,
                    textAlign = TextAlign.Center,
                )
                Spacer(Modifier.height(Spacing.small))
                Text(
                    text = stringResource(R.string.feature_unavailable_message),
                    modifier = Modifier.widthIn(max = Sizes.contentMaxWidth),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    textAlign = TextAlign.Center,
                )
            }
        }
    }

    if (choosingLanguage) {
        LanguagePickerSheet(
            selected = language,
            onSelect = { choice ->
                // Closed first: the new language rebuilds the screen, and the sheet must not come back.
                choosingLanguage = false
                onSelectLanguage(choice)
            },
            onDismiss = { choosingLanguage = false },
        )
    }
    if (choosingTheme) {
        ThemeModePickerSheet(
            selected = themeMode,
            onSelect = { choice ->
                choosingTheme = false
                onSelectTheme(choice)
            },
            onDismiss = { choosingTheme = false },
        )
    }
}
