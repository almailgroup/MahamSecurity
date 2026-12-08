package solutions.maham.designsystem

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.assertIsNotEnabled
import androidx.compose.ui.test.assertIsNotSelected
import androidx.compose.ui.test.assertIsSelected
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasSetTextAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isSelectable
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performTextInput
import androidx.compose.ui.test.performTextReplacement
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.robolectric.annotation.Config
import solutions.maham.R
import solutions.maham.core.country.Country
import solutions.maham.core.network.ApiException
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.PagingPhase
import solutions.maham.core.settings.AppLanguage
import solutions.maham.core.settings.ThemeMode
import solutions.maham.designsystem.component.AccessDeniedState
import solutions.maham.designsystem.component.Avatar
import solutions.maham.designsystem.component.ConfirmationDialog
import solutions.maham.designsystem.component.CountryPickerSheet
import solutions.maham.designsystem.component.ErrorState
import solutions.maham.designsystem.component.LanguagePicker
import solutions.maham.designsystem.component.LanguagePickerSheet
import solutions.maham.designsystem.component.ListRow
import solutions.maham.designsystem.component.MahamPasswordField
import solutions.maham.designsystem.component.MahamTextField
import solutions.maham.designsystem.component.NoticeDialog
import solutions.maham.designsystem.component.PaginatedList
import solutions.maham.designsystem.component.PickerField
import solutions.maham.designsystem.component.PrimaryButton
import solutions.maham.designsystem.component.RecentReasonChips
import solutions.maham.designsystem.component.SecondaryButton
import solutions.maham.designsystem.component.ThemeModePicker
import solutions.maham.designsystem.component.ThemeModePickerSheet
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.testing.ScreenTest

class ComponentScreenTest : ScreenTest() {

    private fun show(dark: Boolean = false, content: @Composable () -> Unit) {
        compose.setContent { MahamTheme(darkTheme = dark, content = content) }
    }

    @Test
    fun `every component draws in light mode`() {
        show { DesignSystemCatalog() }

        compose.onNodeWithText(string(R.string.no_data_found)).assertExists()
        compose.onNodeWithText(string(R.string.internet_error_title)).assertExists()
    }

    @Test
    fun `every component draws in dark mode, right-to-left, at twice the text size`() {
        compose.setContent {
            val density = LocalDensity.current
            CompositionLocalProvider(
                LocalLayoutDirection provides LayoutDirection.Rtl,
                LocalDensity provides Density(density.density, fontScale = 2f),
            ) {
                MahamTheme(darkTheme = true) { DesignSystemCatalog() }
            }
        }

        compose.onNodeWithText(string(R.string.no_data_found)).assertExists()
        compose.onNodeWithText(string(R.string.internet_error_title)).assertExists()
    }

    @Test
    fun `a picker whose only option was chosen reads as text and opens nothing, one with more options opens its list`() {
        var opened = 0
        show {
            Column {
                PickerField(label = "Assign to", value = "Ops", onClick = { opened++ }, onClear = { opened++ }, isOnlyOption = true)
                PickerField(label = "Shift", value = "Morning", onClick = { opened++ }, onClear = null)
            }
        }

        compose.onNodeWithText("Ops").assertIsDisplayed()
        compose.onNode(hasText("Ops") and hasClickAction()).assertDoesNotExist()
        compose.onNodeWithContentDescription("${string(R.string.clear)}: Assign to").assertDoesNotExist()
        compose.onNodeWithText("Ops").performClick()
        assertEquals(0, opened)
        compose.onNodeWithText("Morning").performClick()
        assertEquals(1, opened)
    }

    @Test
    @Config(qualifiers = "ar")
    fun `every component draws in Arabic`() {
        show { DesignSystemCatalog() }

        assertEquals("غير متوفر في هذا الإصدار بعد", string(R.string.feature_unavailable_title))
        compose.onNodeWithText(string(R.string.no_data_found)).assertExists()
    }

