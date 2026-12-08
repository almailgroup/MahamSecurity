package solutions.maham.feature.feedback

import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.runtime.snapshotFlow
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import dagger.hilt.android.lifecycle.HiltViewModel
import java.time.ZoneId
import javax.inject.Inject
import kotlin.coroutines.cancellation.CancellationException
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import solutions.maham.R
import solutions.maham.core.feedback.FeedbackDraft
import solutions.maham.core.feedback.FeedbackRating
import solutions.maham.core.feedback.FeedbackTopic
import solutions.maham.core.repository.FeedbackRepository
import solutions.maham.core.time.TimeSource
import solutions.maham.core.time.dayAt
import solutions.maham.designsystem.message.AppMessenger
import solutions.maham.designsystem.message.MessageKind
import solutions.maham.designsystem.text.uiText

/**
 * @property showsAllErrors "Submit Feedback" was tapped before the form was finished: every
 *   missing answer says so.
 */
data class FeedbackUiState(
    val draft: FeedbackDraft = FeedbackDraft(),
    val isSending: Boolean = false,
    val showsAllErrors: Boolean = false,
) {
    val canSend: Boolean
        get() = draft.isValid && !isSending

    val topicMissing: Boolean
        get() = showsAllErrors && draft.topic == null

    val ratingMissing: Boolean
        get() = showsAllErrors && draft.rating == null

    val descriptionMissing: Boolean
        get() = showsAllErrors && draft.description.isBlank()
}

sealed interface FeedbackEvent {
    /** The feedback was received; the screen closes. */
    data object Sent : FeedbackEvent
}

/** "Give Feedback": a topic, a rating and a few words about the app, for every account type. */
@HiltViewModel
class FeedbackViewModel @Inject constructor(
    private val repository: FeedbackRepository,
    private val messenger: AppMessenger,
    private val time: TimeSource,
) : ViewModel() {

    val description = TextFieldState()

    private val choices = MutableStateFlow(Choices())

    private val eventChannel = Channel<FeedbackEvent>(Channel.BUFFERED)

    val events: Flow<FeedbackEvent> = eventChannel.receiveAsFlow()

    val state: StateFlow<FeedbackUiState> = combine(choices, snapshotFlow { description.text.toString() }) { choices, text ->
        FeedbackUiState(FeedbackDraft(choices.topic, choices.rating, text), choices.isSending, choices.showsAllErrors)
    }.stateIn(viewModelScope, SharingStarted.Eagerly, FeedbackUiState())

    fun chooseTopic(topic: FeedbackTopic) {
        choices.update { it.copy(topic = topic) }
    }

    fun chooseRating(rating: FeedbackRating) {
        choices.update { it.copy(rating = rating) }
    }

    /** A tap on "Submit Feedback" before the form is finished: every missing answer says so. */
    fun showAllErrors() = choices.update { it.copy(showsAllErrors = true) }

    fun send() {
        // Read from the field itself: the state can be one frame behind it.
        val draft = FeedbackDraft(choices.value.topic, choices.value.rating, description.text.toString())
        if (!draft.isValid || choices.value.isSending) return
        choices.update { it.copy(isSending = true) }
        viewModelScope.launch {
            try {
                // The Flutter form dates the feedback on the phone's own calendar.
                repository.send(draft.request(time.now().dayAt(ZoneId.systemDefault())))
                messenger.showSuccess(uiText(R.string.feedback_success))
                eventChannel.send(FeedbackEvent.Sent)
            } catch (cancelled: CancellationException) {
                throw cancelled
            } catch (failure: Exception) {
                // The Flutter screen shows the server's reason and then its own words.
                messenger.showError(failure)
                messenger.show(uiText(R.string.feedback_error), MessageKind.ERROR)
            } finally {
                choices.update { it.copy(isSending = false) }
            }
        }
    }

    private data class Choices(
        val topic: FeedbackTopic? = null,
        val rating: FeedbackRating? = null,
        val isSending: Boolean = false,
        val showsAllErrors: Boolean = false,
    )
}
