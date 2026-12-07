import MahamCore
import MahamFeatures
import SwiftUI

/// "Give Feedback": a topic, a rating and a description, sent to the platform.
struct FeedbackScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: FeedbackModel?

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { MahamBackground() }
            .navigationTitle(localizer(.giveFeedback))
            .navigationBarTitleDisplayMode(.inline)
            .task {
                if model == nil {
                    model = app.makeFeedbackModel()
                }
            }
    }

    @ViewBuilder
    private var content: some View {
        if let model {
            FeedbackForm(model: model)
        } else {
            LoadingStateView()
        }
    }
}

private struct FeedbackForm: View {
    let model: FeedbackModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        MahamScreen(spacing: MahamSpacing.large) {
            Text(localizer(.feedbackSubtitle))
                .font(MahamFont.body)
                .foregroundStyle(MahamColor.textSecondary)
                .fixedSize(horizontal: false, vertical: true)
            FeedbackTopicField(model: model)
            FeedbackRatingField(model: model)
            MahamTextArea(
                localizer(.description),
                text: description,
                prompt: localizer(.writeFeedbackPlaceholder),
                maxLength: FeedbackModel.descriptionLimit
            )
            MahamButton(localizer(.submitFeedback), systemImage: "paperplane", size: .key, isLoading: model.isSending) {
                KeyboardControl.dismiss()
                Task {
                    await model.submit()
                }
            }
            .disabled(!model.canSubmit)
        }
        .scrollDismissesKeyboard(.interactively)
    }

    private var description: Binding<String> {
        Binding(
            get: { model.description },
            set: { (text: String) in model.setDescription(text) }
        )
    }
}

/// "Topic *": one of four, as chips that wrap onto more lines at large text sizes.
private struct FeedbackTopicField: View {
    let model: FeedbackModel

    @Environment(Localizer.self) private var localizer

    private var columns: [GridItem] {
        [GridItem(.adaptive(minimum: 120), spacing: MahamSpacing.small)]
    }

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            Text(localizer(.topic) + " *")
                .font(MahamFont.label)
                .foregroundStyle(MahamColor.textSecondary)
            LazyVGrid(columns: columns, alignment: .leading, spacing: MahamSpacing.small) {
                ForEach(model.topics) { (topic: FeedbackTopic) in
                    chip(topic)
                }
            }
        }
    }

    private func chip(_ topic: FeedbackTopic) -> some View {
        let isSelected: Bool = model.topic == topic
        return Button {
            model.select(topic)
        } label: {
            Text(localizer(topic.title))
                .font(isSelected ? MahamFont.bodyStrong : MahamFont.body)
                .foregroundStyle(isSelected ? MahamColor.onBrand : MahamColor.textPrimary)
                .multilineTextAlignment(.center)
                .padding(.horizontal, MahamSpacing.medium)
                .frame(maxWidth: .infinity, minHeight: MahamSize.minimumTapTarget)
                .background(
                    isSelected ? MahamColor.brand : MahamColor.surfaceMuted,
                    in: RoundedRectangle.mahamRounded(MahamRadius.small)
                )
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isSelected ? .isSelected : [])
    }
}

/// "Rating *": five faces from very sad to very happy.
private struct FeedbackRatingField: View {
    let model: FeedbackModel

    @Environment(Localizer.self) private var localizer

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            Text(localizer(.rating) + " *")
                .font(MahamFont.label)
                .foregroundStyle(MahamColor.textSecondary)
            HStack(spacing: MahamSpacing.xSmall) {
                ForEach(model.ratings) { (rating: FeedbackRating) in
                    face(rating)
                }
            }
        }
    }

    private func face(_ rating: FeedbackRating) -> some View {
        let isSelected: Bool = model.rating == rating
        return Button {
            model.select(rating)
        } label: {
            VStack(spacing: MahamSpacing.xSmall) {
                Text(rating.emoji)
                    .font(.title2)
                    .accessibilityHidden(true)
                Text(localizer(rating.title))
                    .font(.caption2)
                    .fontWeight(isSelected ? .bold : .regular)
                    .foregroundStyle(isSelected ? MahamColor.textPrimary : MahamColor.textSecondary)
                    .lineLimit(2)
                    .minimumScaleFactor(0.8)
                    .multilineTextAlignment(.center)
            }
            .padding(.vertical, MahamSpacing.medium)
            .padding(.horizontal, 2)
            .frame(maxWidth: .infinity, minHeight: MahamSize.minimumTapTarget)
            .background(MahamColor.surfaceMuted, in: RoundedRectangle.mahamRounded(MahamRadius.small))
            .overlay {
                RoundedRectangle.mahamRounded(MahamRadius.small)
                    .strokeBorder(isSelected ? MahamColor.textPrimary : Color.clear, lineWidth: 1.2)
            }
        }
        .buttonStyle(.plain)
        .accessibilityLabel(localizer(rating.title))
        .accessibilityAddTraits(isSelected ? .isSelected : [])
    }
}
