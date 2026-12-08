import MahamCore
import MahamFeatures
import SwiftUI

/// "Role & Permission" from the profile menu: the staff account list and the role list,
/// each shown to the owner, and to company staff whose role has its list key.
struct RolePermissionScreen: View {
    @Environment(SessionStore.self) private var session
    @Environment(NavigationState.self) private var navigation
    @Environment(Localizer.self) private var localizer

    var body: some View {
        Group {
            if session.access.allows(RoleRules.hub) {
                MahamScreen {
                    MahamCard(padding: MahamSpacing.medium) {
                        rows
                    }
                }
            } else {
                AccessDeniedView(goBack: { navigation.pop() })
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background { MahamBackground() }
        .navigationTitle(localizer(.rolePermission))
        .navigationBarTitleDisplayMode(.inline)
    }

    private var rows: some View {
        let entries: [RoleHubEntry] = RolePermissionHub.entries(for: session.access)
        return VStack(spacing: 0) {
            ForEach(entries) { (entry: RoleHubEntry) in
                Button {
                    navigation.push(entry.route)
                } label: {
                    MahamListRow(localizer(entry.title), systemImage: symbol(for: entry.route))
                }
                .buttonStyle(.plain)
                if entry.id != entries.last?.id {
                    MahamRowDivider()
                }
            }
        }
    }

    private func symbol(for route: Route) -> String {
        route == .roleList ? "person.badge.key" : "person.2"
    }
}
