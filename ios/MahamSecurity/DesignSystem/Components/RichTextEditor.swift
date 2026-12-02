import MahamFeatures
import SwiftUI
import UIKit

/// The labels the rich text editor shows, resolved by the SwiftUI view that owns it.
struct RichTextEditorLabels {
    let bold: String
    let italic: String
    let underline: String
    let bulletedList: String
    let numberedList: String
    let insertLink: String
    let hideKeyboard: String
    let linkText: String
    let linkAddress: String
    let invalidLink: String
    let ok: String
    let cancel: String
}

/// A rich text field on the system text view: bold, italic and underline (also offered by
/// the system's edit menu), bulleted and numbered lists, and links, as the Flutter editor
/// offers them. Every change is handed back as a `RichTextDocument`.
///
/// The text is set from `document` when the view is made and whenever `revision` changes;
/// in between, the view owns what is typed, so the cursor never jumps.
struct RichTextEditor: UIViewRepresentable {
    let document: RichTextDocument
    let revision: Int
    let isRightToLeft: Bool
    let labels: RichTextEditorLabels
    let onChange: (RichTextDocument) -> Void

    func makeCoordinator() -> RichTextEditorCoordinator {
        RichTextEditorCoordinator(labels: labels, onChange: onChange)
    }

    func makeUIView(context: Context) -> UITextView {
        let textView: UITextView = UITextView()
        textView.delegate = context.coordinator
        textView.allowsEditingTextAttributes = true
        textView.backgroundColor = UIColor.clear
        textView.adjustsFontForContentSizeCategory = true
        textView.font = RichTextBridge.baseFont
        textView.textColor = UIColor.label
        textView.textContainerInset = UIEdgeInsets(top: 12, left: 8, bottom: 12, right: 8)
        textView.linkTextAttributes = [.underlineStyle: NSUnderlineStyle.single.rawValue]
        textView.attributedText = RichTextBridge.attributedString(from: document)
        textView.typingAttributes = RichTextBridge.baseAttributes
        textView.inputAccessoryView = context.coordinator.makeToolbar()
        context.coordinator.textView = textView
        context.coordinator.shownRevision = revision
        applyDirection(to: textView)
        return textView
    }

    func updateUIView(_ textView: UITextView, context: Context) {
        context.coordinator.onChange = onChange
        if context.coordinator.shownRevision != revision {
            context.coordinator.shownRevision = revision
            textView.attributedText = RichTextBridge.attributedString(from: document)
            textView.typingAttributes = RichTextBridge.baseAttributes
        }
        applyDirection(to: textView)
    }

    private func applyDirection(to textView: UITextView) {
        let attribute: UISemanticContentAttribute = isRightToLeft ? .forceRightToLeft : .forceLeftToRight
        if textView.semanticContentAttribute != attribute {
            textView.semanticContentAttribute = attribute
            textView.textAlignment = .natural
        }
    }
}

/// Carries the editor's actions: the formatting buttons, the link dialog, lists that go on
/// with Return, and handing every change back.
final class RichTextEditorCoordinator: NSObject, UITextViewDelegate {
    weak var textView: UITextView?
    var shownRevision: Int = 0
    var onChange: (RichTextDocument) -> Void
    private let labels: RichTextEditorLabels

    init(labels: RichTextEditorLabels, onChange: @escaping (RichTextDocument) -> Void) {
        self.labels = labels
        self.onChange = onChange
    }

    // MARK: Toolbar

