package solutions.maham.feature.auth

import androidx.annotation.DrawableRes
import androidx.annotation.StringRes
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.WindowInsetsSides
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.only
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.intl.LocaleList
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.settings.AppLanguage
import solutions.maham.designsystem.component.LanguagePickerSheet
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.theme.Sizes
import solutions.maham.designsystem.theme.Spacing

private data class IntroPage(@StringRes val title: Int, @StringRes val text: Int, @DrawableRes val image: Int)

private val INTRO_PAGES = listOf(
    IntroPage(
        R.string.your_smart_security_companion,
        R.string.stay_connected_organized_and_in_control_with_powerful_tools_designed,
        R.drawable.intro_1,
    ),
    IntroPage(
        R.string.track_manage_your_duty,
        R.string.clock_in_and_out_with_precision_manage_your_daily_shifts,
        R.drawable.intro_2,
    ),
    IntroPage(
        R.string.secure_every_entry,
        R.string.log_and_monitor_visitor_checkins_digitally_keep_detailed_records_with,
        R.drawable.intro_3,
    ),
)

/** The share of the screen the text panel may take before it scrolls, at large text sizes. */
private const val PANEL_MAX_HEIGHT_FRACTION = 0.6f

/** The first-launch pages. The app leaves them by itself once [IntroViewModel.finish] has run. */
@Composable
fun IntroScreen(modifier: Modifier = Modifier, viewModel: IntroViewModel = hiltViewModel()) {
    val language by viewModel.language.collectAsStateWithLifecycle()
    IntroContent(
        language = language,
        onSelectLanguage = viewModel::selectLanguage,
        onFinish = viewModel::finish,
        modifier = modifier,
    )
}

@Composable
internal fun IntroContent(
    language: AppLanguage,
    onSelectLanguage: (AppLanguage) -> Unit,
    onFinish: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val colors = MaterialTheme.colorScheme
    val pager = rememberPagerState(pageCount = { INTRO_PAGES.size })
    val scope = rememberCoroutineScope()
    var choosingLanguage by rememberSaveable { mutableStateOf(false) }
    val onLastPage = pager.currentPage == INTRO_PAGES.lastIndex
    val page = INTRO_PAGES[pager.currentPage]

    BoxWithConstraints(modifier = modifier.fillMaxSize().background(colors.primary)) {
        val panelMaxHeight = maxHeight * PANEL_MAX_HEIGHT_FRACTION
        Column(
            modifier = Modifier
                .fillMaxSize()
                .windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.Top + WindowInsetsSides.Horizontal)),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth().padding(horizontal = Spacing.small),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                TextButton(
                    onClick = { choosingLanguage = true },
                    colors = ButtonDefaults.textButtonColors(contentColor = colors.onPrimary),
                ) {
                    Icon(
                        painterResource(R.drawable.ic_language),
                        contentDescription = stringResource(R.string.change_language),
                        modifier = Modifier.size(18.dp),
                    )
                    Text(
                        text = language.nativeName,
                        modifier = Modifier.padding(start = Spacing.xSmall),
                        style = MaterialTheme.typography.bodyMedium.copy(localeList = LocaleList(language.code)),
                    )
                }
                if (!onLastPage) {
                    OutlinedButton(
                        onClick = onFinish,
                        shape = CircleShape,
                        colors = ButtonDefaults.outlinedButtonColors(contentColor = colors.onPrimary),
                        border = BorderStroke(1.5.dp, colors.onPrimary),
                    ) {
                        Text(stringResource(R.string.skip), style = MaterialTheme.typography.labelLarge)
                    }
                }
            }

            HorizontalPager(state = pager, modifier = Modifier.weight(1f).fillMaxWidth()) { index ->
                Image(
                    painter = painterResource(INTRO_PAGES[index].image),
                    // The picture only decorates the title under it.
                    contentDescription = null,
                    modifier = Modifier.fillMaxSize().padding(top = Spacing.normal),
                    alignment = Alignment.BottomCenter,
                    contentScale = ContentScale.Fit,
                )
            }

            Surface(
                modifier = Modifier.fillMaxWidth().heightIn(max = panelMaxHeight),
                shape = RoundedCornerShape(topStart = Spacing.large, topEnd = Spacing.large),
                color = colors.surfaceContainerLow,
                contentColor = colors.onSurface,
            ) {
                Column(
                    modifier = Modifier
                        .windowInsetsPadding(WindowInsets.safeDrawing.only(WindowInsetsSides.Bottom))
                        .padding(Spacing.large),
                    verticalArrangement = Arrangement.spacedBy(Spacing.large),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Column(
                        modifier = Modifier
                            .weight(1f, fill = false)
                            .widthIn(max = Sizes.contentMaxWidth)
                            .verticalScroll(rememberScrollState()),
                        verticalArrangement = Arrangement.spacedBy(Spacing.medium),
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        Text(
                            text = stringResource(page.title),
                            modifier = Modifier.semantics { heading() },
                            style = MaterialTheme.typography.headlineSmall,
                            textAlign = TextAlign.Center,
                        )
                        Text(
                            text = stringResource(page.text),
                            style = MaterialTheme.typography.bodyMedium,
                            color = colors.onSurfaceVariant,
                            textAlign = TextAlign.Center,
                        )
                    }
                    PageDots(count = INTRO_PAGES.size, selected = pager.currentPage)
                    PrimaryButton(
                        text = stringResource(if (onLastPage) R.string.get_started else R.string.continue_label),
                        onClick = {
                            if (onLastPage) {
                                onFinish()
                            } else {
                                scope.launch { pager.animateScrollToPage(pager.currentPage + 1) }
                            }
                        },
                        modifier = Modifier.widthIn(max = Sizes.contentMaxWidth).fillMaxWidth(),
                    )
                }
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
}

@Composable
private fun PageDots(count: Int, selected: Int) {
    val colors = MaterialTheme.colorScheme
    val description = "${selected + 1} / $count"
    Row(
        modifier = Modifier.semantics { contentDescription = description },
        horizontalArrangement = Arrangement.spacedBy(Spacing.small),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        repeat(count) { index ->
            Box(
                modifier = Modifier
                    .height(Spacing.small)
                    .width(if (index == selected) Spacing.large else Spacing.small)
                    .background(if (index == selected) colors.primary else colors.outlineVariant, CircleShape),
            )
        }
    }
}
