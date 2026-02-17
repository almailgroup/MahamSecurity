import 'package:flutter/material.dart';
import 'package:flutter_quill/flutter_quill.dart' as quill;
import 'package:flutter_quill/flutter_quill.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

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

  /// Optional link action delegate
  final Future<LinkMenuAction> Function(BuildContext, String, Node)? linkActionPickerDelegate;

  @override
  Widget build(BuildContext context) {
    final colorScheme = Theme.of(context).colorScheme;
    final textTheme = Theme.of(context).textTheme;

    return ListView(
      shrinkWrap: true,
      children: [
        if (showToolbar) ...[
          Container(
            width: double.infinity,
            decoration: BoxDecoration(
              color: colorScheme.surfaceContainerHighest,
              borderRadius: ShapeBorderRadius.medium,
            ),
            child: quill.QuillSimpleToolbar(
              controller: controller,

              config: quill.QuillSimpleToolbarConfig(
                color: colorScheme.onSurface,
                decoration: BoxDecoration(color: colorScheme.onSurface),
                toolbarSectionSpacing: Spacing.small,
                showUndo: false,
                showRedo: false,
                showFontSize: false,
                showFontFamily: false,
                showDividers: false,
                showClipboardCopy: false,
                showClipboardCut: false,
                showClipboardPaste: false,
                showLink: true,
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
          ),
          const Gap(Spacing.small),
        ],
        Container(
          padding: const EdgeInsets.symmetric(horizontal: Spacing.medium, vertical: Spacing.small),
          height: MediaQuery.of(context).size.height * heightFraction,
          decoration: BoxDecoration(
            color: colorScheme.surfaceContainerHighest,
            borderRadius: ShapeBorderRadius.medium,
            border: Border.all(color: hasError ? colorScheme.error : Colors.transparent, width: 1.0),
          ),
          child: quill.QuillEditor.basic(
            controller: controller,
            focusNode: focusNode,
            config: quill.QuillEditorConfig(
              placeholder: placeholder,
              linkActionPickerDelegate: (context, link, node) async {
                final shouldLaunch = await showDialog<bool>(
                  context: context,
                  builder: (_) => AlertDialog(
                    title: Text(context.localizations.openLink),
                    content: Text(link),
                    actions: [
                      TextButton(onPressed: () => context.pop(false), child: Text(context.localizations.cancel)),
                      TextButton(onPressed: () => context.pop(true), child: Text(context.localizations.openLink)),
                    ],
                  ),
                );

                return shouldLaunch == true ? LinkMenuAction.launch : LinkMenuAction.none;
              },
              enableInteractiveSelection: !onlyRead,
              customStyles: quill.DefaultStyles(
                link: TextStyle(
                  color: colorScheme.primary,
                  decoration: TextDecoration.underline,
                  decorationColor: colorScheme.primary,
                ),
                placeHolder: quill.DefaultTextBlockStyle(
                  textTheme.bodyMedium!.copyWith(color: colorScheme.onSurface),
                  quill.HorizontalSpacing.zero,
                  quill.VerticalSpacing.zero,
                  quill.VerticalSpacing.zero,
                  null,
                ),
              ),
            ),
          ),
        ),
        if (hasError && errorText != null && errorText!.isNotEmpty) ...[
          const Gap(Spacing.xSmall),
          Padding(
            padding: const EdgeInsets.only(left: Spacing.normal),
            child: Text(errorText!, style: textTheme.bodySmall?.copyWith(color: colorScheme.error)),
          ),
        ],
      ],
    );
  }
}
