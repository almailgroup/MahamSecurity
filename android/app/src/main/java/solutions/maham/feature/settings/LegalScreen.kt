package solutions.maham.feature.settings

import androidx.annotation.StringRes
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.PrimaryScrollableTabRow
import androidx.compose.material3.Tab
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalUriHandler
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.LinkAnnotation
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextLinkStyles
import androidx.compose.ui.text.fromHtml
import androidx.compose.ui.text.intl.LocaleList
import androidx.compose.ui.text.style.TextDecoration
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import solutions.maham.R
import solutions.maham.core.model.LegalDocumentType
import solutions.maham.core.settings.AppLanguage
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.EmptyState
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.ListRow
import solutions.maham.designsystem.component.LoadingState
import solutions.maham.designsystem.component.MahamCard
import solutions.maham.designsystem.component.MahamScreen
import solutions.maham.designsystem.component.MenuDivider
import solutions.maham.designsystem.component.SectionHeader
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

@get:StringRes
internal val LegalDocumentType.titleRes: Int
    get() = when (this) {
        LegalDocumentType.PRIVACY_POLICY -> R.string.privacy_policy
        LegalDocumentType.TERMS_AND_CONDITIONS -> R.string.terms_and_conditions
        LegalDocumentType.END_USER_LICENSE -> R.string.end_user_license
    }

/** The list of the three legal pages. */
@Composable
fun LegalScreen(
    viewModel: LegalViewModel,
    onBack: () -> Unit,
    onOpenDocument: (LegalDocumentType) -> Unit,
    modifier: Modifier = Modifier,
) {
    val canView by viewModel.state.collectAsStateWithLifecycle()
    LegalContent(canView = canView, onBack = onBack, onOpenDocument = onOpenDocument, modifier = modifier)
}

@Composable
internal fun LegalContent(
    canView: Boolean,
    onBack: () -> Unit,
    onOpenDocument: (LegalDocumentType) -> Unit,
    modifier: Modifier = Modifier,
) {
    MahamScreen(title = stringResource(R.string.legal_data), modifier = modifier, onBack = onBack) { padding ->
        if (!canView) {
            AccessDeniedState(onGoBack = onBack, modifier = Modifier.padding(padding))
            return@MahamScreen
        }
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .consumeWindowInsets(padding)
                .verticalScroll(rememberScrollState()),
            contentAlignment = Alignment.TopCenter,
        ) {
            Column(
                modifier = Modifier
                    .widthIn(max = Sizes.contentMaxWidth)
                    .fillMaxWidth()
                    .padding(horizontal = Spacing.normal, vertical = Spacing.small),
            ) {
                SectionHeader(title = stringResource(R.string.legal_data))
                MahamCard(modifier = Modifier.fillMaxWidth(), contentPadding = PaddingValues(vertical = Spacing.small)) {
                    LegalDocumentType.entries.forEachIndexed { index, type ->
                        if (index > 0) MenuDivider()
                        ListRow(title = stringResource(type.titleRes), onClick = { onOpenDocument(type) })
                    }
                }
            }
        }
    }
}

/**
 * One legal page, to read.
 *
 * @param onEdit opens the editor of the page; offered only to accounts that may change it.
 */
@Composable
fun LegalDocumentScreen(
    viewModel: LegalDocumentViewModel,
    onBack: () -> Unit,
    onEdit: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    LegalDocumentContent(
        state = state,
        onSelectLanguage = viewModel::selectLanguage,
        onRetry = viewModel::retry,
        onBack = onBack,
        onEdit = onEdit,
        modifier = modifier,
    )
}

@Composable
internal fun LegalDocumentContent(
    state: LegalDocumentUiState,
    onSelectLanguage: (AppLanguage) -> Unit,
    onRetry: () -> Unit,
    onBack: () -> Unit,
    onEdit: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val title = stringResource(state.type.titleRes)
    MahamScreen(
        title = title,
        modifier = modifier,
        onBack = onBack,
        actions = {
            if (state.canView && state.canEdit) {
                IconButton(onClick = onEdit) {
                    Icon(painterResource(R.drawable.ic_note), contentDescription = stringResource(R.string.edit))
                }
            }
        },
    ) { padding ->
        if (!state.canView) {
            AccessDeniedState(onGoBack = onBack, modifier = Modifier.padding(padding))
            return@MahamScreen
        }
        Column(modifier = Modifier.fillMaxSize().padding(padding).consumeWindowInsets(padding)) {
            LanguageTabs(selected = state.language, onSelect = onSelectLanguage)
            when (val content = state.content) {
                LegalContent.Loading -> LoadingState()
                is LegalContent.Failed -> ErrorState(error = content.error, onRetry = onRetry)
                is LegalContent.Loaded -> LegalPage(html = content.html, title = title, language = state.language)
            }
        }
    }
}

@Composable
private fun LanguageTabs(selected: AppLanguage, onSelect: (AppLanguage) -> Unit) {
    PrimaryScrollableTabRow(
        selectedTabIndex = selected.ordinal,
        containerColor = MaterialTheme.colorScheme.surface,
        contentColor = MaterialTheme.colorScheme.onSurface,
    ) {
        AppLanguage.entries.forEach { language ->
            Tab(
                selected = language == selected,
                onClick = { onSelect(language) },
                text = {
                    // Each name in the letter forms of its own language, whatever the app shows.
                    Text(
                        text = language.nativeName,
                        style = MaterialTheme.typography.titleSmall.copy(localeList = LocaleList(language.code)),
                    )
                },
            )
        }
    }
}

@Composable
private fun LegalPage(html: String?, title: String, language: AppLanguage) {
    var linkToOpen by rememberSaveable { mutableStateOf<String?>(null) }
    val linkStyles = TextLinkStyles(
        style = SpanStyle(color = MaterialTheme.colorScheme.tertiary, textDecoration = TextDecoration.Underline),
    )
    val text = remember(html, linkStyles) {
        AnnotatedString.fromHtml(
            htmlString = html.orEmpty(),
            linkStyles = linkStyles,
            // A link in a company's text is opened only after the user has seen where it leads.
            linkInteractionListener = { link -> (link as? LinkAnnotation.Url)?.let { linkToOpen = it.url } },
        )
    }

    if (text.text.isBlank()) {
        EmptyState(title = stringResource(R.string.legal_data_placeholder, title))
    } else {
        Box(
            modifier = Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(Spacing.normal),
            contentAlignment = Alignment.TopCenter,
        ) {
            MahamCard(modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth()) {
                Text(
                    text = text,
                    style = MaterialTheme.typography.bodyLarge.copy(localeList = LocaleList(language.code)),
                    color = MaterialTheme.colorScheme.onSurface,
                )
            }
        }
    }

    linkToOpen?.let { link ->
        val uriHandler = LocalUriHandler.current
        ConfirmationDialog(
            title = stringResource(R.string.open_link),
            message = link,
            confirmLabel = stringResource(R.string.open_link),
            onConfirm = {
                linkToOpen = null
                try {
                    uriHandler.openUri(link)
                } catch (_: IllegalArgumentException) {
                    // Nothing on this phone can open the address.
                }
            },
            onDismiss = { linkToOpen = null },
        )
    }
}
