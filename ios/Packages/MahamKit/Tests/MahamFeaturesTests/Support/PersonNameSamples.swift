import Foundation

/// Names the server's `PERSON_NAME_PATTERN` takes and refuses, for every form that sends a
/// person's name.
enum PersonNameSamples {
    static let accepted = ["Abdullah Al-Sabah", "Anne-Marie"]
    static let refused = ["-Ali", " -Ali", "---", "Ali2", "O'Brien"]
}
