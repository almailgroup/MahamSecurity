import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@MainActor
@Suite("Legal pages")
struct LegalDocumentModelTests {
    private static let page = LegalDocument(description: "<p>Our terms</p>")

    @Test("who may read and who may edit", arguments: [
        (AccountType.company, [PermissionKey](), true, true),
        (.siteSupervisor, [], true, false),
        (.guard, [], true, false),
        (.companyRole, [], false, false),
        (.companyRole, [.companyCmsPageView], true, false),
        (.companyRole, [.companyCmsUpdate], false, true),
        (.companyRole, [.companyCmsPageView, .companyCmsUpdate], true, true),
        (.unknown, [], true, false),
    ])
    func access(accountType: AccountType, permissions: [PermissionKey], canRead: Bool, canEdit: Bool) {
        let access = MenuSample.access(accountType, permissions)

        #expect(LegalAccess.canRead(access) == canRead)
        #expect(LegalAccess.canEdit(access) == canEdit)
    }

    @Test("the page opens in the language of the app and is fetched once", arguments: AppLanguage.allCases)
    func opens(language: AppLanguage) async {
        let harness = await MenuHarness.signedIn(as: .guard)
        harness.legal.outcomes.set([language.code: .success(Self.page)])
        let model = harness.legalDocument(.termsAndConditions, language: language)
        #expect(model.phase == .idle)

        await model.loadIfNeeded()
        await model.loadIfNeeded()

        #expect(harness.legal.requests.get() == [
            StubLegalRepository.Request(type: .termsAndConditions, languageCode: language.code),
        ])
        #expect(model.language == language)
        #expect(model.phase == .loaded)
        #expect(model.html == "<p>Our terms</p>")
        #expect(model.page?.contains("<body><p>Our terms</p></body>") == true)
        #expect(model.page?.contains(#"dir="\#(language.isRightToLeft ? "rtl" : "ltr")""#) == true)
        #expect(model.languages == [.english, .arabic, .hindi, .urdu])
    }

    @Test("a page that was not written shows nothing to read", arguments: [
        String?.none, "", "<p><br></p>", "<p>&nbsp; </p>",
    ])
    func unwritten(description: String?) async {
        let harness = await MenuHarness.signedIn(as: .guard)
        harness.legal.outcomes.set(["en": .success(LegalDocument(description: description))])
        let model = harness.legalDocument(.privacyPolicy)

        await model.loadIfNeeded()

        #expect(model.phase == .loaded)
        #expect(model.html == nil)
        #expect(model.page == nil)
    }

    @Test("another language is fetched when its tab is chosen, and the same one is not fetched again")
    func languages() async {
        let harness = await MenuHarness.signedIn(as: .company)
        harness.legal.outcomes.set([
            "en": .success(Self.page),
            "ar": .success(LegalDocument(description: "<p>الشروط</p>")),
        ])
        let model = harness.legalDocument(.endUserLicense)
        await model.loadIfNeeded()

        await model.select(.arabic)
        await model.select(.arabic)

        #expect(harness.legal.requests.get().map(\.languageCode) == ["en", "ar"])
        #expect(harness.legal.requests.get().map(\.type) == [.endUserLicense, .endUserLicense])
        #expect(model.language == .arabic)
        #expect(model.html == "<p>الشروط</p>")
        #expect(model.page?.contains(#"lang="ar" dir="rtl""#) == true)
    }

    @Test("a failed load shows the error state, and retrying loads the page")
    func failure() async {
        let harness = await MenuHarness.signedIn(as: .guard)
        let model = harness.legalDocument(.privacyPolicy)

        await model.loadIfNeeded()
        #expect(model.phase == .failed(APIError.noConnection.summary))
        #expect(model.html == nil)
        #expect(harness.messages.current == nil)

        harness.legal.outcomes.set(["en": .success(Self.page)])
        await model.load()
        #expect(model.phase == .loaded)
        #expect(model.html == "<p>Our terms</p>")
    }

    @Test("a refusal shows the server's message")
    func refused() async {
        let harness = await MenuHarness.signedIn(as: .guard)
        harness.legal.outcomes.set(["en": .failure(MenuSample.refusal(406, "No access to this module."))])
        let model = harness.legalDocument(.privacyPolicy)

        await model.loadIfNeeded()

        #expect(model.phase.failure?.message == .verbatim("No access to this module."))
    }

    @Test("the answer for a language that is no longer selected is dropped")
    func staleAnswer() async {
        let harness = await MenuHarness.signedIn(as: .guard)
        let gate = Gate()
        harness.legal.gates.set(["en": gate])
        harness.legal.outcomes.set([
            "en": .success(Self.page),
            "hi": .success(LegalDocument(description: "<p>शर्तें</p>")),
        ])
        let model = harness.legalDocument(.privacyPolicy)

        let first = Task { await model.loadIfNeeded() }
        #expect(await eventually { await gate.hasArrival })
        #expect(model.phase == .loading)
        await model.select(.hindi)
        await gate.open()
        await first.value

        #expect(model.language == .hindi)
        #expect(model.html == "<p>शर्तें</p>")
        #expect(model.phase == .loaded)
    }

    @Test("a staff member without the permission is not shown the page and nothing is fetched")
    func accessDenied() async {
        let harness = await MenuHarness.signedIn(as: .companyRole)
        let model = harness.legalDocument(.privacyPolicy)

        await model.loadIfNeeded()

        #expect(model.canView == false)
        #expect(model.canEdit == false)
        #expect(harness.legal.requests.get().isEmpty)
    }

    @Test("the way into the editor is open to those who may edit")
    func editor() async {
        let owner = await MenuHarness.signedIn(as: .company)
        owner.navigation.select(.setting)
        let model = owner.legalDocument(.termsAndConditions)
        #expect(model.canEdit)
        model.openEditor()
        #expect(owner.navigation.path(for: .setting) == [.legalDocumentEditor(.termsAndConditions)])

        let employee = await MenuHarness.signedIn(as: .guard)
        let readOnly = employee.legalDocument(.termsAndConditions)
        #expect(readOnly.canView)
        #expect(readOnly.canEdit == false)
        readOnly.openEditor()
        #expect(employee.pushed.isEmpty)

        let staff = await MenuHarness.signedIn(as: .companyRole, permissions: [.companyCmsUpdate])
        #expect(staff.legalDocument(.privacyPolicy).canEdit == false)
    }

    @Test("a tapped link asks before it opens")
    func links() async throws {
        let harness = await MenuHarness.signedIn(as: .guard)
        let model = harness.legalDocument(.privacyPolicy)
        let link = try #require(URL(string: "https://example.com/privacy"))

        #expect(model.pendingLink == nil)
        model.linkTapped(link)
        #expect(model.pendingLink == link)
        model.dismissLink()
        #expect(model.pendingLink == nil)
    }

    @Test("only web, mail and phone links may leave the app", arguments: [
        ("https://example.com", true), ("http://example.com", true), ("mailto:help@example.com", true),
        ("tel:+96555512345", true), ("javascript:alert(1)", false), ("file:///etc/hosts", false),
        ("about:blank", false), ("maham://open", false),
    ])
    func openable(address: String, allowed: Bool) async throws {
        let harness = await MenuHarness.signedIn(as: .guard)
        let model = harness.legalDocument(.privacyPolicy)
        let url = try #require(URL(string: address))

        model.linkTapped(url)

        #expect(LegalHTML.isOpenable(url) == allowed)
        #expect((model.pendingLink != nil) == allowed)
    }
}

