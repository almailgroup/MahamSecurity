// ignore_for_file: experimental_member_use
import 'package:flutter/material.dart';
import 'package:flutter_quill/flutter_quill.dart' as quill;
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

// ─── URL Validation ───────────────────────────────────────────────────────────

/// Valid URL prefixes recognised by flutter_quill's LinkValidator.
const _kValidPrefixes = [
  'http://', 'https://', 'ftp://',
  'mailto:', 'tel:', 'sms:', 'callto:', 'whatsapp:',
  'wtai:', 'market:', 'geopoint:', 'ymsgr:', 'msnim:',
  'gtalk:', 'skype:', 'sip:',
];

bool _isValidLink(String url) {
  final v = url.trim();
  return v.isNotEmpty && _kValidPrefixes.any(v.startsWith);
}

// ─── CommonQuillEditor ────────────────────────────────────────────────────────

class CommonQuillEditor extends StatelessWidget {
  const CommonQuillEditor({
    super.key,
    required this.controller,
    this.focusNode,
    this.placeholder,
    this.hasError = false,
    this.errorText,
    this.heightFraction = 0.2,
    this.linkActionPickerDelegate,
    this.showToolbar = true,
    this.onlyRead = false,
  });

  final quill.QuillController controller;
  final FocusNode? focusNode;
  final String? placeholder;
  final bool hasError;
  final String? errorText;
  final double heightFraction;
  final bool showToolbar;
  final bool onlyRead;
  final Future<quill.LinkMenuAction> Function(BuildContext, String, quill.Node)?
      linkActionPickerDelegate;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final tt = Theme.of(context).textTheme;

    final dialogTheme = quill.QuillDialogTheme(
      dialogBackgroundColor: cs.surfaceContainerHigh,
      buttonTextStyle: TextStyle(color: cs.onPrimaryContainer, fontWeight: FontWeight.bold),
      inputTextStyle: TextStyle(color: cs.onPrimaryContainer),
      labelTextStyle: TextStyle(color: cs.onPrimaryContainer),
      buttonStyle: TextButton.styleFrom(foregroundColor: cs.onPrimaryContainer),
      shape: const RoundedRectangleBorder(borderRadius: ShapeBorderRadius.medium),
    );

