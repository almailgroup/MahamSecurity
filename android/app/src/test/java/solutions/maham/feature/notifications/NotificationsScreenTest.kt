package solutions.maham.feature.notifications

import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.test.ExperimentalTestApi
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasAnyAncestor
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasScrollToNodeAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isDialog
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performCustomAccessibilityActionWithLabel
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.swipeLeft
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import java.time.ZoneId
import kotlin.time.Duration
import kotlin.time.Duration.Companion.days
import kotlin.time.Duration.Companion.hours
import kotlin.time.Duration.Companion.minutes
import kotlin.time.Instant
import org.junit.Assert.assertEquals
import org.junit.Test
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import solutions.maham.R
import solutions.maham.core.model.AccountType
import solutions.maham.core.model.AppNotification
import solutions.maham.core.model.NotificationLeave
import solutions.maham.core.model.NotificationType
import solutions.maham.core.model.PersonSummary
import solutions.maham.core.network.ApiException
import solutions.maham.core.paging.PagedList
import solutions.maham.core.paging.PagingPhase
import solutions.maham.core.time.AgeGroup
import solutions.maham.designsystem.text.LocalTimeSource
import solutions.maham.designsystem.theme.MahamTheme
import solutions.maham.testing.ScreenTest
import solutions.maham.testing.TestTime

class NotificationsScreenTest : ScreenTest() {

    private val kuwait = ZoneId.of("Asia/Kuwait")

    // 15:00 in Kuwait on the 10th of March.
    private val time = TestTime(Instant.parse("2026-03-10T12:00:00Z"))

    private val opened = mutableListOf<String?>()
    private val unfolded = mutableListOf<String?>()
    private val deleteAsked = mutableListOf<String?>()
    private var readAll = 0
    private var deleteAll = 0
    private var confirmed = 0
    private var dismissed = 0
    private var retries = 0
    private var back = 0

    private fun leave(id: String, age: Duration, read: Boolean = false, sender: String = "omar") = AppNotification(
        id = id,
        notificationType = NotificationType.LEAVE_APPLIED.value,
        isRead = read,
        createdAt = time.now - age,
        sender = PersonSummary(name = sender),
        leaves = NotificationLeave(id = "leave-$id", totalDays = 2.0),
    )

    private fun state(items: List<AppNotification>, change: (NotificationsUiState) -> NotificationsUiState = { it }) = change(
        NotificationsUiState(
            list = PagedList(items = items, endReached = true),
            zone = kuwait,
            viewer = AccountType.COMPANY,
            viewerId = "me",
        ),
    )

    @Composable
    private fun Notifications(state: NotificationsUiState) {
        CompositionLocalProvider(LocalTimeSource provides time) {
            NotificationsContent(
                state = state,
                senderImageUrl = { null },
                onBack = { back++ },
                onRefresh = {},
                onLoadMore = {},
                onRetry = { retries++ },
                onOpen = { opened += it.id },
                onReadMore = { unfolded += it.id },
                onDelete = { deleteAsked += it.id },
                onMarkAllRead = { readAll++ },
                onDeleteAll = { deleteAll++ },
                onConfirmDelete = { confirmed++ },
                onDismissDialog = { dismissed++ },
            )
        }
    }

    private fun show(state: NotificationsUiState) = compose.setContent { MahamTheme { Notifications(state) } }

    /** The card of the leave request that [sender] sent. */
    private fun card(sender: String) = hasText(string(R.string.total_days_leave_request_submitted, sender, "2"))

    private val unread = SemanticsMatcher.expectValue(SemanticsProperties.StateDescription, "Unread")

