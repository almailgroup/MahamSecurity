package solutions.maham.feature.settings

import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.settings.AppLanguage
import solutions.maham.designsystem.component.LanguagePicker
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

/** "Change Language". There is no save button: a tap is the change. */
@Composable
fun LanguageScreen(viewModel: LanguageViewModel, onBack: () -> Unit, modifier: Modifier = Modifier) {
    val selected by viewModel.state.collectAsStateWithLifecycle()
    LanguageContent(selected = selected, onSelect = viewModel::select, onBack = onBack, modifier = modifier)
}

@Composable
internal fun LanguageContent(
    selected: AppLanguage,
    onSelect: (AppLanguage) -> Unit,
    onBack: () -> Unit,
    modifier: Modifier = Modifier,
) {
    MahamScreen(title = stringResource(R.string.change_language), modifier = modifier, onBack = onBack) { padding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .consumeWindowInsets(padding)
                .verticalScroll(rememberScrollState())
                .padding(Spacing.normal),
            contentAlignment = Alignment.TopCenter,
        ) {
            MahamCard(
                modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth(),
                contentPadding = PaddingValues(vertical = Spacing.small),
            ) {
                LanguagePicker(selected = selected, onSelect = onSelect)
            }
        }
    }
}