    @Test
    @Config(qualifiers = "ur")
    fun `every component draws in Urdu, with the line height left to the font`() {
        show { DesignSystemCatalog() }

        assertEquals("ڈیوائس کے مطابق", string(R.string.theme_follows_device))
        compose.onNodeWithText(string(R.string.theme_follows_device)).assertExists()
    }

    @Test
    @Config(qualifiers = "hi")
    fun `the native strings exist in Hindi`() {
        assertEquals("इस संस्करण में अभी उपलब्ध नहीं है", string(R.string.feature_unavailable_title))
        assertEquals("पासवर्ड दिखाएँ", string(R.string.show_password))
    }

    @Test
    fun `a loading button ignores taps and a disabled one cannot be tapped`() {
        var taps = 0
        var loading by mutableStateOf(true)
        show {
            Column {
                PrimaryButton(text = "Save", onClick = { taps++ }, loading = loading)
                SecondaryButton(text = "Later", onClick = { taps += 10 }, enabled = false)
            }
        }

        compose.onNodeWithText("Save").performClick()
        assertEquals(0, taps)
        compose.onNodeWithText("Later").assertIsNotEnabled()

        loading = false
        compose.onNodeWithText("Save").performClick()
        assertEquals(1, taps)
    }

    @Test
    fun `a text field shows its helper, then its error, and cuts input at its limit`() {
        val state = TextFieldState()
        var error by mutableStateOf<String?>(null)
        show { MahamTextField(state = state, label = "Name", helper = "As on the ID card", error = error, maxLength = 5) }

        compose.onNodeWithText("As on the ID card").assertIsDisplayed()

        compose.onNode(hasSetTextAction()).performTextInput("Abdullah")
        assertEquals("Abdul", state.text.toString())

        error = "Please enter full name!"
        compose.onNodeWithText("Please enter full name!").assertIsDisplayed()
        compose.onNodeWithText("As on the ID card").assertDoesNotExist()
    }

    @Test
    fun `a password field can be revealed and hidden again, and holds twenty characters`() {
        val state = TextFieldState()
        show { MahamPasswordField(state = state, label = "Password") }

        compose.onNode(hasSetTextAction()).performTextInput("a".repeat(25))
        assertEquals(20, state.text.length)

        compose.onNodeWithContentDescription(string(R.string.show_password)).performClick()
        compose.onNodeWithContentDescription(string(R.string.hide_password)).performClick()
        compose.onNodeWithContentDescription(string(R.string.show_password)).assertIsDisplayed()
    }

    @Test
    fun `a row shows its badge and reports a tap`() {
        var taps = 0
        show {
            ListRow(
                title = "Support",
                subtitle = "Tickets",
                leading = { Avatar(name = "Ahmed Al Khalid", imageUrl = null) },
                badgeCount = 250,
                onClick = { taps++ },
            )
        }

        compose.onNodeWithText("99+", useUnmergedTree = true).assertIsDisplayed()
        compose.onNodeWithContentDescription("Ahmed Al Khalid", useUnmergedTree = true).assertIsDisplayed()
        compose.onNodeWithText("Support").performClick()
        assertEquals(1, taps)
    }

    @Test
    fun `the language picker marks the current language and reports a choice`() {
        var chosen: AppLanguage? = null
        show { LanguagePicker(selected = AppLanguage.HINDI, onSelect = { chosen = it }) }

        AppLanguage.entries.forEach { compose.onNodeWithText(it.nativeName).assertIsDisplayed() }
        compose.onNodeWithText(AppLanguage.HINDI.nativeName).assertIsSelected()
        compose.onNodeWithText(AppLanguage.URDU.nativeName).assertIsNotSelected()

        compose.onNodeWithText(AppLanguage.URDU.nativeName).performClick()
        assertEquals(AppLanguage.URDU, chosen)
    }

