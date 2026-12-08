import Foundation
import Observation
import MahamCore

/// "Attendance Grace Settings" (Flutter `AttendanceGraceSettingsView` and
/// `AttendanceGraceSettingsCubit`): how many minutes late a check-in and how many minutes
/// early a check-out may be, for employees and for site supervisors apart. The company
/// default can be overridden for a site, for a group of people and for one person; the most
/// specific rule wins, and the preview shows which one a person gets today.
///
/// Each part loads when it is first shown, and again for the other workforce. After every
/// change the company default and every list already loaded are read again.
@MainActor
@Observable
public final class AttendanceGraceSettingsModel {
    public nonisolated static let sections: [GraceSection] = GraceSection.allCases
    public nonisolated static let workforces: [GraceWorkforce] = GraceWorkforce.allCases

    public private(set) var workforce: GraceWorkforce = .employees
    public private(set) var section: GraceSection = .company
    public private(set) var baselinePhase: LoadPhase = .idle
    public private(set) var baseline: CompanyGraceBaseline?
    public private(set) var sites: PagedList<SiteGraceRow>
    public private(set) var groups: PagedList<GraceGroup>
    public private(set) var people: PagedList<PersonGraceRow>
    /// The search fields as typed; each list loads again once typing stops.
    public var siteSearchText = ""
    public var groupSearchText = ""
    public var personSearchText = ""
    /// The group search the list was last loaded with.
    public private(set) var appliedGroupSearch = ""
    /// A rule or a group is being deleted from its card.
    public private(set) var isWorking = false

    public private(set) var previewOptions: [GraceOption] = []
    public private(set) var previewOptionsPhase: LoadPhase = .idle
    public private(set) var previewPerson: GraceOption?
    public private(set) var preview: GracePreview?
    public private(set) var isResolvingPreview = false

    @ObservationIgnored private let session: SessionStore
    @ObservationIgnored let messages: MessageCenter
    @ObservationIgnored let grace: any AttendanceGraceRepository
    @ObservationIgnored private let siteDirectory: any SiteRepository
    @ObservationIgnored private let employees: any EmployeeRepository
    @ObservationIgnored private let supervisors: any SiteSupervisorRepository
    @ObservationIgnored let timekeeper: Timekeeper
    @ObservationIgnored private var siteQuery = SharedValue("")
    @ObservationIgnored private var groupQuery = SharedValue("")
    @ObservationIgnored private var personQuery = SharedValue("")
    @ObservationIgnored private var siteSearch: ListSearch
    @ObservationIgnored private var groupSearch: ListSearch
    @ObservationIgnored private var personSearch: ListSearch
    @ObservationIgnored private var baselineGeneration = 0
    /// Raised when the workforce changes; a preview answer for the other one is dropped.
    @ObservationIgnored private var previewGeneration = 0
    @ObservationIgnored private var optionsGeneration = 0
    @ObservationIgnored private var hasStarted = false

    public init(
        session: SessionStore,
        messages: MessageCenter,
        grace: any AttendanceGraceRepository,
        sites: any SiteRepository,
        employees: any EmployeeRepository,
        supervisors: any SiteSupervisorRepository,
        timekeeper: Timekeeper = .system
    ) {
        self.session = session
        self.messages = messages
        self.grace = grace
        self.siteDirectory = sites
        self.employees = employees
        self.supervisors = supervisors
        self.timekeeper = timekeeper
        let siteQuery = SharedValue("")
        let groupQuery = SharedValue("")
        let personQuery = SharedValue("")
        self.siteQuery = siteQuery
        self.groupQuery = groupQuery
        self.personQuery = personQuery
        self.siteSearch = ListSearch(sleep: timekeeper.sleep)
        self.groupSearch = ListSearch(sleep: timekeeper.sleep)
        self.personSearch = ListSearch(sleep: timekeeper.sleep)
        self.sites = Self.siteList(workforce: .employees, query: siteQuery, sites: sites, grace: grace)
        self.groups = Self.groupList(workforce: .employees, query: groupQuery, grace: grace)
        self.people = Self.personList(
            workforce: .employees,
            query: personQuery,
            employees: employees,
            supervisors: supervisors,
            grace: grace
        )
    }

    // MARK: Who may do what

    public var canView: Bool { session.access.allows(AttendanceGraceRules.view) }

    /// Without it every button that changes a rule or a group is shown disabled, as the
    /// other settings screens show their fields to readers.
    public var canUpdate: Bool { session.access.allows(AttendanceGraceRules.update) }

