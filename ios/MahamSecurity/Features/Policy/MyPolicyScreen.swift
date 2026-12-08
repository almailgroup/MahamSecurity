import MahamCore
import MahamFeatures
import SwiftUI

/// "My Policy" under Settings: the active policies written for the signed-in user, with a
/// search. A card opens the policy in full.
struct MyPolicyScreen: View {
    @Environment(AppEnvironment.self) private var app
    @Environment(Localizer.self) private var localizer
    @State private var model: MyPolicyModel?

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background { MahamBackground() }
            .navigationTitle(localizer(.myPolicy))
            .navigationBarTitleDisplayMode(.inline)
            .task {
                if model == nil {
                    model = app.makeMyPolicyModel()
                }
            }
    }

    @ViewBuilder
    private var content: some View {
        if let model {
            MyPolicyContent(model: model)
        } else {
            LoadingStateView()
        }
    }
}

private struct MyPolicyContent: View {
    let model: MyPolicyModel

    @Environment(Localizer.self) private var localizer
    @State private var searchText: String = ""
    @State private var details: PolicyDetails?

    /// An empty list says when the search empties it, and offers "Clear".
    private var listFiltering: ListFiltering {
        ListFiltering(isFilterApplied: false, searchText: searchText, clear: { searchText = "" })
    }

    var body: some View {
        PaginatedListView(
            model.list,
            emptyTitle: localizer(.noPolicyFound),
            emptySystemImage: "doc.text.magnifyingglass",
            filtering: listFiltering
        ) { (entry: PolicyEntry) in
            PolicyCardView(card: model.card(for: entry, language: localizer.language)) {
                details = model.details(for: entry, language: localizer.language)
            }
        }
        .searchable(
            text: $searchText,
            placement: .navigationBarDrawer(displayMode: .always),
            prompt: Text(localizer(.search))
        )
        .autocorrectionDisabled()
        .task(id: searchText) {
            await model.search(searchText)
        }
        .sheet(item: $details) { (shown: PolicyDetails) in
            PolicyDetailsSheet(details: shown)
        }
    }
}
