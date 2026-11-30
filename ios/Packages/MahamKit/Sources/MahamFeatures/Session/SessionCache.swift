import Foundation
import MahamCore

/// The part of the session that is kept in preferences: the intro flag, the signed-in user
/// and the permission keys of their role. The tokens are not here; they are in secure
/// storage.
struct SessionCache: Sendable {
    let preferences: any PreferencesStore

    var showsIntro: Bool {
        preferences.bool(forKey: PreferenceKey.showIntro) ?? true
    }

    func completeIntro() {
        preferences.set(false, forKey: PreferenceKey.showIntro)
    }

    func user() -> User? {
        guard let data = preferences.data(forKey: PreferenceKey.user) else { return nil }
        return try? JSONDecoder().decode(User.self, from: data)
    }

    func save(user: User) {
        guard let data = try? JSONEncoder().encode(user) else { return }
        preferences.set(data, forKey: PreferenceKey.user)
    }

    func permissions() -> PermissionSet {
        guard let data = preferences.data(forKey: PreferenceKey.rolePermissionList),
              let stored = try? JSONDecoder().decode(PermissionSet.self, from: data) else {
            return .empty
        }
        return stored
    }

    func save(permissions: PermissionSet) {
        guard !permissions.isEmpty, let data = try? JSONEncoder().encode(permissions) else {
            preferences.removeValue(forKey: PreferenceKey.rolePermissionList)
            return
        }
        preferences.set(data, forKey: PreferenceKey.rolePermissionList)
    }

    /// Removes everything that belongs to the account and keeps what belongs to the device.
    func clearSession() {
        preferences.removeAll(keeping: PreferenceKey.keptAtSignOut)
    }
}