    var isSiteSupervisorTrack: Bool { workforce == .siteSupervisors }

    // MARK: Loading

    public func start() async {
        guard canView, !hasStarted else { return }
        hasStarted = true
        await loadBaseline()
    }

    /// What is on screen: the screen loads it again whenever this changes.
    public var visibleContentID: String { "\(workforce.rawValue)-\(section.rawValue)" }

    /// Loads what the visible part needs, unless that was done already.
    public func loadVisibleSection() async {
        guard canView else { return }
        switch section {
        case .company:
            if baselinePhase == .idle { await loadBaseline() }
        case .sites:
            await sites.loadIfNeeded()
        case .groups:
            await groups.loadIfNeeded()
        case .people:
            await people.loadIfNeeded()
        case .preview:
            if previewOptionsPhase == .idle { await loadPreviewOptions() }
        }
    }

    /// Pull to refresh: the company default, quietly once it is shown, and the visible
    /// list or the preview's choices.
    public func refreshVisibleSection() async {
        guard canView else { return }
        await loadBaseline(quietly: baseline != nil)
        switch section {
        case .company: break
        case .sites: await sites.refresh()
        case .groups: await groups.refresh()
        case .people: await people.refresh()
        case .preview: await loadPreviewOptions()
        }
    }

    public func select(_ section: GraceSection) {
        guard canView else { return }
        self.section = section
    }

    /// Shows the other workforce: everything is read again for it, and the preview starts
    /// over.
    public func selectWorkforce(_ workforce: GraceWorkforce) async {
        guard canView, workforce != self.workforce else { return }
        self.workforce = workforce
        baselineGeneration += 1
        baseline = nil
        baselinePhase = .idle
        resetLists()
        previewGeneration += 1
        optionsGeneration += 1
        previewOptions = []
        previewOptionsPhase = .idle
        previewPerson = nil
        preview = nil
        isResolvingPreview = false
        await loadBaseline()
    }

    /// Reads the company default. A quiet read after a change keeps what is shown when it
    /// fails.
    public func loadBaseline(quietly: Bool = false) async {
        guard canView else { return }
        baselineGeneration += 1
        let generation = baselineGeneration
        let workforce = self.workforce
        if !quietly { baselinePhase = .loading }
        do {
            let answer = try await grace.baseline(workforce: workforce)
            guard generation == baselineGeneration else { return }
            baseline = answer
            baselinePhase = .loaded
        } catch {
            guard generation == baselineGeneration, !quietly else { return }
            baselinePhase = SettingsLoading.phase(after: error)
        }
    }

    private func resetLists() {
        let siteQuery = SharedValue("")
        let groupQuery = SharedValue("")
        let personQuery = SharedValue("")
        self.siteQuery = siteQuery
        self.groupQuery = groupQuery
        self.personQuery = personQuery
        siteSearch = ListSearch(sleep: timekeeper.sleep)
        groupSearch = ListSearch(sleep: timekeeper.sleep)
        personSearch = ListSearch(sleep: timekeeper.sleep)
        siteSearchText = ""
        groupSearchText = ""
        personSearchText = ""
        appliedGroupSearch = ""
        sites = Self.siteList(workforce: workforce, query: siteQuery, sites: siteDirectory, grace: grace)
        groups = Self.groupList(workforce: workforce, query: groupQuery, grace: grace)
        people = Self.personList(
            workforce: workforce,
            query: personQuery,
            employees: employees,
            supervisors: supervisors,
            grace: grace
        )
    }

    /// After a change: the company default quietly, then every list that was loaded.
    func refreshLoaded() async {
        await loadBaseline(quietly: true)
        if Self.wasRequested(sites.phase) { await sites.refresh() }
        if Self.wasRequested(groups.phase) { await groups.refresh() }
        if Self.wasRequested(people.phase) { await people.refresh() }
    }

    private static func wasRequested(_ phase: LoadPhase) -> Bool {
        switch phase {
        case .loaded, .failed: return true
        case .idle, .loading: return false
        }
    }

    // MARK: Searching

    public func searchSites() async {
        let list = sites
        let query = siteQuery
        guard canView, let text = await siteSearch.settle(siteSearchText), list === sites else { return }
        query.current = text
        await list.reload()
    }

    public func searchGroups() async {
        let list = groups
        let query = groupQuery
        guard canView, let text = await groupSearch.settle(groupSearchText), list === groups else { return }
        query.current = text
        appliedGroupSearch = text
        await list.reload()
    }