@Suite("Legal page HTML")
struct LegalHTMLTests {
    @Test("text or a picture counts as content", arguments: [
        ("<p>Terms</p>", true), ("Terms", true), (#"<p><img src="https://example.com/a.png"></p>"#, true),
        ("<img src='a.png'>", true), ("", false), ("<p></p>", false), ("<p><br/></p>\n", false),
        ("&nbsp;&NBSP;", false), (#"<img alt="x">"#, false), (#"<img src="">"#, false),
    ])
    func content(html: String, expected: Bool) {
        #expect(LegalHTML.hasContent(html) == expected)
    }

    @Test("nothing at all is no content")
    func missing() {
        #expect(LegalHTML.hasContent(nil) == false)
    }

    @Test("the page is sized for a phone, follows the appearance, and shuts scripts out")
    func page() {
        let page = LegalHTML.page(body: "<h1>Privacy</h1>", language: .urdu)

        #expect(page.contains(#"<html lang="ur" dir="rtl">"#))
        #expect(page.contains("width=device-width"))
        #expect(page.contains("default-src 'none'"))
        #expect(page.contains("color-scheme: light dark"))
        #expect(page.contains("prefers-color-scheme: dark"))
        #expect(page.contains("-apple-system-body"))
        #expect(page.contains("<body><h1>Privacy</h1></body>"))
        #expect(LegalHTML.page(body: "", language: .hindi).contains(#"<html lang="hi" dir="ltr">"#))
    }
}

@Suite("Routes of the menus")
struct MenuRouteTests {
    @Test("the legal pages have their own titles")
    func legalTitles() {
        #expect(LegalDocumentType.allCases.map(\.title) == [.privacyPolicy, .termsAndConditions, .endUserLicense])
        #expect(Route.legalDocument(.endUserLicense).title == .endUserLicense)
        #expect(Route.legalDocumentEditor(.privacyPolicy).title == .privacyPolicy)
        #expect(Route.legal.title == .legalData)
    }

    @Test("the screens with a title of their own have none here")
    func untitled() {
        #expect(Route.profileMenu.title == nil)
        #expect(Route.notifications.title == nil)
    }

    @Test("the complaint list keeps the server's numbers and words")
    func complaintArguments() {
        #expect(ComplaintListArguments.Subject.allCases.map(\.rawValue) == [1, 2, 3])
        #expect(ComplaintListArguments.Scope.allCases.map(\.rawValue) == ["own", "assigned"])
        let plain = ComplaintListArguments(subject: .employee)
        #expect(plain.creator == nil)
        #expect(plain.scope == nil)
    }

    @Test("an uploaded file is loaded from the environment's bucket")
    func mediaAddress() throws {
        let configuration = AppConfiguration(
            environment: "development",
            apiBaseURL: try #require(URL(string: "https://api.example.test/api")),
            socketURL: try #require(URL(string: "https://socket.example.test")),
            requestKeys: CipherKeys(key: String(repeating: "a", count: 32), iv: String(repeating: "b", count: 16)),
            responseKeys: CipherKeys(key: String(repeating: "c", count: 32), iv: String(repeating: "d", count: 16)),
            s3Bucket: "example-bucket",
            s3Region: "eu-west-2"
        )

        #expect(configuration.mediaURL(forPath: "profile/fahad.jpg")?.absoluteString
            == "https://example-bucket.s3.eu-west-2.amazonaws.com/profile/fahad.jpg")
        #expect(configuration.mediaURL(forPath: nil) == nil)
        #expect(configuration.mediaURL(forPath: "  ") == nil)
    }
}
