package solutions.maham.feature.feedback

import kotlin.time.Instant
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import solutions.maham.R
import solutions.maham.core.feedback.FeedbackRating
import solutions.maham.core.feedback.FeedbackRequest
import solutions.maham.core.feedback.FeedbackTopic
import solutions.maham.designsystem.message.AppMessage
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText
import solutions.maham.feature.auth.httpFailure
import solutions.maham.feature.auth.record
import solutions.maham.feature.auth.type
import solutions.maham.navigation.MainDispatcherRule
import solutions.maham.testing.ScriptedFeedbackRepository
import solutions.maham.testing.TestTime

@OptIn(ExperimentalCoroutinesApi::class)
class FeedbackViewModelTest {

    @get:Rule
    val mainDispatcher = MainDispatcherRule()

    private val server = ScriptedFeedbackRepository()
    private val messenger = AppMessenger()
    private val time = TestTime(Instant.parse("2026-12-02T09:00:00Z"))

    @Test
    fun `submit waits for a topic, a rating and a description`() = runTest {
        val viewModel = FeedbackViewModel(server, messenger, time)

        assertFalse(viewModel.state.value.canSend)
        viewModel.chooseTopic(FeedbackTopic.SUGGESTION)
        viewModel.chooseRating(FeedbackRating.NEUTRAL)
        assertFalse(viewModel.state.value.canSend)
        viewModel.description.type("   ")
        assertFalse(viewModel.state.value.canSend)
        viewModel.send()
        assertTrue(server.sent.isEmpty())

        viewModel.description.type("Dark mode please")
        assertTrue(viewModel.state.value.canSend)
    }

    @Test
    fun `Submit before the form is finished marks each missing answer, and an answer clears its mark`() = runTest {
        val viewModel = FeedbackViewModel(server, messenger, time)
        val untouched = viewModel.state.value
        assertFalse(untouched.topicMissing || untouched.ratingMissing || untouched.descriptionMissing)

        viewModel.showAllErrors()

        with(viewModel.state.value) {
            assertTrue(topicMissing && ratingMissing && descriptionMissing)
        }
        viewModel.chooseTopic(FeedbackTopic.SUGGESTION)
        viewModel.description.type("Bigger buttons")
        with(viewModel.state.value) {
            assertFalse(topicMissing)
            assertTrue(ratingMissing)
            assertFalse(descriptionMissing)
        }
        assertTrue(server.sent.isEmpty())
    }

    @Test
    fun `sending dates the feedback, thanks the user and closes`() = runTest {
        val viewModel = FeedbackViewModel(server, messenger, time)
        val shown = record(messenger)
        viewModel.chooseTopic(FeedbackTopic.BUG)
        viewModel.chooseRating(FeedbackRating.VERY_SAD)
        viewModel.description.type(" Crash on start ")

        viewModel.send()

        assertEquals(listOf(FeedbackRequest(rating = 1, topic = 3, description = "Crash on start", date = "2026-12-02")), server.sent)
        assertEquals(listOf(AppMessage(uiText(R.string.feedback_success), MessageKind.SUCCESS)), shown)
        assertEquals(FeedbackEvent.Sent, viewModel.events.first())
    }

    @Test
    fun `a refused feedback stays on screen with the server's text`() = runTest {
        server.failure = httpFailure(400, "Too long")
        val viewModel = FeedbackViewModel(server, messenger, time)
        val shown = record(messenger)
        viewModel.chooseTopic(FeedbackTopic.OTHER)
        viewModel.chooseRating(FeedbackRating.HAPPY)
        viewModel.description.type("Thanks")

        viewModel.send()

        assertFalse(viewModel.state.value.isSending)
        assertEquals(listOf(MessageKind.ERROR, MessageKind.ERROR), shown.map { it.kind })
        assertEquals(AppMessage(uiText(R.string.feedback_error), MessageKind.ERROR), shown.last())
    }
}
