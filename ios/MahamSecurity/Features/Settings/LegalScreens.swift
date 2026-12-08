import MahamCore
import MahamFeatures
import SwiftUI

/// Settings > Legal: the three legal pages of the company. A staff member whose role does
/// not include them sees the access-denied view instead.
struct LegalMenuScreen: View {
    @Environment(SessionStore.self) private var session
    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer

    var body: some View {
        content
            .navigationTitle(localizer(.legalData))
            .navigationBarTitleDisplayMode(.inline)
    }

    @ViewBuilder
    private var content: some View {
        if LegalAccess.canRead(session.access) {
            MahamScreen {
                MahamSectionHeader(localizer(.legalData))
                MahamCard(padding: 0) {
                    VStack(spacing: 0) {
                        ForEach(LegalDocumentType.allCases) { (type: LegalDocumentType) in
                            row(for: type)
                            if type != LegalDocumentType.allCases.last {
                                MahamRowDivider()
                                    .padding(.leading, MahamSpacing.normal)
                            }
                        }
                    }
                }
            }
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    private func row(for type: LegalDocumentType) -> some View {
        Button {
            navigation.push(.legalDocument(type))
        } label: {
            MahamListRow(localizer(type.title))
                .padding(.horizontal, MahamSpacing.normal)
                .padding(.vertical, MahamSpacing.small)
        }
        .buttonStyle(.plain)
    }
}

/// One legal page, to read, in any of the four languages.
struct LegalDocumentScreen: View {
    let type: LegalDocumentType

    @State private var model: LegalDocumentModel?

    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer

    var body: some View {
        ZStack {
            MahamBackground()
            if let model {
                LegalDocumentContent(model: model)
            }
        }
        .navigationTitle(localizer(type.title))
        .navigationBarTitleDisplayMode(.inline)
        .task {
            let current: LegalDocumentModel = model ?? LegalDocumentModel(
                type: type,
                language: localizer.language,
                session: app.session,
                navigation: app.navigation,
                legal: app.legalRepository,
                changes: app.legalChanges
            )
            model = current
            await current.loadIfNeeded()
        }
    }
}

private struct LegalDocumentContent: View {
    let model: LegalDocumentModel

    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer
    @Environment(\.openURL) private var openURL

    var body: some View {
        content
            .toolbar {
                if model.canEdit {
                    ToolbarItem(placement: .primaryAction) {
                        MahamToolbarButton(localizer(.edit), systemImage: "square.and.pencil") {
                            model.openEditor()
                        }
                    }
                }
            }
            .mahamDialog(
                localizer(.openLink),
                isPresented: asksAboutLink,
                message: model.pendingLink?.absoluteString,
                actions: [
                    MahamDialogAction(localizer(.openLink)) { [pendingLink = model.pendingLink] in
                        if let pendingLink {
                            openURL(pendingLink)
                        }
                    },
                    MahamDialogAction.cancel()
                ]
            )
            .onAppear {
                // Back from the editor: a saved text is read again.
                Task {
                    await model.reappeared()
                }
            }
    }

    @ViewBuilder
    private var content: some View {
        if model.canView {
            VStack(spacing: MahamSpacing.normal) {
                languagePicker
                page
            }
            .padding(MahamSpacing.normal)
        } else {
            AccessDeniedView(goBack: { navigation.pop() })
        }
    }

    private var languagePicker: some View {
        MahamSegmentedPicker(localizer(.language), selection: language, options: model.languages) { (option: AppLanguage) in
            option.nativeName
        }
    }

    @ViewBuilder
    private var page: some View {
        switch model.phase {
        case .idle, .loading:
            LoadingStateView()
        case .failed(let summary):
            ErrorStateView(summary) {
                Task {
                    await model.load()
                }
            }
            .frame(maxHeight: .infinity)
        case .loaded:
            if let document = model.page {
                HTMLContentView(html: document) { (url: URL) in
                    model.linkTapped(url)
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background(MahamColor.surface, in: RoundedRectangle.mahamRounded(MahamRadius.normal))
                .clipShape(RoundedRectangle.mahamRounded(MahamRadius.normal))
            } else {
                EmptyStateView(
                    title: localizer(model.type.title),
                    message: localizer(.legalDataPlaceholder, localizer(model.type.title)),
                    systemImage: "doc.text"
                )
                .frame(maxHeight: .infinity)
            }
        }
    }

    private var language: Binding<AppLanguage> {
        Binding(
            get: { model.language },
            set: { (chosen: AppLanguage) in
                Task {
                    await model.select(chosen)
                }
            }
        )
    }

    private var asksAboutLink: Binding<Bool> {
        Binding(
            get: { model.pendingLink != nil },
            set: { (isShown: Bool) in
                if !isShown {
                    model.dismissLink()
                }
            }
        )
    }
}
