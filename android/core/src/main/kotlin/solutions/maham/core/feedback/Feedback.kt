package solutions.maham.core.feedback

import java.time.LocalDate
import kotlinx.serialization.Serializable

/** What the feedback is about: the server's `FeedbackTopic`. */
enum class FeedbackTopic(val value: Int) {
    FEATURE(1),
    SUGGESTION(2),
    BUG(3),
    OTHER(4),
}

/** How the user feels, from very sad to very happy: the server's `FeedbackRating`. */
enum class FeedbackRating(val value: Int, val emoji: String) {
    VERY_SAD(1, "😢"),
    SAD(2, "😟"),
    NEUTRAL(3, "😐"),
    HAPPY(4, "🙂"),
    VERY_HAPPY(5, "😊"),
}

/**
 * The "Give Feedback" form. A topic, a rating and a description are all required; the
 * description is at most [MAX_DESCRIPTION_LENGTH] characters, as the server allows.
 */
data class FeedbackDraft(
    val topic: FeedbackTopic? = null,
    val rating: FeedbackRating? = null,
    val description: String = "",
) {
    val isValid: Boolean
        get() = topic != null && rating != null && description.trim().isNotEmpty() && description.length <= MAX_DESCRIPTION_LENGTH

    /**
     * The body of `POST feedback/add-feedback`, dated [today] on the phone's calendar as the
     * Flutter form dates it. Call it only while [isValid].
     */
    fun request(today: LocalDate): FeedbackRequest = FeedbackRequest(
        rating = requireNotNull(rating).value,
        topic = requireNotNull(topic).value,
        description = description.trim(),
        date = today.toString(),
    )

    companion object {
        const val MAX_DESCRIPTION_LENGTH = 300
    }
}

/** @property date `yyyy-MM-dd`. */
@Serializable
data class FeedbackRequest(val rating: Int, val topic: Int, val description: String, val date: String)
