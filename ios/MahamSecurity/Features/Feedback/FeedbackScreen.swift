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
        [GridItem(.adaptive(minimum: 140), spacing: MahamSpacing.betweenButtons)]
    }

    var body: some View {
        VStack(alignment: .leading, spacing: MahamSpacing.small) {
            Text(localizer(.topic) + " *")
                .font(MahamFont.label)
                .foregroundStyle(MahamColor.textSecondary)
            LazyVGrid(columns: columns, alignment: .leading, spacing: MahamSpacing.betweenButtons) {
                ForEach(model.topics) { (topic: FeedbackTopic) in
                    MahamChip(localizer(topic.title), isSelected: model.topic == topic, fillsWidth: true) {
                        model.select(topic)
                    }
                }
            }
        }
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
            // One full-width row a face, 64 points tall, so its word can be button-sized;
            // five faces side by side left each about 60 points and a 11 point word.
            VStack(spacing: MahamSpacing.betweenButtons) {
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
            HStack(spacing: MahamSpacing.medium) {
                Text(rating.emoji)
                    .font(.title2)
                    .accessibilityHidden(true)
                Text(localizer(rating.title))
                    .font(MahamFont.button)
                    .dynamicTypeSize(DynamicTypeSize.large...)
                    .foregroundStyle(MahamColor.textPrimary)
                    .multilineTextAlignment(.leading)
                    .fixedSize(horizontal: false, vertical: true)
                    .frame(maxWidth: .infinity, alignment: .leading)
                if isSelected {
                    Image(systemName: "checkmark.circle.fill")
                        .font(MahamFont.heading)
                        .foregroundStyle(MahamColor.brandText)
                        .accessibilityHidden(true)
                }
            }
            .padding(.horizontal, MahamSpacing.normal)
            .padding(.vertical, MahamSpacing.small)
            .frame(maxWidth: .infinity, minHeight: MahamSize.listRow)
            .background(
                isSelected ? MahamColor.brand.opacity(0.12) : MahamColor.surfaceMuted,
                in: RoundedRectangle.mahamRounded(MahamRadius.medium)
            )
            .overlay {
                RoundedRectangle.mahamRounded(MahamRadius.medium)
                    .strokeBorder(isSelected ? MahamColor.brand : MahamColor.outline, lineWidth: isSelected ? 2 : 1)
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(MahamPressedOpacityButtonStyle())
        .accessibilityLabel(localizer(rating.title))
        .accessibilityAddTraits(isSelected ? .isSelected : [])
    }
}