    public func searchPeople() async {
        let list = people
        let query = personQuery
        guard canView, let text = await personSearch.settle(personSearchText), list === people else { return }
        query.current = text
        await list.reload()
    }

    // MARK: Company default

    /// Without a saved company rule the Flutter model shows 15 minutes each.
    public var companyLateMinutes: Int { baseline?.lateCheckInTime ?? CompanyGraceBaseline.fallbackMinutes }

    public var companyEarlyMinutes: Int { baseline?.earlyCheckOutTime ?? CompanyGraceBaseline.fallbackMinutes }

    /// No company rule is saved for this workforce.
    public var companyUsesFallback: Bool {
        baseline?.configID == nil || baseline?.sourceType == "DEFAULT"
    }

    /// The company part's state: what was read stays on screen while it is read again.
    public var companyPhase: LoadPhase { baseline == nil ? baselinePhase : .loaded }

    public var companySummary: GraceCompanySummary {
        let supervisors = isSiteSupervisorTrack
        let description: LKey
        if companyUsesFallback {
            description = .graceCompanyFallbackDescription
        } else {
            description = supervisors ? .graceCompanyDescriptionSiteSupervisor : .graceCompanyDescription
        }
        return GraceCompanySummary(
            title: supervisors ? .graceCompanyTitleSiteSupervisor : .graceCompanyTitle,
            description: description,
            showsFallbackNote: companyUsesFallback,
            lateMinutes: companyLateMinutes,
            earlyMinutes: companyEarlyMinutes
        )
    }

    public var banner: LKey { isSiteSupervisorTrack ? .graceBannerSiteSupervisor : .graceBanner }

    // MARK: Main actions

    /// The button at the bottom of the visible part; disabled without `canUpdate`.
    public var mainAction: GraceMainAction? {
        switch section {
        case .company:
            guard companyPhase == .loaded else { return nil }
            return baseline?.configID == nil ? .setDefault : .editDefault
        case .sites: return .addSiteOverride
        case .groups: return .createGroup
        case .people: return .addPersonOverride
        case .preview: return nil
        }
    }

    /// The minutes form a main action opens; nil for "Create group", which opens the group
    /// form.
    public func request(for action: GraceMainAction) -> GraceMinutesRequest? {
        switch action {
        case .setDefault, .editDefault:
            return GraceMinutesRequest(
                scope: .company,
                configID: baseline?.configID,
                lateMinutes: companyLateMinutes,
                earlyMinutes: companyEarlyMinutes
            )
        case .addSiteOverride:
            return GraceMinutesRequest(scope: .site, lateMinutes: companyLateMinutes, earlyMinutes: companyEarlyMinutes)
        case .addPersonOverride:
            return GraceMinutesRequest(scope: .person, lateMinutes: companyLateMinutes, earlyMinutes: companyEarlyMinutes)
        case .createGroup:
            return nil
        }
    }

    // MARK: Headers and empty lists

    public var siteHeader: GraceListHeader {
        GraceListHeader(title: .graceSitesTitle, description: .graceSitesDescription, searchPrompt: .graceSearchSites)
    }

    public var groupHeader: GraceListHeader {
        let supervisors = isSiteSupervisorTrack
        return GraceListHeader(
            title: supervisors ? .graceGroupsTitleSiteSupervisor : .graceGroupsTitle,
            description: supervisors ? .graceGroupsDescriptionSiteSupervisor : .graceGroupsDescription,
            searchPrompt: .graceSearchGroups
        )
    }

    public var personHeader: GraceListHeader {
        let supervisors = isSiteSupervisorTrack
        return GraceListHeader(
            title: supervisors ? .graceGuardsTitleSiteSupervisor : .graceGuardsTitle,
            description: supervisors ? .graceGuardsDescriptionSiteSupervisor : .graceGuardsDescription,
            searchPrompt: supervisors ? .graceSearchGuardsSiteSupervisor : .graceSearchGuards
        )
    }

    public var siteEmptyState: GraceEmptyState {
        GraceEmptyState(title: .graceNoSites, message: nil, actionTitle: nil)
    }

