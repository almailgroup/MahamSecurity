import MahamCore
import MahamFeatures
import SwiftUI

/// "Leave Policy" for an employee: the assigned policy and each leave type's allocation,
/// balance and rules, told in sentences.
struct MyLeavePolicyScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: MyLeavePolicyModel?

    var body: some View {
        Group {
            if let model {
                MyLeavePolicyContent(model: model)
            } else {
                LoadingStateView()
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.leavePolicy))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            if model == nil {
                model = app.makeMyLeavePolicyModel()
            }
        }
    }
}

private struct MyLeavePolicyContent: View {
    let model: MyLeavePolicyModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer

    var body: some View {
        if model.canView {
            content
                .task {
                    await model.start()
                }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    @ViewBuilder
    private var content: some View {
        switch model.phase {
        case .idle, .loading:
            LoadingStateView()
        case .failed:
            // As the Flutter screen: no policy found, with a way to try again.
            EmptyStateView(
                title: localizer(.noLeavePolicyFound),
                systemImage: "doc.text.magnifyingglass",
                action: EmptyStateAction(title: localizer(.retry), systemImage: nil, perform: retry)
            )
        case .loaded:
            if let summary = model.summary {
                MyLeavePolicyBody(summary: summary, refresh: model.refresh)
            } else {
                EmptyStateView(
                    title: localizer(.noLeavePolicyFound),
                    message: localizer(.noLeavePolicyAssigned),
                    systemImage: "doc.text.magnifyingglass"
                )
            }
        }
    }

    private func retry() {
        Task {
            await model.load()
        }
    }
}

private struct MyLeavePolicyBody: View {
    let summary: LeavePolicySummary
    let refresh: @MainActor () async -> Void

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamScreen(spacing: MahamSpacing.small, onRefresh: refresh) {
            ForEach(Array(summary.sentences.enumerated()), id: \.offset) { (_: Int, sentence: ComposedText) in
                PolicySentence(text: localizer.composed(sentence))
            }
            ForEach(summary.leaveTypes) { (leaveType: LeavePolicyTypeSummary) in
                LeaveTypeSentences(leaveType: leaveType)
                    .padding(.top, MahamSpacing.medium)
            }
        }
    }
}

/// One leave type: its name, its allocation and balance, and its rules on soft panels.
private struct LeaveTypeSentences: View {
    let leaveType: LeavePolicyTypeSummary

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            Text(leaveType.title)
                .font(MahamFont.heading)
                .foregroundStyle(MahamColor.textPrimary)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityAddTraits(.isHeader)
            ForEach(Array(leaveType.sentences.enumerated()), id: \.offset) { (_: Int, sentence: ComposedText) in
                PolicySentence(text: localizer.composed(sentence))
            }
            ForEach(Array(leaveType.callouts.enumerated()), id: \.offset) { (_: Int, callout: ComposedText) in
                Text(localizer.composed(callout))
                    .font(MahamFont.body)
                    .foregroundStyle(MahamColor.textPrimary)
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.horizontal, MahamSpacing.medium)
                    .padding(.vertical, MahamSpacing.xMedium)
                    .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.small))
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

private struct PolicySentence: View {
    let text: String

    var body: some View {
        Text(text)
            .font(MahamFont.body)
            .foregroundStyle(MahamColor.textPrimary)
            .lineSpacing(4)
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: .infinity, alignment: .leading)
    }
}
