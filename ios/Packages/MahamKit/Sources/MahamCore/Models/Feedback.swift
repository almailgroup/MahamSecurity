import Foundation

/// What a piece of feedback is about. The raw value is the server's `topic`.
public enum FeedbackTopic: Int, Sendable, Hashable, CaseIterable, Identifiable {
    case feature = 1
    case suggestion = 2
    case bug = 3
    case other = 4

    public var id: Int { rawValue }
}

/// How the user feels about the app, from very sad to very happy. The raw value is the
/// server's `rating`.
public enum FeedbackRating: Int, Sendable, Hashable, CaseIterable, Identifiable {
    case verySad = 1
    case sad = 2
    case neutral = 3
    case happy = 4
    case veryHappy = 5

    public var id: Int { rawValue }

    /// The face shown on the rating's button, the same in every language.
    public var emoji: String {
        switch self {
        case .verySad: return "😢"
        case .sad: return "😟"
        case .neutral: return "😐"
        case .happy: return "🙂"
        case .veryHappy: return "😊"
        }
    }
}

/// What "Submit Feedback" sends (`POST /feedback/add-feedback`).
public struct FeedbackDraft: Sendable, Hashable {
    public var rating: FeedbackRating
    public var topic: FeedbackTopic
    public var description: String
    /// The day it was written, `yyyy-MM-dd`.
    public var date: String

    public init(rating: FeedbackRating, topic: FeedbackTopic, description: String, date: String) {
        self.rating = rating
        self.topic = topic
        self.description = description
        self.date = date
    }

    var body: JSONValue {
        .object([
            "rating": .int(rating.rawValue),
            "topic": .int(topic.rawValue),
            "description": .string(description),
            "date": .string(date),
        ])
    }
}