    /// While searching: no match. Otherwise an invitation to create the first group.
    public var groupEmptyState: GraceEmptyState {
        if !appliedGroupSearch.isEmpty {
            return GraceEmptyState(title: .graceNoGroupsMatch, message: nil, actionTitle: nil)
        }
        let supervisors = isSiteSupervisorTrack
        return GraceEmptyState(
            title: supervisors ? .graceNoGroupsTitleSiteSupervisor : .graceNoGroupsTitle,
            message: supervisors ? .graceNoGroupsTextSiteSupervisor : .graceNoGroupsText,
            actionTitle: .graceCreateFirstGroup
        )
    }

    public var personEmptyState: GraceEmptyState {
        GraceEmptyState(title: isSiteSupervisorTrack ? .graceNoGuardsSiteSupervisor : .graceNoGuards, message: nil, actionTitle: nil)
    }

    // MARK: Cards

    public func card(for site: SiteGraceRow) -> GraceCard {
        let rule = site.grace
        let details: [String] = AttendanceGraceRules.filled(site.email) == nil ? [] : [site.email ?? ""]
        return GraceCard(
            title: site.name,
            details: details,
            badge: GraceBadge(text: .key(rule == nil ? .graceCompanyDefault : .graceOverride), isHighlighted: rule != nil),
            lines: [
                Self.minutesLine(.graceLateGrace, minutes: rule?.lateCheckInTime ?? companyLateMinutes),
                Self.minutesLine(.graceEarlyCheckout, minutes: rule?.earlyCheckOutTime ?? companyEarlyMinutes),
            ],
            actions: overrideActions(hasRule: rule != nil)
        )
    }

    public func card(for person: PersonGraceRow) -> GraceCard {
        let rule = person.grace
        var details: [String] = []
        if let number = AttendanceGraceRules.filled(person.number) { details.append("#" + number) }
        if AttendanceGraceRules.filled(person.email) != nil { details.append(person.email ?? "") }
        let overrideTitle: LKey = isSiteSupervisorTrack ? .graceGuardOverrideSiteSupervisor : .graceGuardOverride
        let lines: [ComposedText]
        if let rule {
            lines = [
                Self.minutesLine(.graceLateGrace, minutes: rule.lateCheckInTime),
                Self.minutesLine(.graceEarlyCheckout, minutes: rule.earlyCheckOutTime),
            ]
        } else {
            lines = [Self.inheritedLine(.graceLateGrace), Self.inheritedLine(.graceEarlyCheckout)]
        }
        return GraceCard(
            title: person.name,
            details: details,
            badge: GraceBadge(text: .key(rule == nil ? .graceInherited : overrideTitle), isHighlighted: rule != nil),
            lines: lines,
            actions: overrideActions(hasRule: rule != nil)
        )
    }

    public func card(for group: GraceGroup) -> GraceGroupCard {
        let rule = group.graceConfig
        var actions: [GraceCardAction] = [.members, rule == nil ? .setGroupGrace : .editGroupGrace]
        if rule != nil { actions.append(.resetGroupGrace) }
        actions.append(.editGroup)
        actions.append(.deleteGroup)
        let badge: GraceBadge? = rule.map { (config: GraceConfig) in
            GraceBadge(
                text: .key(.graceLateEarly, [String(config.lateCheckInTime), String(config.earlyCheckOutTime)]),
                isHighlighted: true
            )
        }
        return GraceGroupCard(
            title: group.name,
            description: AttendanceGraceRules.filled(group.description),
            members: .joined([.key(.graceMembers), .verbatim(": \(group.memberCount)")]),
            badge: badge,
            inheritsNote: rule == nil ? .graceInheritsParent : nil,
            actions: actions
        )
    }

    private func overrideActions(hasRule: Bool) -> [GraceCardAction] {
        hasRule ? [.edit, .remove] : [.override]
    }

    /// `Late Grace: 10 minutes`.
    nonisolated static func minutesLine(_ label: LKey, minutes: Int) -> ComposedText {
        .joined([.key(label), .verbatim(": \(minutes) "), .key(.graceMinutesUnit)])
    }

    /// `Late Grace: Inherited`.
    nonisolated static func inheritedLine(_ label: LKey) -> ComposedText {
        .joined([.key(label), .verbatim(": "), .key(.graceInherited)])
    }

    /// The minutes form for a site's rule: a new override from the company minutes, or the
    /// site's own rule.
    public func request(for site: SiteGraceRow) -> GraceMinutesRequest {
        GraceMinutesRequest(
            scope: .site,
            target: GraceOption(id: site.id, name: site.name),
            configID: site.grace?.id,
            lateMinutes: site.grace?.lateCheckInTime ?? companyLateMinutes,
            earlyMinutes: site.grace?.earlyCheckOutTime ?? companyEarlyMinutes
        )
    }

