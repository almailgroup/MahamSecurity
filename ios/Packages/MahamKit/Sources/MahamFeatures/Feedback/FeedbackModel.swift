import Foundation
import Observation
import MahamCore

/// The feedback form's fields, top to bottom.
public enum FeedbackField: Hashable, Sendable {
    case topic, rating, description
}

/// "Give Feedback" under Settings, for every account type: a topic, a rating and a
/// description of at most 300 characters. All three are needed before it is sent; a tap
/// on "Submit" before that says which is missing.
@MainActor
@Observable
public final class FeedbackModel {
    /// The Flutter field's `maxLength`.
    public nonisolated static let descriptionLimit = 300

    public private(set) var topic: FeedbackTopic?
    public private(set) var rating: FeedbackRating?
    public private(set) var description = ""
    public private(set) var isSending = false
    /// Shows every missing field once "Submit" is tapped.
    public private(set) var check = FormCheck<FeedbackField>()

    @ObservationIgnored private let navigation: NavigationState
    @ObservationIgnored private let messages: MessageCenter
    @ObservationIgnored private let feedback: any FeedbackRepository
    @ObservationIgnored private let timekeeper: Timekeeper
    @ObservationIgnored private let timeZone: TimeZone

    /// - Parameter timeZone: The zone of the day sent with the feedback: the device's, as
    ///   in the Flutter app.
    public init(
        navigation: NavigationState,
        messages: MessageCenter,
        feedback: any FeedbackRepository,
        timekeeper: Timekeeper = .system,
        timeZone: TimeZone = .current
    ) {
        self.navigation = navigation
        self.messages = messages
        self.feedback = feedback
        self.timekeeper = timekeeper
        self.timeZone = timeZone
    }

    public var topics: [FeedbackTopic] { FeedbackTopic.allCases }

    public var ratings: [FeedbackRating] { FeedbackRating.allCases }

    public func select(_ topic: FeedbackTopic) {
        self.topic = topic
    }

    public func select(_ rating: FeedbackRating) {
        self.rating = rating
    }

    /// Text beyond the limit is cut off, as the Flutter field does while typing.
    public func setDescription(_ text: String) {
        let limited = String(text.prefix(Self.descriptionLimit))
        guard limited != description else { return }
        description = limited
    }

    public var topicError: DisplayText? {
        check.shows(topic == nil ? .key(.errorExtraInputRequired) : nil)
    }

    public var ratingError: DisplayText? {
        check.shows(rating == nil ? .key(.errorExtraInputRequired) : nil)
    }

    public var descriptionError: DisplayText? {
        check.shows(isDescriptionValid ? nil : .key(.errorExtraInputRequired))
    }

    private var isDescriptionValid: Bool {
        !InputValidator.dartTrimmed(description).isEmpty && description.count <= Self.descriptionLimit
    }

    var invalidFields: [FeedbackField] {
        FormCheck.failing((.topic, topic == nil), (.rating, rating == nil), (.description, !isDescriptionValid))
    }

    /// A topic and a rating are chosen and the description has text.
    public var canSubmit: Bool {
        !isSending && invalidFields.isEmpty
    }

    /// Sends the feedback. On success the screen closes with a thank-you; a failure keeps
    /// what was written. An unfinished form shows what is missing.
    public func submit() async {
        guard !isSending, check.attempt(invalidFields), let topic, let rating else { return }
        isSending = true
        defer { isSending = false }
        let draft = FeedbackDraft(
            rating: rating,
            topic: topic,
            description: InputValidator.dartTrimmed(description),
            date: dayText(timekeeper.now())
        )
        do {
            try await feedback.sendFeedback(draft)
            messages.showSuccess(.key(.feedbackSuccess))
            navigation.pop()
        } catch is CancellationError {
            return
        } catch {
            messages.show(.key(.feedbackError), kind: .error)
        }
    }

    private func dayText(_ date: Date) -> String {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = timeZone
        let parts = calendar.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", parts.year ?? 0, parts.month ?? 0, parts.day ?? 0)
    }
}

public extension FeedbackTopic {
    var title: LKey {
        switch self {
        case .feature: return .feature
        case .suggestion: return .suggestion
        case .bug: return .bug
        case .other: return .other
        }
    }
}

public extension FeedbackRating {
    var title: LKey {
        switch self {
        case .verySad: return .verySad
        case .sad: return .sad
        case .neutral: return .neutral
        case .happy: return .happy
        case .veryHappy: return .veryHappy
        }
    }
}