    return ListView(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      children: [
        if (showToolbar) ...[
          _buildToolbar(context, cs, dialogTheme),
          const Gap(Spacing.small),
        ],
        _buildEditor(context, cs, tt, dialogTheme),
        if (hasError && errorText?.isNotEmpty == true) ...[
          const Gap(Spacing.xSmall),
          Padding(
            padding: const EdgeInsetsDirectional.only(start: Spacing.normal),
            child: Text(errorText!, style: tt.bodySmall?.copyWith(color: cs.error)),
          ),
        ],
      ],
    );
  }

  Widget _buildToolbar(
    BuildContext context,
    ColorScheme cs,
    quill.QuillDialogTheme dialogTheme,
  ) {
    return Container(
      width: double.infinity,
      decoration: BoxDecoration(
        color: cs.surfaceContainerHighest,
        borderRadius: ShapeBorderRadius.medium,
      ),
      child: quill.QuillSimpleToolbar(
        controller: controller,
        config: quill.QuillSimpleToolbarConfig(
          color: Colors.transparent,
          decoration: const BoxDecoration(color: Colors.transparent),
          toolbarSectionSpacing: Spacing.small,
          dialogTheme: dialogTheme,
          buttonOptions: quill.QuillSimpleToolbarButtonOptions(
            linkStyle: quill.QuillToolbarLinkStyleButtonOptions(
              dialogTheme: dialogTheme,
              // NOTE: `dynamic` params are required — flutter_quill's base
              // resolver casts childBuilder to Widget Function(dynamic,dynamic),
              // and Dart function types are contravariant in parameters.
              childBuilder: (dynamic _, dynamic extra) => _CustomLinkIconButton(
                controller:
                    (extra as quill.QuillToolbarLinkStyleButtonExtraOptions).controller,
                cs: cs,
                l10n: context.localizations,
                dialogTheme: dialogTheme,
              ),
            ),
          ),
          showLink: true,
          showBoldButton: true,
          showUndo: false,
          showRedo: false,
          showFontSize: false,
          showFontFamily: false,
          showDividers: false,
          showClipboardCopy: false,
          showClipboardCut: false,
          showClipboardPaste: false,
          showSearchButton: false,
          showHeaderStyle: false,
          showQuote: false,
          showListCheck: false,
          showCodeBlock: false,
          showAlignmentButtons: false,
          showClearFormat: false,
          showStrikeThrough: false,
          showIndent: false,
          showSubscript: false,
          showSuperscript: false,
          showLeftAlignment: false,
          showRightAlignment: false,
          showCenterAlignment: false,
          showInlineCode: false,
          showColorButton: false,
          showBackgroundColorButton: false,
        ),
      ),
    );
  }

  Widget _buildEditor(
    BuildContext context,
    ColorScheme cs,
    TextTheme tt,
    quill.QuillDialogTheme dialogTheme,
  ) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.medium, vertical: Spacing.small),
      height: MediaQuery.of(context).size.height * heightFraction,
      decoration: BoxDecoration(
        color: cs.surfaceContainerHighest,
        borderRadius: ShapeBorderRadius.medium,
        border: Border.all(
          color: hasError ? cs.error : Colors.transparent,
          width: 1.0,
        ),
      ),
      child: quill.QuillEditor.basic(
        controller: controller,
        focusNode: focusNode,
        config: quill.QuillEditorConfig(
          placeholder: placeholder,
          dialogTheme: dialogTheme,
          linkActionPickerDelegate:
              linkActionPickerDelegate ?? _defaultLinkPicker(context, cs),
          enableInteractiveSelection: !onlyRead,
          customStyles: quill.DefaultStyles(
            paragraph: quill.DefaultTextBlockStyle(
              tt.bodyMedium!.copyWith(color: cs.onPrimaryContainer),
              quill.HorizontalSpacing.zero,
              quill.VerticalSpacing.zero,
              quill.VerticalSpacing.zero,
              null,
            ),
            link: TextStyle(
              color: cs.onPrimaryContainer,
              decoration: TextDecoration.underline,
              decorationColor: cs.onPrimaryContainer,
            ),
            placeHolder: quill.DefaultTextBlockStyle(
              tt.bodyMedium!.copyWith(color: cs.onSurface.withValues(alpha: 0.4)),
              quill.HorizontalSpacing.zero,
              quill.VerticalSpacing.zero,
              quill.VerticalSpacing.zero,
              null,
            ),
          ),
        ),
      ),
    );
  }

  /// Default delegate that shows a confirmation dialog before launching a link.
  Future<quill.LinkMenuAction> Function(BuildContext, String, quill.Node)
      _defaultLinkPicker(BuildContext context, ColorScheme cs) {
    return (ctx, link, _) async {
      final launch = await showDialog<bool>(
        context: ctx,
        builder: (_) => AlertDialog(
          backgroundColor: cs.surfaceContainerHigh,
          title: Text(
            context.localizations.openLink,
            style: TextStyle(color: cs.onPrimaryContainer),
          ),
          content: Text(link, style: TextStyle(color: cs.onPrimaryContainer)),
          actions: [
            TextButton(
              onPressed: () => ctx.pop(false),
              child: Text(
                context.localizations.cancel,
                style: TextStyle(color: cs.onPrimaryContainer),
              ),
            ),
            TextButton(
              onPressed: () => ctx.pop(true),
              child: Text(
                context.localizations.openLink,
                style: TextStyle(color: cs.onPrimaryContainer),
              ),
            ),
          ],
        ),
      );
      return launch == true ? quill.LinkMenuAction.launch : quill.LinkMenuAction.none;
    };
  }
}

// ─── _CustomLinkIconButton ────────────────────────────────────────────────────

/// Toolbar icon button that replaces the default quill link button.
/// Listens to [controller] selection changes to reflect the active/toggle state.
class _CustomLinkIconButton extends StatefulWidget {
  const _CustomLinkIconButton({
    required this.controller,
    required this.cs,
    required this.l10n,
    required this.dialogTheme,
  });

