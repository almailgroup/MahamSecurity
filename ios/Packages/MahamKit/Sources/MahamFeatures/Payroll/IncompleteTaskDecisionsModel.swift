import Foundation
import Observation
import MahamCore

/// The choice made for one incomplete task.
public enum IncompleteTaskChoice: Sendable, Hashable {
    case applyPenalty
    case skipPenalty
}

/// The penalty an incomplete task may cost: an amount above 0 and up to 99999.99 with at
/// most two decimals, and a comment of at least five characters (Flutter
/// `_IncompleteTasksSheet`).
public enum IncompleteTaskPenaltyRules {
    public static let maximumAmount = 99_999.99
    public static let commentMinimumLength = 5

    public static func amountError(_ text: String) -> DisplayText? {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.isEmpty { return .key(.penaltyPleaseEnterAmount) }
        guard let amount = Double(trimmed), amount.isFinite else { return .key(.penaltyEnterValidAmount) }
        if amount <= 0 || amount > maximumAmount { return .key(.penaltyAmountRangeError) }
        return nil
    }

    public static func commentError(_ text: String) -> DisplayText? {
        let trimmed = text.trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.isEmpty { return .key(.penaltyPleaseEnterComments) }
        if trimmed.count < commentMinimumLength { return .key(.penaltyCommentsMinLength) }
        return nil
    }

    /// Digits with one decimal point and at most two decimals, as the amount field takes them.
    public static func filterAmount(_ text: String) -> String {
        PayrollSettingFormModel.decimalNumber(text)
    }
}

/// "Incomplete Task Penalties" (Flutter `showIncompleteTasksModal`): before salaries are
/// released, every incomplete task of the people being paid needs a decision, to apply a
/// penalty with its amount and comment, or not to.
@MainActor
@Observable
public final class IncompleteTaskDecisionsModel {
    public typealias Submit = @MainActor ([IncompleteTaskDecision]) async -> Bool

    public let tasks: [IncompleteTaskPenalty]
    public private(set) var choices: [String: IncompleteTaskChoice] = [:]
    /// Every task's messages show from the first tap on "Save and continue"; a task is
    /// named by its id, and the sheet scrolls to the first one that still needs something.
    public private(set) var check = FormCheck<String>()
    public private(set) var isSubmitting = false
    private var amounts: [String: String] = [:]
    private var comments: [String: String] = [:]

    @ObservationIgnored private let submitDecisions: Submit
    @ObservationIgnored private let clock: CompanyClock

    public init(tasks: [IncompleteTaskPenalty], clock: CompanyClock, submit: @escaping Submit) {
        self.tasks = tasks
        self.clock = clock
        self.submitDecisions = submit
    }

    /// "3 incomplete task(s) · 2 pending choice(s)".
    public var countText: DisplayText {
        let pending = tasks.filter { choices[$0.id] == nil }.count
        return .key(.incompleteTasksPendingCount, [String(tasks.count), String(pending)])
    }

    /// `dd MMM yyyy` in the company's zone.
    public func startText(of task: IncompleteTaskPenalty, languageCode: String) -> String? {
        task.startDate.map { clock.text($0, pattern: "dd MMM yyyy", languageCode: languageCode) }
    }

    public func choose(_ choice: IncompleteTaskChoice, for task: IncompleteTaskPenalty) {
        choices[task.id] = choice
    }

    public func amount(for task: IncompleteTaskPenalty) -> String { amounts[task.id] ?? "" }

    public func setAmount(_ text: String, for task: IncompleteTaskPenalty) {
        amounts[task.id] = IncompleteTaskPenaltyRules.filterAmount(text)
    }

    public func comment(for task: IncompleteTaskPenalty) -> String { comments[task.id] ?? "" }

    public func setComment(_ text: String, for task: IncompleteTaskPenalty) {
        comments[task.id] = text
    }

    public func choiceError(for task: IncompleteTaskPenalty) -> DisplayText? {
        check.shows(choiceFailure(of: task))
    }

    public func amountError(for task: IncompleteTaskPenalty) -> DisplayText? {
        check.shows(amountFailure(of: task))
    }

    public func commentError(for task: IncompleteTaskPenalty) -> DisplayText? {
        check.shows(commentFailure(of: task))
    }

    private func choiceFailure(of task: IncompleteTaskPenalty) -> DisplayText? {
        choices[task.id] == nil ? .key(.penaltyPleaseChooseApplyOrSkip) : nil
    }

    private func amountFailure(of task: IncompleteTaskPenalty) -> DisplayText? {
        guard choices[task.id] == .applyPenalty else { return nil }
        return IncompleteTaskPenaltyRules.amountError(amount(for: task))
    }

    private func commentFailure(of task: IncompleteTaskPenalty) -> DisplayText? {
        guard choices[task.id] == .applyPenalty else { return nil }
        return IncompleteTaskPenaltyRules.commentError(comment(for: task))
    }

    /// The decisions once every task has a valid one, else nil.
    var decisions: [IncompleteTaskDecision]? {
        var result: [IncompleteTaskDecision] = []
        for task in tasks {
            switch choices[task.id] {
            case nil:
                return nil
            case .skipPenalty:
                result.append(IncompleteTaskDecision(scheduledTaskID: task.id, appliesPenalty: false))
            case .applyPenalty:
                let amountText = amount(for: task)
                let commentText = comment(for: task)
                guard IncompleteTaskPenaltyRules.amountError(amountText) == nil,
                      IncompleteTaskPenaltyRules.commentError(commentText) == nil,
                      let amount = Double(amountText.trimmingCharacters(in: .whitespacesAndNewlines))
                else { return nil }
                result.append(IncompleteTaskDecision(
                    scheduledTaskID: task.id,
                    appliesPenalty: true,
                    penaltyAmount: amount,
                    comments: commentText.trimmingCharacters(in: .whitespacesAndNewlines)
                ))
            }
        }
        return result
    }

    /// Checks every task, then sends the decisions. Returns true once they were accepted.
    public func submit() async -> Bool {
        guard !isSubmitting else { return false }
        let invalid = tasks.filter { (task: IncompleteTaskPenalty) -> Bool in
            choiceFailure(of: task) != nil || amountFailure(of: task) != nil || commentFailure(of: task) != nil
        }
        guard check.attempt(invalid.map(\.id)), let decisions else { return false }
        isSubmitting = true
        defer { isSubmitting = false }
        return await submitDecisions(decisions)
    }
}