    @Test
    fun `the theme picker offers light, dark and the device setting`() {
        var chosen: ThemeMode? = null
        show { ThemeModePicker(selected = ThemeMode.LIGHT, onSelect = { chosen = it }) }

        compose.onNodeWithText(string(R.string.light_mode)).assertIsSelected()
        compose.onNodeWithText(string(R.string.dark_mode)).assertIsNotSelected()

        compose.onNodeWithText(string(R.string.theme_follows_device)).performClick()
        assertEquals(ThemeMode.SYSTEM, chosen)
    }

    @Test
    fun `the language sheet lists the four languages and reports the choice`() {
        var chosen: AppLanguage? = null
        show { LanguagePickerSheet(selected = AppLanguage.ENGLISH, onSelect = { chosen = it }, onDismiss = {}) }

        compose.onNodeWithText(string(R.string.change_language)).assertIsDisplayed()
        compose.onNodeWithText(AppLanguage.ENGLISH.nativeName).assertIsSelected()
        compose.onNodeWithText(AppLanguage.ARABIC.nativeName).performClick()

        assertEquals(AppLanguage.ARABIC, chosen)
    }

    @Test
    fun `the theme sheet reports the choice in dark mode`() {
        var chosen: ThemeMode? = null
        show(dark = true) { ThemeModePickerSheet(selected = ThemeMode.DARK, onSelect = { chosen = it }, onDismiss = {}) }

        compose.onNodeWithText(string(R.string.change_theme)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.dark_mode)).assertIsSelected()
        compose.onNodeWithText(string(R.string.light_mode)).performClick()