  final quill.QuillController controller;
  final ColorScheme cs;
  final AppLocalizations l10n;
  final quill.QuillDialogTheme dialogTheme;

  @override
  State<_CustomLinkIconButton> createState() => _CustomLinkIconButtonState();
}

class _CustomLinkIconButtonState extends State<_CustomLinkIconButton> {
  @override
  void initState() {
    super.initState();
    widget.controller.addListener(_rebuild);
  }

  @override
  void didUpdateWidget(covariant _CustomLinkIconButton old) {
    super.didUpdateWidget(old);
    if (old.controller != widget.controller) {
      old.controller.removeListener(_rebuild);
      widget.controller.addListener(_rebuild);
    }
  }

  @override
  void dispose() {
    widget.controller.removeListener(_rebuild);
    super.dispose();
  }

  void _rebuild() => setState(() {});

  bool get _isLinkSelected {
    final sel = widget.controller.selection;
    if (!sel.isValid || sel.isCollapsed) return false;
    final len = sel.extentOffset - sel.baseOffset;
    if (len <= 0) return false;
    return widget.controller.document
        .collectStyle(sel.baseOffset, len)
        .attributes
        .containsKey(quill.Attribute.link.key);
  }

  ({String text, String link}) get _selectionValues {
    final sel = widget.controller.selection;
    if (!sel.isValid || sel.isCollapsed) return (text: '', link: '');
    final len = sel.extentOffset - sel.baseOffset;
    final doc = widget.controller.document;
    final style = doc.collectStyle(sel.baseOffset, len);
    return (
      text: doc.getPlainText(sel.baseOffset, len).replaceAll('\n', ''),
      link: (style.attributes[quill.Attribute.link.key]?.value as String?) ?? '',
    );
  }

  Future<void> _openDialog() async {
    final init = _selectionValues;
    final result = await showDialog<({String text, String link})>(
      context: context,
      builder: (_) => _CustomLinkDialog(
        initialText: init.text,
        initialLink: init.link,
        cs: widget.cs,
        l10n: widget.l10n,
      ),
    );
    if (result == null || !mounted) return;

    final ctrl = widget.controller;
    final sel = ctrl.selection;
    if (result.text.isNotEmpty) {
      ctrl.replaceText(sel.start, sel.end - sel.start, result.text, null);
      ctrl.formatText(sel.start, result.text.length, quill.LinkAttribute(result.link));
    } else {
      ctrl.formatSelection(quill.LinkAttribute(result.link));
    }
  }

  @override
  Widget build(BuildContext context) {
    return IconButton(
      icon: Icon(
        Icons.link_rounded,
        size: 20,
        color: _isLinkSelected
            ? widget.cs.primary
            : widget.cs.onSurface.withValues(alpha: 0.87),
      ),
      tooltip: widget.l10n.insertURL,
      splashRadius: 18,
      onPressed: _openDialog,
    );
  }
}

// ─── _CustomLinkDialog ────────────────────────────────────────────────────────

/// Link insertion dialog with smart per-field validation.
///
/// Validation rules:
/// - Error shows **only** when the link field has content but the URL is invalid.
/// - Typing in the Text field alone never triggers the link error.
/// - OK button is enabled only when both fields are filled and the URL is valid.
class _CustomLinkDialog extends StatefulWidget {
  const _CustomLinkDialog({
    required this.initialText,
    required this.initialLink,
    required this.cs,
    required this.l10n,
  });

  final String initialText;
  final String initialLink;
  final ColorScheme cs;
  final AppLocalizations l10n;

  @override
  State<_CustomLinkDialog> createState() => _CustomLinkDialogState();
}

class _CustomLinkDialogState extends State<_CustomLinkDialog> {
  late final TextEditingController _textCtrl;
  late final TextEditingController _linkCtrl;
  bool _linkTouched = false;

  @override
  void initState() {
    super.initState();
    _textCtrl = TextEditingController(text: widget.initialText);
    _linkCtrl = TextEditingController(text: widget.initialLink);
    if (widget.initialLink.isNotEmpty) _linkTouched = true;
  }