    public func request(for person: PersonGraceRow) -> GraceMinutesRequest {
        GraceMinutesRequest(
            scope: .person,
            target: GraceOption(id: person.id, name: person.name),
            configID: person.grace?.id,
            lateMinutes: person.grace?.lateCheckInTime ?? companyLateMinutes,
            earlyMinutes: person.grace?.earlyCheckOutTime ?? companyEarlyMinutes
        )
    }

    public func request(for group: GraceGroup) -> GraceMinutesRequest {
        GraceMinutesRequest(
            scope: .group,
            target: GraceOption(id: group.id, name: group.name),
            configID: group.graceConfig?.id,
            lateMinutes: group.graceConfig?.lateCheckInTime ?? companyLateMinutes,
            earlyMinutes: group.graceConfig?.earlyCheckOutTime ?? companyEarlyMinutes
        )
    }

    // MARK: Forms

    public func minutesForm(for request: GraceMinutesRequest) -> GraceMinutesFormModel {
        GraceMinutesFormModel(request: request, owner: self)
    }

    public func groupForm(for group: GraceGroup?) -> GraceGroupFormModel {
        GraceGroupFormModel(group: group, owner: self)
    }

    public func membersForm(for group: GraceGroup) -> GraceGroupMembersModel {
        GraceGroupMembersModel(group: group, owner: self)
    }

    // MARK: Changes

    /// Creates or changes a rule. On success the screen is read again and the message
    /// shown; false keeps the form open.
    func saveGrace(scope: GraceScope, targetID: String?, configID: String?, late: Int, early: Int) async -> Bool {
        guard canUpdate else { return false }
        do {
            let feedback: GraceFeedback
            if let configID {
                try await grace.updateConfig(id: configID, lateCheckInTime: late, earlyCheckOutTime: early)
                feedback = .updated
            } else {
                let draft = GraceConfigDraft(
                    scope: scope,
                    lateCheckInTime: late,
                    earlyCheckOutTime: early,
                    workforce: workforce,
                    targetID: scope == .company ? nil : targetID
                )
                try await grace.createConfig(draft)
                feedback = .created
            }
            await refreshLoaded()
            messages.showSuccess(feedback.text)
            return true
        } catch {
            TaskErrors.report(error, to: messages)
            return false
        }
    }

    /// The question before a site's, person's or group's own rule is deleted.
    public func removalQuestion(name: String) -> GraceQuestion {
        GraceQuestion(
            title: .key(.graceRemoveOverrideTitle),
            message: .key(.graceRemoveOverrideBody, [name]),
            confirmTitle: .graceYesRemove
        )
    }

    /// Deletes a rule; the site, group or person then inherits.
    public func removeGrace(configID: String) async {
        guard canUpdate, !isWorking, !configID.isEmpty else { return }
        isWorking = true
        do {
            try await grace.deleteConfig(id: configID)
            isWorking = false
            await refreshLoaded()
            messages.showSuccess(GraceFeedback.removed.text)
        } catch {
            isWorking = false
            TaskErrors.report(error, to: messages)
        }
    }

    /// Creates or renames a group of the shown workforce.
    func saveGroup(id: String?, name: String, description: String) async -> Bool {
        guard canUpdate else { return false }
        do {
            let feedback: GraceFeedback
            if let id, !id.isEmpty {
                try await grace.updateGroup(id: id, name: name, description: description)
                feedback = .groupUpdated
            } else {
                try await grace.createGroup(name: name, description: description, workforce: workforce)
                feedback = .groupCreated
            }
            await refreshLoaded()
            messages.showSuccess(feedback.text)
            return true
        } catch {
            TaskErrors.report(error, to: messages)
            return false
        }
    }

    public func deletionQuestion(for group: GraceGroup) -> GraceQuestion {
        GraceQuestion(
            title: .key(.graceDeleteGroupTitle, [group.name]),
            message: .key(.graceDeleteGroupBody),
            confirmTitle: .graceYesDeleteGroup
        )
    }

    public func deleteGroup(_ group: GraceGroup) async {
        guard canUpdate, !isWorking else { return }
        isWorking = true
        do {
            try await grace.deleteGroup(id: group.id)
            isWorking = false
            await refreshLoaded()
            messages.showSuccess(GraceFeedback.groupDeleted.text)
        } catch {
            isWorking = false
            TaskErrors.report(error, to: messages)
        }
    }

