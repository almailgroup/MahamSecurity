import Foundation
import MahamCore
import Testing
@testable import MahamFeatures

@Suite("Recent reject reasons")
struct RecentReasonsTests {
    @Test("the newest reason comes first, trimmed, once in any letter case, three at most")
    func adding() {
        #expect(RecentReasons.adding(" Late ", to: []) == ["Late"])
        #expect(RecentReasons.adding("late", to: ["Late", "Absent"]) == ["late", "Absent"])
        #expect(RecentReasons.adding("New", to: ["A", "B", "C"]) == ["New", "A", "B"])
        #expect(RecentReasons.adding("   ", to: ["A"]) == ["A"])
    }

    @Test("the reasons are kept in the preferences and go at sign-out")
    func kept() {
        let preferences = InMemoryPreferencesStore()
        let reasons = RecentReasons(preferences: preferences)
        #expect(reasons.all.isEmpty)

        reasons.remember("Late again")
        reasons.remember("Not at post")
        #expect(RecentReasons(preferences: preferences).all == ["Not at post", "Late again"])

        preferences.removeAll(keeping: PreferenceKey.keptAtSignOut)
        #expect(reasons.all.isEmpty)
    }

    @Test("unreadable stored reasons read as none")
    func unreadable() {
        let preferences = InMemoryPreferencesStore()
        preferences.set(Data("not json".utf8), forKey: PreferenceKey.recentRejectReasons)
        #expect(RecentReasons(preferences: preferences).all.isEmpty)
    }
}
