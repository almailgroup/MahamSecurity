import Foundation
import Observation
import MahamCore

/// Where the device's position stands while a penalty is being written.
public enum PenaltyLocationState: Sendable, Hashable {
    /// The owner sends no position.
    case notNeeded
    case locating
    /// The user does not let the app use the position, or it is switched off.
    case denied
    /// The address is empty when none could be found for the position.
    case found(address: String)
    /// No position arrived.
    case unavailable
}

/// The penalty sheet of a day that was not done (Flutter `showAddPenaltySheet` with
/// `isTaskDetails`): the guard is fixed; the user picks a penalty option, confirms or
/// types the amount and writes a comment. Everyone but the owner sends their position
/// with it.
@MainActor
@Observable
public final class TaskPenaltyFormModel {
    public static let maximumAmount = 99_999.99
    public static let commentsMinimum = 5

    public let request: TaskPenaltyRequest
    public let requiresLocation: Bool
    public private(set) var location: PenaltyLocationState
    public private(set) var options: [PenaltyOption] = []
    public private(set) var isLoadingOptions = false
    public private(set) var selectedOption: PenaltyOption?
    public private(set) var amount: String = ""
    public var comments: String = ""
    public private(set) var hasTriedToSubmit = false
    public private(set) var isSubmitting = false
    /// Shown at the foot of the sheet: why the penalty was not saved.
    public private(set) var failure: DisplayText?
    /// Set once the penalty is saved: the sheet closes.
    public private(set) var isFinished = false

    @ObservationIgnored private let tasks: any TaskRepository
    @ObservationIgnored private let locationService: any LocationService
    @ObservationIgnored private let addresses: any AddressLookup
    @ObservationIgnored private var position: DevicePosition?
    @ObservationIgnored private var hasStarted = false

    public init(
        request: TaskPenaltyRequest,
        session: SessionStore,
        tasks: any TaskRepository,
        location: any LocationService,
        addresses: any AddressLookup
    ) {
        self.request = request
        self.requiresLocation = session.accountType != .company
        self.location = session.accountType == .company ? .notNeeded : .locating
        self.tasks = tasks
        self.locationService = location
        self.addresses = addresses
    }

    /// Loads the options and, where needed, finds the position, once.
    public func start() async {
        guard !hasStarted else { return }
        hasStarted = true
        async let located: Void = locate()
        await loadOptions()
        await located
    }

    private func loadOptions() async {
        isLoadingOptions = true
        defer { isLoadingOptions = false }
        // Without the list the field stays empty, as in the Flutter picker.
        options = (try? await tasks.activePenaltyOptions()) ?? []
    }

    private func locate() async {
        guard requiresLocation else { return }
        location = .locating
        do {
            guard let found = try await DeviceLocator(service: locationService).locate() else {
                location = .unavailable
                return
            }
            position = found
            let address = await addresses.address(at: found)
            location = .found(address: address?.fullAddress ?? "")
        } catch {
            location = .denied
        }
    }

    // MARK: Fields

    /// Picking an option with a preset amount fills the amount, which stays editable; an
    /// option without one empties it.
    public func selectOption(_ option: PenaltyOption) {
        selectedOption = option
        amount = option.formattedAmount ?? ""
    }

    /// Keeps digits with at most one point and two decimals, as the Flutter field does.
    public func setAmount(_ text: String) {
        let western = Self.westernDigits(text)
        guard Self.isAmountInput(western) else { return }
        amount = western
    }

    /// The Arabic and Urdu keyboards type their own digits and decimal sign; the amount
    /// is sent with Western ones.
    static func westernDigits(_ text: String) -> String {
        String(text.unicodeScalars.map { (scalar: Unicode.Scalar) -> Character in
            switch scalar.value {
            case 0x0660...0x0669: return Character(String(scalar.value - 0x0660))
            case 0x06F0...0x06F9: return Character(String(scalar.value - 0x06F0))
            case 0x066B, 0x002C: return "."
            default: return Character(scalar)
            }
        })
    }

    static func isAmountInput(_ text: String) -> Bool {
        let parts = text.split(separator: ".", omittingEmptySubsequences: false)
        guard parts.count <= 2 else { return false }
        guard parts.allSatisfy({ part in part.allSatisfy { $0.isASCII && $0.isNumber } }) else { return false }
        return parts.count < 2 || parts[1].count <= 2
    }

    public var optionError: DisplayText? {
        hasTriedToSubmit && selectedOption == nil ? .key(.penaltyPleaseSelectOption) : nil
    }

    public var amountError: DisplayText? {
        guard hasTriedToSubmit else { return nil }
        let trimmed = amount.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.isEmpty { return .key(.penaltyPleaseEnterAmount) }
        let digits = trimmed.replacingOccurrences(of: ".", with: "")
        guard !digits.isEmpty, digits.allSatisfy({ $0.isASCII && $0.isNumber }), let value = Double(trimmed) else {
            return .key(.penaltyEnterValidAmount)
        }
        if value <= 0 || value > Self.maximumAmount { return .key(.penaltyAmountRangeError) }
        return nil
    }

    public var commentsError: DisplayText? {
        guard hasTriedToSubmit else { return nil }
        let trimmed = comments.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.isEmpty { return .key(.penaltyPleaseEnterComments) }
        if trimmed.count < Self.commentsMinimum { return .key(.penaltyCommentsMinLength) }
        return nil
    }

    public func optionLabel(_ option: PenaltyOption, language: AppLanguage) -> String {
        option.pickerLabel(languageCode: language.code)
    }

    // MARK: Saving

    /// Checks the form, then stores the penalty on the day.
    public func submit() async {
        guard !isSubmitting, !isFinished else { return }
        hasTriedToSubmit = true
        failure = nil
        guard optionError == nil, amountError == nil, commentsError == nil, let option = selectedOption,
              let value = Double(amount.trimmingCharacters(in: .whitespacesAndNewlines))
        else { return }
        if requiresLocation && position == nil {
            failure = .key(.locationRequired)
            return
        }
        isSubmitting = true
        defer { isSubmitting = false }
        do {
            try await tasks.applyPenalty(TaskPenaltyDraft(
                dayID: request.dayID,
                personID: request.personID,
                optionID: option.id,
                amount: value,
                comments: comments.trimmingCharacters(in: .whitespacesAndNewlines),
                latitude: requiresLocation ? position?.latitude : nil,
                longitude: requiresLocation ? position?.longitude : nil
            ))
            isFinished = true
        } catch {
            if error is CancellationError { return }
            let failed = (error as? APIError) ?? .transport(String(describing: type(of: error)))
            if !failed.isSilent {
                failure = failed.displayText
            }
        }
    }
}
