import Foundation
import MahamFeatures
import Security

/// A Keychain call that failed. `status` is the `OSStatus` of the Security framework.
struct KeychainError: Error, Equatable {
    let status: OSStatus
}

/// The session tokens' home: generic-password items of this app only.
///
/// Items are readable after the first unlock so that a notification arriving while the
/// phone is locked can still make an authorised request, and they stay on this device:
/// they are not part of a backup restored to another phone.
final class KeychainSecureStorage: SecureStorage {
    private let service: String

    init(service: String = "solutions.maham.session") {
        self.service = service
    }

    func data(forKey key: String) throws -> Data? {
        var query: [String: Any] = itemQuery(forKey: key)
        query[kSecReturnData as String] = true
        query[kSecMatchLimit as String] = kSecMatchLimitOne

        var item: CFTypeRef?
        let status: OSStatus = SecItemCopyMatching(query as CFDictionary, &item)
        switch status {
        case errSecSuccess:
            return item as? Data
        case errSecItemNotFound:
            return nil
        default:
            throw KeychainError(status: status)
        }
    }

    func setData(_ data: Data, forKey key: String) throws {
        let query: [String: Any] = itemQuery(forKey: key)
        let attributes: [String: Any] = [
            kSecValueData as String: data,
            kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly,
        ]

        var status: OSStatus = SecItemUpdate(query as CFDictionary, attributes as CFDictionary)
        if status == errSecItemNotFound {
            let item: [String: Any] = query.merging(attributes) { _, new in new }
            status = SecItemAdd(item as CFDictionary, nil)
        }
        guard status == errSecSuccess else { throw KeychainError(status: status) }
    }

    func removeData(forKey key: String) throws {
        let status: OSStatus = SecItemDelete(itemQuery(forKey: key) as CFDictionary)
        guard status == errSecSuccess || status == errSecItemNotFound else {
            throw KeychainError(status: status)
        }
    }

    private func itemQuery(forKey key: String) -> [String: Any] {
        [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: key,
        ]
    }
}