    /// A group's members and who is in which group, read together; nil after a failure,
    /// which has been shown.
    func loadMembers(of group: GraceGroup) async -> (detail: GraceGroupDetail, assignments: [GraceGroupAssignment])? {
        do {
            async let detail = grace.group(id: group.id)
            async let assignments = grace.assignments()
            return try await (detail, assignments)
        } catch {
            TaskErrors.report(error, to: messages)
            return nil
        }
    }

    /// Replaces a group's members.
    func saveMembers(of group: GraceGroup, personIDs: [String]) async -> Bool {
        guard canUpdate else { return false }
        do {
            try await grace.updateMembers(groupID: group.id, personIDs: personIDs)
            await refreshLoaded()
            messages.showSuccess(GraceFeedback.membersSaved(personIDs.count).text)
            return true
        } catch {
            TaskErrors.report(error, to: messages)
            return false
        }
    }

    // MARK: Preview

    public var previewDescription: LKey {
        isSiteSupervisorTrack ? .gracePreviewDescriptionSiteSupervisor : .gracePreviewDescription
    }

    /// "Select Employee" or "Select Site Supervisor".
    public var previewPickerTitle: ComposedText {
        .format(.graceSelectTarget, [.key(isSiteSupervisorTrack ? .siteSupervisor : .employee)])
    }

    public var previewSearchPrompt: LKey {
        isSiteSupervisorTrack ? .graceSearchGuardSiteSupervisor : .graceSearchGuard
    }

    /// Asks for a person first.
    public var previewHint: LKey? {
        guard previewPerson == nil else { return nil }
        return isSiteSupervisorTrack ? .graceSelectGuardFirstSiteSupervisor : .graceSelectGuardFirst
    }

    /// Reads everyone of the workforce the preview can be shown for.
    public func loadPreviewOptions() async {
        guard canView else { return }
        optionsGeneration += 1
        let generation = optionsGeneration
        let workforce = self.workforce
        previewOptionsPhase = .loading
        do {
            let options = try await allOptions(for: .person)
            guard generation == optionsGeneration, workforce == self.workforce else { return }
            previewOptions = options
            previewOptionsPhase = .loaded
        } catch {
            guard generation == optionsGeneration, workforce == self.workforce else { return }
            previewOptionsPhase = SettingsLoading.phase(after: error)
        }
    }

    public func choosePreviewPerson(id: String?) {
        guard let id, let option = previewOptions.first(where: { $0.id == id }) else { return }
        previewPerson = option
        preview = nil
    }

    public var canCalculatePreview: Bool { previewPerson != nil && !isResolvingPreview }

    public var calculateTitle: LKey { isResolvingPreview ? .graceResolving : .graceCalculate }

    public func calculatePreview() async {
        guard canView, canCalculatePreview, let person = previewPerson else { return }
        let generation = previewGeneration
        isResolvingPreview = true
        preview = nil
        do {
            let answer = try await grace.preview(personID: person.id)
            guard generation == previewGeneration else { return }
            preview = answer
        } catch {
            guard generation == previewGeneration else { return }
            TaskErrors.report(error, to: messages)
        }
        isResolvingPreview = false
    }

    public var previewCard: GracePreviewCard? {
        guard let preview else { return nil }
        let overrideTitle: LKey = isSiteSupervisorTrack ? .graceGuardOverrideSiteSupervisor : .graceGuardOverride
        let source: String = AttendanceGraceRules.filled(preview.sourceName) == nil ? preview.sourceType : (preview.sourceName ?? "")
        return GracePreviewCard(
            badge: GraceBadge(text: .key(preview.inherited ? .graceInherited : overrideTitle), isHighlighted: !preview.inherited),
            lines: [
                GracePreviewLine(label: .graceLateGrace, value: Self.minutesValue(preview.lateCheckInTime)),
                GracePreviewLine(label: .graceEarlyCheckout, value: Self.minutesValue(preview.earlyCheckOutTime)),
                GracePreviewLine(label: .graceSource, value: .verbatim(source)),
            ],
            explanation: Self.explanation(of: preview, siteSupervisors: isSiteSupervisorTrack)
        )
    }

    /// `10 minutes`.
    nonisolated static func minutesValue(_ minutes: Int) -> ComposedText {
        .joined([.verbatim("\(minutes) "), .key(.graceMinutesUnit)])
    }