    // Tall enough for all three cards, each with its row of compact actions.
    @Test
    @Config(qualifiers = "h800dp")
    fun `notifications stand under the heading of their age, with title, text and how long ago`() {
        show(
            state(
                listOf(
                    leave("n-1", 5.minutes, sender = "Omar"),
                    leave("n-2", 3.hours, sender = "Sara"),
                    leave("n-3", 1.days, sender = "Huda"),
                ),
            ),
        )

        compose.onNodeWithText(string(R.string.notification_screen_title)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.today)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.yesterday)).assertIsDisplayed()
        compose.onAllNodesWithText(string(R.string.leave_applied)).assertCountEquals(3)
        compose.onNode(card("Omar")).assertIsDisplayed().assert(hasText(string(R.string.time_minutes_short, 5)))
        compose.onNode(card("Sara")).assert(hasText(string(R.string.time_hours_short, 3)))
        compose.onNode(card("Huda")).assert(hasText(string(R.string.time_days_short, 1)))
    }

    @Test
    fun `an unread notification says so, a read one does not`() {
        show(state(listOf(leave("n-1", 5.minutes, sender = "Omar"), leave("n-2", 6.minutes, read = true, sender = "Sara"))))

        compose.onNode(card("Omar")).assert(unread)
        compose.onAllNodes(unread).assertCountEquals(1)
    }

    @Test
    fun `tapping a notification opens it`() {
        show(state(listOf(leave("n-1", 5.minutes, sender = "Omar"), leave("n-2", 6.minutes, sender = "Sara"))))

        compose.onNode(card("Sara")).performClick()

        assertEquals(listOf<String?>("n-2"), opened)
    }

    @OptIn(ExperimentalTestApi::class)
    @Test
    fun `the delete action of a notification asks to delete it`() {
        show(state(listOf(leave("n-1", 5.minutes, sender = "Omar"))))

        compose.onNode(card("Omar")).performCustomAccessibilityActionWithLabel(string(R.string.delete))

        assertEquals(listOf<String?>("n-1"), deleteAsked)
    }

    @Test
    fun `swiping a notification towards the start asks to delete it and leaves it in place`() {
        show(state(listOf(leave("n-1", 5.minutes, sender = "Omar"))))

        compose.onNode(card("Omar")).performTouchInput { swipeLeft() }
        compose.waitForIdle()

        assertEquals(listOf<String?>("n-1"), deleteAsked)
        compose.onNode(card("Omar")).assertIsDisplayed()
    }

    // Real text layout: the default one of the test runtime never wraps, so nothing would overflow.
    @GraphicsMode(GraphicsMode.Mode.NATIVE)
    @Test
    fun `a long text is folded, and unfolding it counts as reading`() {
        val long = AppNotification(
            id = "n-1",
            notificationType = NotificationType.TASK_REMINDER.value,
            isRead = false,
            createdAt = time.now - 5.minutes,
            message = "Please check the car park on level two before the end of your shift. ".repeat(4),
        )
        show(state(listOf(long)))

        compose.onNodeWithText(string(R.string.read_more).trim(), ignoreCase = true).performClick()

        assertEquals(listOf<String?>("n-1"), unfolded)
        assertEquals(emptyList<String?>(), opened)
        compose.onNodeWithText(string(R.string.read_less).trim(), ignoreCase = true).performClick()
        compose.onNodeWithText(string(R.string.read_more).trim(), ignoreCase = true).assertExists()
        compose.onNodeWithText(string(R.string.read_less).trim(), ignoreCase = true).assertDoesNotExist()
        assertEquals("folding it again tells nobody", 1, unfolded.size)
    }

    @Test
    fun `a short text has nothing to unfold`() {
        show(state(listOf(leave("n-1", 5.minutes))))

        compose.onNodeWithText(string(R.string.read_more).trim(), ignoreCase = true).assertDoesNotExist()
    }

    @Test
    fun `the menu offers Read All and Delete All`() {
        show(state(listOf(leave("n-1", 5.minutes))))

        compose.onNodeWithContentDescription(string(R.string.more_options)).performClick()
        compose.onNodeWithText(string(R.string.read_all_label)).performClick()
        compose.onNodeWithContentDescription(string(R.string.more_options)).performClick()
        compose.onNodeWithText(string(R.string.delete_all_label)).performClick()

        assertEquals(listOf(1, 1), listOf(readAll, deleteAll))
    }

    @Test
    fun `an empty list says so and has no menu`() {
        show(state(emptyList()))

        compose.onNodeWithText(string(R.string.empty_notifications_title)).assertIsDisplayed()
        compose.onNodeWithText(string(R.string.empty_notifications_description)).assertIsDisplayed()
        compose.onNodeWithContentDescription(string(R.string.more_options)).assertDoesNotExist()
    }

    @Test
    fun `the first load shows the progress`() {
        show(state(emptyList()) { it.copy(list = PagedList(phase = PagingPhase.LOADING_FIRST)) })
        compose.onNodeWithContentDescription(string(R.string.loading)).assertIsDisplayed()
    }

    @Test
    fun `a list that could not be loaded offers to try again`() {
        show(state(emptyList()) { it.copy(list = PagedList(error = ApiException.NoConnection())) })

        compose.onNodeWithText(string(R.string.internet_error_title)).assertIsDisplayed()
        compose.onNode(hasText(string(R.string.try_again_button_label)) and hasClickAction()).performClick()

        assertEquals(1, retries)
    }

    @Test
    fun `deleting one asks with the question for one`() {
        show(state(listOf(leave("n-1", 5.minutes))) { it.copy(dialog = NotificationsDialog.DeleteOne("n-1")) })

        compose.onNode(hasText(string(R.string.are_you_sure_want_to_delete_notification)) and hasAnyAncestor(isDialog()))
            .assertIsDisplayed()
        compose.onNode(hasText(string(R.string.delete)) and hasClickAction() and hasAnyAncestor(isDialog())).performClick()
        compose.onNode(hasText(string(R.string.cancel)) and hasClickAction() and hasAnyAncestor(isDialog())).performClick()

        assertEquals(listOf(1, 1), listOf(confirmed, dismissed))
    }

    @Test
    fun `deleting all asks with the question for all`() {
        show(state(listOf(leave("n-1", 5.minutes))) { it.copy(dialog = NotificationsDialog.DeleteAll) })

        compose.onNode(hasText(string(R.string.are_you_sure_want_to_delete_all_notification)) and hasAnyAncestor(isDialog()))
            .assertIsDisplayed()
    }

    @Test
    fun `while the server is asked the screen shows that it is busy`() {
        show(state(listOf(leave("n-1", 5.minutes))) { it.copy(isWorking = true) })

        compose.onNode(
            SemanticsMatcher.expectValue(SemanticsProperties.ContentDescription, listOf(string(R.string.loading))) and
                hasAnyAncestor(isDialog()),
        ).assertIsDisplayed()
    }

    @Test
    fun `the back arrow leaves the list`() {
        show(state(listOf(leave("n-1", 5.minutes))))

        compose.onNodeWithContentDescription(string(R.string.go_back)).performClick()

        assertEquals(1, back)
    }

    @Test
    fun `the list draws in the dark, right to left and at twice the text size`() {
        val items = listOf(leave("n-1", 5.minutes, sender = "Omar")) +
            (2..12).map { leave("n-$it", it.days, read = it % 2 == 0, sender = "Guard $it") }
        compose.setContent {
            val density = LocalDensity.current
            CompositionLocalProvider(
                LocalLayoutDirection provides LayoutDirection.Rtl,
                LocalDensity provides Density(density.density, fontScale = 2f),
            ) {
                MahamTheme(darkTheme = true) { Notifications(state(items)) }
            }
        }

        compose.onNode(card("Omar")).assertIsDisplayed()
        compose.onNode(hasScrollToNodeAction()).performScrollToNode(card("Guard 12"))
        compose.onNode(card("Guard 12")).performClick()

        assertEquals(listOf<String?>("n-12"), opened)
    }

    @Test
    fun `rows keep the server's order, one heading per age group, undated ones without a heading`() {
        val now = time.now
        val rows = notificationRows(
            listOf(
                leave("a", 1.hours),
                leave("b", 2.hours),
                leave("c", 1.days),
                leave("d", 5.days),
                leave("e", 20.days),
                leave("f", 90.days),
                AppNotification(id = "g"),
                AppNotification(id = null),
                AppNotification(id = ""),
            ),
            now,
            kuwait,
        )

        assertEquals(
            listOf(
                "heading-TODAY", "a", "b",
                "heading-YESTERDAY", "c",
                "heading-LAST_SEVEN_DAYS", "d",
                "heading-LAST_THIRTY_DAYS", "e",
                "heading-OLDER", "f",
                "g", "entry-7", "entry-8",
            ),
            rows.map { it.key },
        )
        assertEquals(AgeGroup.entries.size - 1, rows.count { it is NotificationRow.Heading })
        assertEquals(rows.size, rows.map { it.key }.toSet().size)
    }
}