    func makeToolbar() -> UIToolbar {
        let toolbar: UIToolbar = UIToolbar(frame: CGRect(x: 0, y: 0, width: 320, height: 44))
        let flexible: UIBarButtonItem = UIBarButtonItem(barButtonSystemItem: .flexibleSpace, target: nil, action: nil)
        toolbar.items = [
            item("bold", labels.bold, #selector(toggleBold)),
            item("italic", labels.italic, #selector(toggleItalic)),
            item("underline", labels.underline, #selector(toggleUnderline)),
            item("list.bullet", labels.bulletedList, #selector(toggleBullets)),
            item("list.number", labels.numberedList, #selector(toggleNumbers)),
            item("link", labels.insertLink, #selector(insertLink)),
            flexible,
            item("keyboard.chevron.compact.down", labels.hideKeyboard, #selector(hideKeyboard)),
        ]
        toolbar.sizeToFit()
        return toolbar
    }

    private func item(_ symbol: String, _ label: String, _ action: Selector) -> UIBarButtonItem {
        let button: UIBarButtonItem = UIBarButtonItem(
            image: UIImage(systemName: symbol),
            style: .plain,
            target: self,
            action: action
        )
        button.accessibilityLabel = label
        return button
    }

    @objc private func toggleBold() {
        toggle(trait: .traitBold)
    }

    @objc private func toggleItalic() {
        toggle(trait: .traitItalic)
    }

    @objc private func toggleUnderline() {
        guard let textView else { return }
        let range: NSRange = textView.selectedRange
        if range.length == 0 {
            var typing: [NSAttributedString.Key: Any] = textView.typingAttributes
            let isOn: Bool = (typing[.underlineStyle] as? Int ?? 0) != 0
            typing[.underlineStyle] = isOn ? 0 : NSUnderlineStyle.single.rawValue
            textView.typingAttributes = typing
            return
        }
        let storage: NSTextStorage = textView.textStorage
        var allOn: Bool = true
        storage.enumerateAttribute(.underlineStyle, in: range, options: []) { (value: Any?, _: NSRange, _: UnsafeMutablePointer<ObjCBool>) in
            if (value as? Int ?? 0) == 0 {
                allOn = false
            }
        }
        if allOn {
            storage.removeAttribute(.underlineStyle, range: range)
        } else {
            storage.addAttribute(.underlineStyle, value: NSUnderlineStyle.single.rawValue, range: range)
        }
        changed()
    }

    private func toggle(trait: UIFontDescriptor.SymbolicTraits) {
        guard let textView else { return }
        let range: NSRange = textView.selectedRange
        if range.length == 0 {
            var typing: [NSAttributedString.Key: Any] = textView.typingAttributes
            let font: UIFont = typing[.font] as? UIFont ?? RichTextBridge.baseFont
            let isOn: Bool = font.fontDescriptor.symbolicTraits.contains(trait)
            typing[.font] = RichTextBridge.font(font, setting: trait, on: !isOn)
            textView.typingAttributes = typing
            return
        }
        let storage: NSTextStorage = textView.textStorage
        var allOn: Bool = true
        storage.enumerateAttribute(.font, in: range, options: []) { (value: Any?, _: NSRange, _: UnsafeMutablePointer<ObjCBool>) in
            let font: UIFont = value as? UIFont ?? RichTextBridge.baseFont
            if !font.fontDescriptor.symbolicTraits.contains(trait) {
                allOn = false
            }
        }
        storage.beginEditing()
        storage.enumerateAttribute(.font, in: range, options: []) { (value: Any?, part: NSRange, _: UnsafeMutablePointer<ObjCBool>) in
            let font: UIFont = value as? UIFont ?? RichTextBridge.baseFont
            storage.addAttribute(.font, value: RichTextBridge.font(font, setting: trait, on: !allOn), range: part)
        }
        storage.endEditing()
        changed()
    }

    @objc private func toggleBullets() {
        toggleList(numbered: false)
    }

    @objc private func toggleNumbers() {
        toggleList(numbered: true)
    }

    /// Makes the lines of the selection list items of one kind, or plain lines again when
    /// they already are.
    private func toggleList(numbered: Bool) {
        guard let textView else { return }
        let storage: NSTextStorage = textView.textStorage
        let text: NSString = storage.string as NSString
        let lines: NSRange = text.paragraphRange(for: textView.selectedRange)
        var lineRanges: [NSRange] = []
        text.enumerateSubstrings(in: lines, options: [.byParagraphs, .substringNotRequired]) {
            (_: String?, range: NSRange, _: NSRange, _: UnsafeMutablePointer<ObjCBool>) in
            lineRanges.append(range)
        }
        if lineRanges.isEmpty {
            lineRanges = [NSRange(location: lines.location, length: 0)]
        }
        let allAlready: Bool = lineRanges.allSatisfy { (range: NSRange) -> Bool in
            Self.isList(RichTextEditorLine.classify(text.substring(with: range)).kind, numbered: numbered)
        }
        var number: Int = 1
        var replacements: [(NSRange, String)] = []
        for range in lineRanges {
            let line: String = text.substring(with: range)
            let current = RichTextEditorLine.classify(line)
            let markerRange: NSRange = NSRange(location: range.location, length: current.markerLength)
            let marker: String
            if allAlready {
                marker = ""
            } else {
                let kind: RichTextBlock.Kind = numbered ? .numbered(depth: 0) : .bullet(depth: 0)
                marker = RichTextEditorLine.marker(for: kind, number: number)
                number += 1
            }
            replacements.append((markerRange, marker))
        }
        var cursorShift: Int = 0
        storage.beginEditing()
        // From the last line up, so that the ranges of the lines above stay valid.
        for (markerRange, marker) in replacements.reversed() {
            storage.replaceCharacters(
                in: markerRange,
                with: NSAttributedString(string: marker, attributes: RichTextBridge.baseAttributes)
            )
            cursorShift += (marker as NSString).length - markerRange.length
        }
        storage.endEditing()
        let selected: NSRange = textView.selectedRange
        let end: Int = min(storage.length, max(0, selected.location + selected.length + cursorShift))
        textView.selectedRange = NSRange(location: end, length: 0)
        changed()
    }

    private static func isList(_ kind: RichTextBlock.Kind, numbered: Bool) -> Bool {
        switch kind {
        case .numbered: return numbered
        case .bullet: return !numbered
        case .paragraph, .heading: return false
        }
    }

    @objc private func hideKeyboard() {
        textView?.resignFirstResponder()
    }

    // MARK: Links

    @objc private func insertLink() {
        guard let textView, let presenter = Self.presenter(for: textView) else { return }
        let range: NSRange = textView.selectedRange
        let storage: NSTextStorage = textView.textStorage
        let selectedText: String = (storage.string as NSString).substring(with: range)
            .replacingOccurrences(of: "\n", with: "")
        var currentLink: String = ""
        if range.length > 0, let existing = storage.attribute(.link, at: range.location, effectiveRange: nil) {
            currentLink = (existing as? URL)?.absoluteString ?? (existing as? String) ?? ""
        }

        let alert: UIAlertController = UIAlertController(title: labels.insertLink, message: nil, preferredStyle: .alert)
        let confirm: UIAlertAction = UIAlertAction(title: labels.ok, style: .default) { [weak self, weak alert] (_: UIAlertAction) in
            let fields: [UITextField] = alert?.textFields ?? []
            guard fields.count == 2 else { return }
            self?.applyLink(text: fields[0].text ?? "", address: fields[1].text ?? "", replacing: range)
        }
        alert.addTextField { (field: UITextField) in
            field.placeholder = self.labels.linkText
            field.text = selectedText
        }
        alert.addTextField { (field: UITextField) in
            field.placeholder = self.labels.linkAddress
            field.text = currentLink
            field.keyboardType = .URL
            field.autocapitalizationType = .none
            field.autocorrectionType = .no
        }
        for field in alert.textFields ?? [] {
            field.addTarget(self, action: #selector(linkFieldChanged(_:)), for: .editingChanged)
        }
        confirm.isEnabled = RichTextLink.canInsert(text: selectedText, link: currentLink)
        alert.addAction(UIAlertAction(title: labels.cancel, style: .cancel, handler: nil))
        alert.addAction(confirm)
        linkAlert = alert
        linkConfirm = confirm
        presenter.present(alert, animated: true)
    }

    private weak var linkAlert: UIAlertController?
    private weak var linkConfirm: UIAlertAction?

    @objc private func linkFieldChanged(_ field: UITextField) {
        guard let alert = linkAlert else { return }
        let fields: [UITextField] = alert.textFields ?? []
        guard fields.count == 2 else { return }
        let text: String = fields[0].text ?? ""
        let address: String = fields[1].text ?? ""
        linkConfirm?.isEnabled = RichTextLink.canInsert(text: text, link: address)
        alert.message = RichTextLink.error(for: address) == nil ? nil : labels.invalidLink
    }

    private func applyLink(text: String, address: String, replacing range: NSRange) {
        guard let textView, RichTextLink.canInsert(text: text, link: address),
              let url = URL(string: address.trimmingCharacters(in: .whitespacesAndNewlines))
        else { return }
        let storage: NSTextStorage = textView.textStorage
        let safeRange: NSRange = NSRange(
            location: min(range.location, storage.length),
            length: min(range.length, max(0, storage.length - range.location))
        )
        var attributes: [NSAttributedString.Key: Any] = RichTextBridge.baseAttributes
        attributes[.link] = url
        let linkText: String = text.trimmingCharacters(in: .whitespacesAndNewlines)
        storage.replaceCharacters(in: safeRange, with: NSAttributedString(string: linkText, attributes: attributes))
        let end: Int = safeRange.location + (linkText as NSString).length
        textView.selectedRange = NSRange(location: end, length: 0)
        textView.typingAttributes = RichTextBridge.baseAttributes
        changed()
    }

    private static func presenter(for view: UIView) -> UIViewController? {
        var controller: UIViewController? = view.window?.rootViewController
        while let presented = controller?.presentedViewController {
            controller = presented
        }
        return controller
    }

    // MARK: Typing

    func textViewDidChange(_ textView: UITextView) {
        changed()
    }

    /// Return on a list item starts the next item; Return on an empty item ends the list.
    func textView(_ textView: UITextView, shouldChangeTextIn range: NSRange, replacementText text: String) -> Bool {
        guard text == "\n", range.length == 0 else { return true }
        let storage: NSTextStorage = textView.textStorage
        let string: NSString = storage.string as NSString
        let lineRange: NSRange = string.paragraphRange(for: NSRange(location: range.location, length: 0))
        let line: String = string.substring(with: lineRange).trimmingCharacters(in: .newlines)
        let current = RichTextEditorLine.classify(line)
        guard current.markerLength > 0 else { return true }
        if (line as NSString).length <= current.markerLength {
            storage.replaceCharacters(
                in: NSRange(location: lineRange.location, length: current.markerLength),
                with: NSAttributedString(string: "", attributes: RichTextBridge.baseAttributes)
            )
            textView.selectedRange = NSRange(location: lineRange.location, length: 0)
            changed()
            return false
        }
        let number: Int = Self.number(in: line) + 1
        let next: String = "\n" + RichTextEditorLine.marker(for: current.kind, number: number)
        storage.replaceCharacters(in: range, with: NSAttributedString(string: next, attributes: RichTextBridge.baseAttributes))
        textView.selectedRange = NSRange(location: range.location + (next as NSString).length, length: 0)
        textView.typingAttributes = RichTextBridge.baseAttributes
        changed()
        return false
    }

    private static func number(in line: String) -> Int {
        let digits: String = String(line.drop { (character: Character) -> Bool in character == "\t" }.prefix { (character: Character) -> Bool in
            character.isASCII && character.isNumber
        })
        return Int(digits) ?? 0
    }

    private func changed() {
        guard let textView else { return }
        onChange(RichTextBridge.document(from: textView.attributedText))
    }
}

/// Converts between the editor's attributed text and `RichTextDocument`.
enum RichTextBridge {
    static var baseFont: UIFont {
        UIFont.preferredFont(forTextStyle: .body)
    }

    static var baseAttributes: [NSAttributedString.Key: Any] {
        [.font: baseFont, .foregroundColor: UIColor.label]
    }

    static func font(_ font: UIFont, setting trait: UIFontDescriptor.SymbolicTraits, on: Bool) -> UIFont {
        var traits: UIFontDescriptor.SymbolicTraits = font.fontDescriptor.symbolicTraits
        if on {
            traits.insert(trait)
        } else {
            traits.remove(trait)
        }
        guard let descriptor = font.fontDescriptor.withSymbolicTraits(traits) else { return font }
        return UIFont(descriptor: descriptor, size: 0)
    }

    static func attributedString(from document: RichTextDocument) -> NSAttributedString {
        let result: NSMutableAttributedString = NSMutableAttributedString()
        let markers: [String] = RichTextEditorLine.markers(of: document)
        for (index, block) in document.blocks.enumerated() {
            if index > 0 {
                result.append(NSAttributedString(string: "\n", attributes: baseAttributes))
            }
            if !markers[index].isEmpty {
                result.append(NSAttributedString(string: markers[index], attributes: baseAttributes))
            }
            var isHeading: Bool = false
            if case .heading = block.kind {
                isHeading = true
            }
            for run in block.runs {
                result.append(NSAttributedString(string: run.text, attributes: attributes(for: run, isHeading: isHeading)))
            }
        }
        return result
    }

    private static func attributes(for run: RichTextRun, isHeading: Bool) -> [NSAttributedString.Key: Any] {
        var font: UIFont = baseFont
        if run.style.contains(.bold) || isHeading {
            font = self.font(font, setting: .traitBold, on: true)
        }
        if run.style.contains(.italic) {
            font = self.font(font, setting: .traitItalic, on: true)
        }
        var attributes: [NSAttributedString.Key: Any] = [.font: font, .foregroundColor: UIColor.label]
        if run.style.contains(.underline) {
            attributes[.underlineStyle] = NSUnderlineStyle.single.rawValue
        }
        if run.style.contains(.strikethrough) {
            attributes[.strikethroughStyle] = NSUnderlineStyle.single.rawValue
        }
        if let link = run.link, let url = URL(string: link) {
            attributes[.link] = url
        }
        return attributes
    }

    static func document(from text: NSAttributedString) -> RichTextDocument {
        let string: NSString = text.string as NSString
        var blocks: [RichTextBlock] = []
        string.enumerateSubstrings(in: NSRange(location: 0, length: string.length), options: [.byParagraphs]) {
            (substring: String?, lineRange: NSRange, _: NSRange, _: UnsafeMutablePointer<ObjCBool>) in
            let line: String = substring ?? ""
            let classified = RichTextEditorLine.classify(line)
            let contentRange: NSRange = NSRange(
                location: lineRange.location + classified.markerLength,
                length: max(0, lineRange.length - classified.markerLength)
            )
            blocks.append(RichTextBlock(classified.kind, runs: runs(in: text, range: contentRange)))
        }
        while blocks.first?.runs.isEmpty == true {
            blocks.removeFirst()
        }
        while blocks.last?.runs.isEmpty == true {
            blocks.removeLast()
        }
        return RichTextDocument(blocks: blocks)
    }

    private static func runs(in text: NSAttributedString, range: NSRange) -> [RichTextRun] {
        guard range.length > 0 else { return [] }
        let string: NSString = text.string as NSString
        var runs: [RichTextRun] = []
        text.enumerateAttributes(in: range, options: []) {
            (attributes: [NSAttributedString.Key: Any], part: NSRange, _: UnsafeMutablePointer<ObjCBool>) in
            var style: RichTextStyle = []
            if let font = attributes[.font] as? UIFont {
                let traits: UIFontDescriptor.SymbolicTraits = font.fontDescriptor.symbolicTraits
                if traits.contains(.traitBold) {
                    style.insert(.bold)
                }
                if traits.contains(.traitItalic) {
                    style.insert(.italic)
                }
            }
            if let underline = attributes[.underlineStyle] as? Int, underline != 0 {
                style.insert(.underline)
            }
            if let strike = attributes[.strikethroughStyle] as? Int, strike != 0 {
                style.insert(.strikethrough)
            }
            var link: String?
            if let url = attributes[.link] as? URL {
                link = url.absoluteString
            } else if let address = attributes[.link] as? String {
                link = address
            }
            runs.append(RichTextRun(string.substring(with: part), style: style, link: link))
        }
        return runs
    }
}
