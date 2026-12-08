import Foundation
import Testing
import MahamCore
@testable import MahamFeatures

@MainActor
@Suite("Legal pages: the editor")
struct LegalDocumentEditorTests {
    private static let written = LegalDocumentTranslations(descriptions: [
        "en": "<p>Our terms</p>",
        "ar": "<p>شروطنا</p>",
        "hi": "<p>हमारी शर्तें</p>",
        "ur": "<p>ہماری شرائط</p>",
    ])

    private static func paragraph(_ text: String) -> RichTextDocument {
        RichTextDocument(blocks: [RichTextBlock(.paragraph, runs: [RichTextRun(text)])])
    }

    /// The owner on the page, with the editor pushed on it as "Edit" pushes it.
    private func ownerInEditor(
        _ translations: LegalDocumentTranslations = written,
        as accountType: AccountType = .company,
        permissions: [PermissionKey] = []
    ) async -> (MenuHarness, LegalDocumentEditorModel) {
        let harness = await MenuHarness.signedIn(as: accountType, permissions: permissions)
        harness.legal.translationsOutcome.set(.success(translations))
        harness.navigation.select(.setting)
        harness.navigation.push(.legalDocument(.termsAndConditions))
        harness.navigation.push(.legalDocumentEditor(.termsAndConditions))
        let model = harness.legalEditor(.termsAndConditions)
        await model.start()
        return (harness, model)
    }

    // MARK: Loading

    @Test("the editor reads all four languages at once, and only once")
    func loads() async {
        let (harness, model) = await ownerInEditor()

        await model.start()

        #expect(harness.legal.translationRequests.get() == [.termsAndConditions])
        #expect(harness.legal.requests.get().isEmpty)
        #expect(model.phase == .loaded)
        #expect(model.revision == 1)
        #expect(model.language == .english)
        #expect(LegalDocumentEditorModel.languages == [.english, .arabic, .hindi, .urdu])
        #expect(model.document(for: .arabic) == RichTextDocument(html: "<p>شروطنا</p>"))
        #expect(model.document(for: .urdu) == RichTextDocument(html: "<p>ہماری شرائط</p>"))
        for language in LegalDocumentEditorModel.languages {
            #expect(model.hasError(in: language) == false)
        }
        #expect(model.canSave)
    }

    @Test("a page that cannot be read says so, and can be read again")
    func loadFails() async {
        let harness = await MenuHarness.signedIn(as: .company)
        harness.legal.translationsOutcome.set(.failure(.noConnection))
        let model = harness.legalEditor(.privacyPolicy)

        await model.start()
        #expect(model.phase.failure != nil)
        #expect(model.canSave == false)

        harness.legal.translationsOutcome.set(.success(Self.written))
        await model.load()
        #expect(model.phase == .loaded)
        #expect(harness.legal.translationRequests.get() == [.privacyPolicy, .privacyPolicy])
    }

    @Test("who may edit: the owner and staff with both permissions, as the server allows", arguments: [
        (AccountType.company, [PermissionKey](), true),
        (.siteSupervisor, [], false),
        (.companyRole, [.companyCmsPageView, .companyCmsUpdate], true),
        (.companyRole, [.companyCmsUpdate], false),
        (.companyRole, [.companyCmsPageView], false),
        (.guard, [], false),
    ])
    func access(accountType: AccountType, permissions: [PermissionKey], canEdit: Bool) async {
        let harness = await MenuHarness.signedIn(as: accountType, permissions: permissions)
        let model = harness.legalEditor(.endUserLicense)

        await model.start()

        #expect(model.canEdit == canEdit)
        #expect(harness.legal.translationRequests.get() == (canEdit ? [.endUserLicense] : []))
    }

    // MARK: Saving