        assertEquals(ThemeMode.LIGHT, chosen)
    }

    @Test
    fun `the country sheet finds a country by name or code and reports the choice`() {
        var chosen: Country? = null
        show { CountryPickerSheet(onSelect = { chosen = it }, onDismiss = {}) }

        compose.onNode(hasSetTextAction()).performTextInput("zzzz")
        compose.onNodeWithText(string(R.string.no_data_found)).assertIsDisplayed()

        compose.onNode(hasSetTextAction()).performTextReplacement("965")
        compose.onNodeWithText("Kuwait").performClick()

        assertEquals("KW", chosen?.isoCode)
    }

    @Test
    fun `a notice dialog waits for its one button`() {
        var confirmed = 0
        show { NoticeDialog(title = string(R.string.success), confirmLabel = string(R.string.continue_label), onConfirm = { confirmed++ }) }

        pressBack()
        compose.onNodeWithText(string(R.string.success)).assertIsDisplayed()

        compose.onNodeWithText(string(R.string.continue_label)).performClick()
        assertEquals(1, confirmed)
    }

    @Test
    fun `a confirmation dialog reports the answer`() {
        var confirmed = 0
        var dismissed = 0
        show {
            ConfirmationDialog(
                title = string(R.string.are_you_sure),
                message = "The site will be deleted.",
                confirmLabel = string(R.string.yes_label),
                onConfirm = { confirmed++ },
                onDismiss = { dismissed++ },
                destructive = true,
            )
        }

        compose.onNodeWithText("The site will be deleted.").assertIsDisplayed()
        compose.onNodeWithText(string(R.string.cancel)).performClick()
        compose.onNodeWithText(string(R.string.yes_label)).performClick()

        assertEquals(1 to 1, confirmed to dismissed)
    }

    @Test
    fun `a failure is worded for the user and can be retried`() {
        var retries = 0
        show { ErrorState(error = ApiException.NoConnection(), onRetry = { retries++ }) }

        compose.onNodeWithText(string(R.string.internet_error_title)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.internet_error_description)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.try_again_button_label)).performClick()
        assertEquals(1, retries)
    }

    @Test
    fun `the access-denied view offers the way back`() {
        var back = 0
        show { AccessDeniedState(onGoBack = { back++ }) }

        compose.onNodeWithText(string(R.string.access_denied)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.go_back)).performClick()
        assertEquals(1, back)
    }

    private var list by mutableStateOf(PagedList<String>())
    private var loadMoreCalls = 0
    private var retryCalls = 0

    private fun showList() = show {
        PaginatedList(
            list = list,
            onRefresh = {},
            onLoadMore = { loadMoreCalls++ },
            onRetry = { retryCalls++ },
            key = { it },
        ) { item -> Text(item) }
    }

    @Test
    fun `a paged list shows the first load, then an error with retry, then the empty view`() {
        list = PagedList(phase = PagingPhase.LOADING_FIRST)
        showList()
        compose.onNodeWithContentDescription(string(R.string.loading)).assertIsDisplayed()

        list = PagedList(error = ApiException.Timeout())
        compose.onNodeWithText(string(R.string.timeout_error_message)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.try_again_button_label)).performClick()
        assertEquals(1, retryCalls)

        list = PagedList(endReached = true)
        compose.onNodeWithText(string(R.string.no_data_found)).assertIsDisplayed()
        assertEquals(0, loadMoreCalls)
    }

    @Test
    fun `an empty list with a filter says nothing matches and offers Clear, without one it keeps its own empty view`() {
        var filtered by mutableStateOf(true)
        var cleared = 0
        list = PagedList(endReached = true)
        show {
            PaginatedList(
                list = list,
                onRefresh = {},
                onLoadMore = {},
                onRetry = {},
                empty = { Text("No leave") },
                onClearFilters = { cleared += 1 }.takeIf { filtered },
            ) { item -> Text(item) }
        }

        compose.onNodeWithText(string(R.string.empty_list_no_matches)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.clear)).performClick()
        assertEquals(1, cleared)

        filtered = false
        compose.onNodeWithText("No leave").assertIsDisplayed()
        compose.onNodeWithText(string(R.string.empty_list_no_matches)).assertDoesNotExist()
    }

    @Test
    fun `a paged list asks for the next page when its end is in view, once per page`() {
        list = PagedList(items = listOf("one", "two"))
        showList()
        compose.onNodeWithText("two").assertIsDisplayed()
        assertEquals(1, loadMoreCalls)

        list = list.copy(phase = PagingPhase.LOADING_MORE)
        compose.waitForIdle()
        assertEquals(1, loadMoreCalls)

        list = PagedList(items = listOf("one", "two", "three"))
        compose.onNodeWithText("three").assertIsDisplayed()
        assertEquals(2, loadMoreCalls)

        list = list.copy(endReached = true)
        compose.waitForIdle()
        assertEquals(2, loadMoreCalls)
    }

    @Test
    fun `a paged list that failed on a further page keeps its items and waits for retry`() {
        list = PagedList(items = listOf("one", "two"), error = ApiException.NoConnection())
        showList()

        compose.onNodeWithText("one").assertIsDisplayed()
        compose.onNodeWithText(string(R.string.internet_error_description)).assertIsDisplayed()
        assertEquals(0, loadMoreCalls)

        compose.onNodeWithText(string(R.string.retry)).performClick()
        assertTrue(retryCalls == 1 && loadMoreCalls == 0)
    }

    @Test
    fun `a recent reason fills the field on a tap and shows as chosen while it matches`() {
        val field = TextFieldState()
        show {
            Column {
                RecentReasonChips(reasons = listOf("Left early", "No proof"), field = field)
                MahamTextField(state = field, label = "Reason")
            }
        }

        compose.onNodeWithText(string(R.string.recent_reasons)).assertIsDisplayed()
        compose.onNode(hasText("No proof") and isSelectable()).performClick()
        assertEquals("No proof", field.text.toString())
        compose.onNode(hasText("No proof") and isSelectable()).assertIsSelected()
        compose.onNode(hasText("Left early") and isSelectable()).assertIsNotSelected()

        compose.onNode(hasSetTextAction()).performTextInput(" today")
        compose.onNode(hasText("No proof") and isSelectable()).assertIsNotSelected()
    }

    @Test
    fun `recent reasons draw nothing while there are none`() {
        show { RecentReasonChips(reasons = emptyList(), field = TextFieldState()) }

        compose.onNodeWithText(string(R.string.recent_reasons)).assertDoesNotExist()
    }
}