    /// Where the rule comes from, which site was used and the person's group, in the
    /// Flutter wording.
    nonisolated static func explanation(of preview: GracePreview, siteSupervisors: Bool) -> [ComposedText] {
        let site: DisplayText = AttendanceGraceRules.filled(preview.siteName) == nil
            ? .key(.unknownSite)
            : .verbatim(preview.siteName ?? "")
        let group: DisplayText = AttendanceGraceRules.filled(preview.groupName) == nil
            ? .key(.graceGroup)
            : .verbatim(preview.groupName ?? "")
        let source: ComposedText
        switch preview.sourceType {
        case GraceScope.person.rawValue:
            source = .key(siteSupervisors ? .graceExplainGuardSiteSupervisor : .graceExplainGuard)
        case GraceScope.group.rawValue:
            source = .format(.graceExplainGroup, [group, site])
        case GraceScope.site.rawValue:
            source = .format(.graceExplainSite, [site])
        case "LEGACY_SETTING":
            source = .key(.graceExplainLegacy)
        default:
            source = .key(.graceExplainCompany)
        }
        let siteSource: ComposedText
        switch preview.siteSource {
        case "SCHEDULE": siteSource = .format(.graceSiteFromSchedule, [site])
        case "PROFILE": siteSource = .format(.graceSiteFromProfile, [site])
        default: siteSource = .key(.graceSiteFromNone)
        }
        let groupLine: ComposedText
        if let name = AttendanceGraceRules.filled(preview.groupName) {
            groupLine = .format(.graceGroupUsed, [.verbatim(name)])
        } else {
            groupLine = .key(siteSupervisors ? .graceNoGroupSiteSupervisor : .graceNoGroup)
        }
        return [source, siteSource, groupLine]
    }

    // MARK: Choices

    /// One page of the sites, groups or people of the workforce a picker offers.
    func options(for scope: GraceScope, page: Int, search: String = "") async throws -> GraceOptionPage {
        let limit = AttendanceGraceRules.pageSize
        let query: String? = search.isEmpty ? nil : search
        switch scope {
        case .site:
            let answer = try await siteDirectory.sites(SiteQuery(search: query), page: page, limit: limit)
            let items = answer.sites.map { (site: Site) in
                GraceOption(id: site.id, name: AttendanceGraceRules.siteName(site), subtitle: site.email)
            }
            return GraceOptionPage(items: items, hasMore: answer.sites.count >= limit)
        case .group:
            let answer = try await grace.groups(page: page, limit: limit, search: query, workforce: workforce)
            let items = answer.groups.map { (group: GraceGroup) in
                GraceOption(id: group.id, name: group.name, subtitle: group.description)
            }
            let hasMore: Bool
            if let total = answer.total, total > 0 {
                hasMore = page * limit < total
            } else {
                hasMore = answer.groups.count >= limit
            }
            return GraceOptionPage(items: items, hasMore: hasMore)
        case .person, .company:
            return try await personOptions(page: page, limit: limit, search: query)
        }
    }

    private func personOptions(page: Int, limit: Int, search: String?) async throws -> GraceOptionPage {
        switch workforce {
        case .employees:
            let answer = try await employees.employees(EmployeeQuery(search: search), page: page, limit: limit)
            let items = answer.employees.map { (employee: Employee) in
                GraceOption(
                    id: employee.id,
                    name: AttendanceGraceRules.employeeName(employee),
                    subtitle: AttendanceGraceRules.personSubtitle(number: employee.details?.guardNumber, email: employee.email)
                )
            }
            return GraceOptionPage(items: items, hasMore: answer.employees.count >= limit)
        case .siteSupervisors:
            let query = SiteSupervisorQuery(search: search, activeStatus: 1, skipsPermissionCheck: true)
            let answer = try await supervisors.supervisors(query, page: page, limit: limit)
            let items = answer.supervisors.map { (supervisor: SiteSupervisor) in
                GraceOption(
                    id: supervisor.id,
                    name: AttendanceGraceRules.supervisorName(supervisor),
                    subtitle: AttendanceGraceRules.personSubtitle(number: supervisor.supervisorNumber, email: supervisor.email)
                )
            }
            return GraceOptionPage(items: items, hasMore: answer.supervisors.count >= limit)
        }
    }

