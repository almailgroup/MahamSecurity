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
    public static let maximumAmount = PenaltyAmountRule.maximum
    public static let commentsMinimum = PenaltyCommentsRule.minimum

    public let request: TaskPenaltyRequest
    public let requiresLocation: Bool
    public private(set) var location: PenaltyLocationState
    public private(set) var options: [PenaltyOption] = []
    public private(set) var isLoadingOptions = false
    public private(set) var selectedOption: PenaltyOption?
    public private(set) var amount: String = ""
    public var comments: String = ""
    /// The fields' messages show from the first tap on "Submit".
    public private(set) var check = FormCheck<Field>()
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
    nonisolated static func westernDigits(_ text: String) -> String {
        PenaltyAmountRule.westernDigits(text)
    }

    nonisolated static func isAmountInput(_ text: String) -> Bool {
        PenaltyAmountRule.isAmountInput(text)
    }

    /// The sheet's fields that can fail, top to bottom.
    public enum Field: Hashable, Sendable {
        case option, amount, comments
    }

    public var optionError: DisplayText? { check.shows(optionFailure) }

    public var amountError: DisplayText? { check.shows(amountFailure) }

    public var commentsError: DisplayText? { check.shows(commentsFailure) }

    private var optionFailure: DisplayText? {
        selectedOption == nil ? .key(.penaltyPleaseSelectOption) : nil
    }

    private var amountFailure: DisplayText? {
        PenaltyAmountRule.failure(of: amount, emptyMessage: .penaltyPleaseEnterAmount)
    }

    private var commentsFailure: DisplayText? {
        PenaltyCommentsRule.failure(of: comments)
    }

    public func optionLabel(_ option: PenaltyOption, language: AppLanguage) -> String {
        option.pickerLabel(languageCode: language.code)
    }

    // MARK: Saving

    /// Checks the form, then stores the penalty on the day.
    public func submit() async {
        guard !isSubmitting, !isFinished else { return }
        failure = nil
        let invalid = FormCheck<Field>.failing(
            (.option, optionFailure != nil),
            (.amount, amountFailure != nil),
            (.comments, commentsFailure != nil)
        )
        guard check.attempt(invalid), let option = selectedOption,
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
