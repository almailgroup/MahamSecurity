/// Text that exists only in the native app. The strings are in the app target's
/// `Resources/Native.xcstrings`, in English, Arabic, Hindi and Urdu.
///
/// To add one: add the entry with all four languages to that catalog, declare its key here,
/// and add the key to `LKey.nativeKeys` so the catalog test covers it.
public extension LKey {
    /// Title of the screen shown for a destination whose feature is not built yet.
    static let featureUnavailableTitle = LKey("featureUnavailableTitle", table: nativeTable)
    static let featureUnavailableMessage = LKey("featureUnavailableMessage", table: nativeTable)
    /// Shown instead of the app when the build carries no usable server settings.
    static let configurationErrorTitle = LKey("configurationErrorTitle", table: nativeTable)
    static let configurationErrorMessage = LKey("configurationErrorMessage", table: nativeTable)
    /// Spoken labels of the button that reveals or hides a password.
    static let showPassword = LKey("showPassword", table: nativeTable)
    static let hidePassword = LKey("hidePassword", table: nativeTable)
    static let loading = LKey("loading", table: nativeTable)
    /// The third appearance choice, next to `lightMode` and `darkMode`.
    static let themeFollowsDevice = LKey("themeFollowsDevice", table: nativeTable)

    static let nativeTable = "Native"

    static let nativeKeys: [LKey] = [
        .featureUnavailableTitle,
        .featureUnavailableMessage,
        .configurationErrorTitle,
        .configurationErrorMessage,
        .showPassword,
        .hidePassword,
        .loading,
        .themeFollowsDevice,
    ]
}