    /// Every choice a picker offers, page after page up to the Flutter picker's limit.
    func allOptions(for scope: GraceScope) async throws -> [GraceOption] {
        var collected: [GraceOption] = []
        var seen: Set<String> = []
        var page = PagedList<GraceOption>.firstPageNumber
        var hasMore = true
        while hasMore && page <= AttendanceGraceRules.pickerPageLimit {
            let answer = try await options(for: scope, page: page)
            for option in answer.items where seen.insert(option.id).inserted {
                collected.append(option)
            }
            hasMore = answer.hasMore && !answer.items.isEmpty
            page += 1
        }
        return collected
    }

    // MARK: Lists

    private static func siteList(
        workforce: GraceWorkforce,
        query: SharedValue<String>,
        sites: any SiteRepository,
        grace: any AttendanceGraceRepository
    ) -> PagedList<SiteGraceRow> {
        PagedList<SiteGraceRow> { page, limit in
            let search = query.current
            let answer = try await sites.sites(SiteQuery(search: search.isEmpty ? nil : search), page: page, limit: limit)
            guard !answer.sites.isEmpty else { return Page(items: [], total: answer.total) }
            let configs = try await grace.siteConfigs(siteIDs: answer.sites.map(\.id), workforce: workforce)
            return Page(items: siteRows(answer.sites, configs: configs), total: answer.total)
        }
    }

    private static func groupList(
        workforce: GraceWorkforce,
        query: SharedValue<String>,
        grace: any AttendanceGraceRepository
    ) -> PagedList<GraceGroup> {
        PagedList<GraceGroup> { page, limit in
            let search = query.current
            let answer = try await grace.groups(page: page, limit: limit, search: search.isEmpty ? nil : search, workforce: workforce)
            return Page(items: answer.groups, total: answer.total)
        }
    }

    private static func personList(
        workforce: GraceWorkforce,
        query: SharedValue<String>,
        employees: any EmployeeRepository,
        supervisors: any SiteSupervisorRepository,
        grace: any AttendanceGraceRepository
    ) -> PagedList<PersonGraceRow> {
        PagedList<PersonGraceRow> { page, limit in
            let search: String? = query.current.isEmpty ? nil : query.current
            switch workforce {
            case .employees:
                let answer = try await employees.employees(EmployeeQuery(search: search), page: page, limit: limit)
                guard !answer.employees.isEmpty else { return Page(items: [], total: answer.total) }
                let configs = try await grace.personConfigs(personIDs: answer.employees.map(\.id), workforce: workforce)
                let rules = personRules(configs)
                let rows = answer.employees.map { (employee: Employee) in
                    PersonGraceRow(
                        id: employee.id,
                        name: AttendanceGraceRules.employeeName(employee),
                        email: employee.email,
                        number: employee.details?.guardNumber,
                        grace: rules[employee.id]
                    )
                }
                return Page(items: rows, total: answer.total)
            case .siteSupervisors:
                let supervisorQuery = SiteSupervisorQuery(search: search, activeStatus: 1, skipsPermissionCheck: true)
                let answer = try await supervisors.supervisors(supervisorQuery, page: page, limit: limit)
                guard !answer.supervisors.isEmpty else { return Page(items: [], total: answer.total) }
                let configs = try await grace.personConfigs(personIDs: answer.supervisors.map(\.id), workforce: workforce)
                let rules = personRules(configs)
                let rows = answer.supervisors.map { (supervisor: SiteSupervisor) in
                    PersonGraceRow(
                        id: supervisor.id,
                        name: AttendanceGraceRules.supervisorName(supervisor),
                        email: supervisor.email,
                        number: supervisor.supervisorNumber,
                        grace: rules[supervisor.id]
                    )
                }
                return Page(items: rows, total: answer.total)
            }
        }
    }

    /// The sites with their own rule; a later rule for the same site wins, as in the
    /// Flutter map.
    nonisolated static func siteRows(_ sites: [Site], configs: [GraceConfig]) -> [SiteGraceRow] {
        var rules: [String: GraceConfig] = [:]
        for config in configs where config.scope == .site {
            if let siteID = config.siteID { rules[siteID] = config }
        }
        return sites.map { (site: Site) in
            SiteGraceRow(id: site.id, name: AttendanceGraceRules.siteName(site), email: site.email, grace: rules[site.id])
        }
    }

    nonisolated static func personRules(_ configs: [GraceConfig]) -> [String: GraceConfig] {
        var rules: [String: GraceConfig] = [:]
        for config in configs where config.scope == .person {
            if let personID = config.personID { rules[personID] = config }
        }
        return rules
    }
}