  @override
  void dispose() {
    _textCtrl.dispose();
    _linkCtrl.dispose();
    super.dispose();
  }

  String get _text => _textCtrl.text.trim();
  String get _link => _linkCtrl.text.trim();
  bool get _linkValid => _isValidLink(_link);
  bool get _canSubmit => _text.isNotEmpty && _link.isNotEmpty && _linkValid;

  String? get _linkError {
    if (!_linkTouched || _link.isEmpty) return null;
    return _linkValid ? null : widget.l10n.pleaseEnterValidLink;
  }

  void _submit() {
    if (_canSubmit) Navigator.of(context).pop((text: _text, link: _link));
  }

  InputDecoration _fieldDecoration(String label, String hint) {
    final cs = widget.cs;
    const radius = BorderRadius.all(Radius.circular(8));
    return InputDecoration(
      labelText: label,
      hintText: hint,
      floatingLabelBehavior: FloatingLabelBehavior.always,
      labelStyle: TextStyle(color: cs.onPrimaryContainer.withValues(alpha: 0.7)),
      floatingLabelStyle: TextStyle(color: cs.primary),
      hintStyle: TextStyle(color: cs.onSurface.withValues(alpha: 0.4), fontSize: 13),
      contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
      enabledBorder: OutlineInputBorder(
        borderRadius: radius,
        borderSide: BorderSide(color: cs.onSurface.withValues(alpha: 0.2)),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: radius,
        borderSide: BorderSide(color: cs.primary, width: 1.5),
      ),
      errorBorder: OutlineInputBorder(
        borderRadius: radius,
        borderSide: BorderSide(color: cs.error),
      ),
      focusedErrorBorder: OutlineInputBorder(
        borderRadius: radius,
        borderSide: BorderSide(color: cs.error, width: 1.5),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final cs = widget.cs;
    final l = widget.l10n;

    return AlertDialog(
      backgroundColor: cs.surfaceContainerHigh,
      shape: const RoundedRectangleBorder(borderRadius: ShapeBorderRadius.medium),
      contentPadding: const EdgeInsets.fromLTRB(20, 16, 20, 8),
      actionsPadding: const EdgeInsets.fromLTRB(20, 0, 20, 14),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          TextField(
            controller: _textCtrl,
            autofocus: true,
            style: TextStyle(color: cs.onPrimaryContainer),
            decoration: _fieldDecoration('Text', l.pleaseEnterTextForYourLink),
            textInputAction: TextInputAction.next,
            onChanged: (_) => setState(() {}),
          ),
          const SizedBox(height: 16),
          TextField(
            controller: _linkCtrl,
            keyboardType: TextInputType.url,
            autocorrect: false,
            style: TextStyle(color: cs.onPrimaryContainer),
            decoration: _fieldDecoration('Link', l.pleaseEnterTheLinkURL).copyWith(
              errorText: _linkError,
              errorStyle: TextStyle(
                color: cs.error,
                fontSize: 11.5,
                fontWeight: FontWeight.w500,
              ),
            ),
            textInputAction: TextInputAction.done,
            onChanged: (v) => setState(() {
              if (v.isNotEmpty) _linkTouched = true;
            }),
            onEditingComplete: _submit,
          ),
          const SizedBox(height: 12),
        ],
      ),
      actions: [
        SizedBox(
          width: double.infinity,
          child: ElevatedButton(
            onPressed: _canSubmit ? _submit : null,
            style: ElevatedButton.styleFrom(
              backgroundColor: cs.primary,
              foregroundColor: cs.onPrimary,
              disabledBackgroundColor: cs.onSurface.withValues(alpha: 0.12),
              disabledForegroundColor: cs.onSurface.withValues(alpha: 0.38),
              elevation: _canSubmit ? 2 : 0,
              shape: const RoundedRectangleBorder(
                borderRadius: BorderRadius.all(Radius.circular(8)),
              ),
              padding: const EdgeInsets.symmetric(vertical: 12),
            ),
            child: Text(l.ok, style: const TextStyle(fontWeight: FontWeight.bold)),
          ),
        ),
      ],
    );
  }
}