    @Test("Save sends every language, the untouched ones exactly as they were read, and goes back to the page")
    func save() async {
        let withPicture = LegalDocumentTranslations(descriptions: [
            "en": "<p>Our terms</p>",
            "ar": #"<p><img src="https://example.com/seal.png"></p>"#,
            "hi": "<p>हमारी शर्तें</p>",
            "ur": "<p>ہماری شرائط</p>",
        ])
        let (harness, model) = await ownerInEditor(withPicture)
        let edited = Self.paragraph("New terms")
        model.setDocument(edited, for: .english)

        await model.save()

        #expect(harness.legal.saves.get() == [StubLegalRepository.Save(
            type: .termsAndConditions,
            descriptions: [
                "en": edited.html,
                "ar": #"<p><img src="https://example.com/seal.png"></p>"#,
                "hi": "<p>हमारी शर्तें</p>",
                "ur": "<p>ہماری شرائط</p>",
            ]
        )])
        #expect(harness.successText == .key(.successfullyUpdatedData))
        #expect(harness.legalChanges.revision == 1)
        #expect(harness.pushed == [.legalDocument(.termsAndConditions)])
        #expect(model.isSaving == false)
    }

    @Test("a language left empty is brought to the front and marked, and nothing is sent")
    func emptyLanguage() async {
        let (harness, model) = await ownerInEditor(LegalDocumentTranslations(descriptions: [
            "en": "<p>Our terms</p>",
            "hi": "<p>हमारी शर्तें</p>",
            "ur": "<p>ہماری شرائط</p>",
        ]))
        // Nothing is marked before the first try.
        #expect(model.hasError(in: .arabic) == false)

        await model.save()

        #expect(harness.legal.saves.get().isEmpty)
        #expect(model.language == .arabic)
        #expect(model.check.firstInvalidField == .arabic)
        #expect(model.error(for: .arabic) == .key(.errorExtraInputRequired))
        #expect(model.hasError(in: .arabic))
        #expect(model.hasError(in: .english) == false)
        #expect(harness.pushed.last == .legalDocumentEditor(.termsAndConditions))

        model.setDocument(Self.paragraph("شروطنا"), for: .arabic)
        #expect(model.hasError(in: .arabic) == false)
        await model.save()
        #expect(harness.legal.saves.get().count == 1)
    }

    @Test("a page never written opens empty and wants every language")
    func neverWritten() async {
        let (harness, model) = await ownerInEditor(LegalDocumentTranslations(descriptions: [:]))
        #expect(model.document(for: .english).hasText == false)

        await model.save()

        #expect(harness.legal.saves.get().isEmpty)
        #expect(model.language == .english)
        for language in LegalDocumentEditorModel.languages {
            #expect(model.hasError(in: language))
        }
    }

    @Test("more than 5000 characters of text is marked at once and stops the save")
    func tooLong() async {
        let (harness, model) = await ownerInEditor()
        model.language = .urdu
        model.setDocument(Self.paragraph(String(repeating: "a", count: 5001)), for: .hindi)

        #expect(model.error(for: .hindi) == .key(.maximumMaxlengthCharactersOnlyAllowed, ["5000"]))
        await model.save()
        #expect(model.language == .hindi)
        #expect(harness.legal.saves.get().isEmpty)

        model.setDocument(Self.paragraph(String(repeating: "a", count: 5000)), for: .hindi)
        #expect(model.error(for: .hindi) == nil)
    }

    @Test("the server's two checks of one language")
    func rules() {
        #expect(LegalDocumentEditorModel.failure(of: "") == .required)
        #expect(LegalDocumentEditorModel.failure(of: "<p><br></p>") == .required)
        #expect(LegalDocumentEditorModel.failure(of: "<p>&nbsp;</p>") == .required)
        #expect(LegalDocumentEditorModel.failure(of: #"<p><img src="a.png"></p>"#) == nil)
        #expect(LegalDocumentEditorModel.failure(of: "<p>\(String(repeating: "x", count: 5000))</p>") == nil)
        #expect(LegalDocumentEditorModel.failure(of: "<p>\(String(repeating: "x", count: 5001))</p>") == .tooLong)
    }

    @Test("the text is measured without its tags, trimmed, in UTF-16 units")
    func textLength() {
        #expect(LegalHTML.textLength(of: "<p><strong>Hi</strong> there</p>") == 8)
        #expect(LegalHTML.textLength(of: "<p>&nbsp; a &nbsp;</p>") == 1)
        #expect(LegalHTML.textLength(of: "<p>😀</p>") == 2)
        #expect(LegalHTML.textLength(of: "") == 0)
    }

    @Test("a refused save is shown, and the editor stays with the texts")
    func refused() async {
        let (harness, model) = await ownerInEditor()
        let message = "Description is required for all languages"
        harness.legal.saveOutcome.set(.failure(MenuSample.refusal(400, message)))
        let edited = Self.paragraph("New terms")
        model.setDocument(edited, for: .english)

        await model.save()

        #expect(harness.errorText == .verbatim(message))
        #expect(harness.pushed.last == .legalDocumentEditor(.termsAndConditions))
        #expect(harness.legalChanges.revision == 0)
        #expect(model.document(for: .english) == edited)
        #expect(model.isSaving == false)
    }

    @Test("while saving nothing can be changed or sent twice")
    func oneAtATime() async {
        let (harness, model) = await ownerInEditor()
        let gate = Gate()
        harness.legal.saveGate.set(gate)

        let first = Task { await model.save() }
        #expect(await eventually { await gate.hasArrival })
        #expect(model.isSaving)
        #expect(model.canSave == false)
        model.setDocument(Self.paragraph("Late change"), for: .english)
        await model.save()

        await gate.open()
        await first.value
        #expect(harness.legal.saves.get().count == 1)
        #expect(harness.legal.saves.get().first?.descriptions["en"] == "<p>Our terms</p>")
    }

    // MARK: Back on the page

    @Test("after a save the page reads its text again when it reappears, and only then")
    func pageReloads() async {
        let harness = await MenuHarness.signedIn(as: .company)
        harness.legal.outcomes.set(["en": .success(LegalDocument(description: "<p>Old terms</p>"))])
        harness.legal.translationsOutcome.set(.success(Self.written))
        let page = harness.legalDocument(.termsAndConditions)
        await page.loadIfNeeded()
        await page.reappeared()
        #expect(harness.legal.requests.get().count == 1)

        let editor = harness.legalEditor(.termsAndConditions)
        await editor.start()
        harness.legal.outcomes.set(["en": .success(LegalDocument(description: "<p>New terms</p>"))])
        editor.setDocument(Self.paragraph("New terms"), for: .english)
        await editor.save()

        await page.reappeared()
        #expect(harness.legal.requests.get().count == 2)
        #expect(page.html == "<p>New terms</p>")

        await page.reappeared()
        #expect(harness.legal.requests.get().count == 2)
    }
}
