import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:flutter_quill/flutter_quill.dart' as quill;
import 'package:flutter_quill_delta_from_html/parser/html_to_delta.dart';
import 'package:readmore/readmore.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:url_launcher/url_launcher.dart';

class QuillReadMoreViewer extends StatefulWidget {
  final String rawDescription;
  final int trimLines;

  const QuillReadMoreViewer({super.key, required this.rawDescription, this.trimLines = 3});

  @override
  State<QuillReadMoreViewer> createState() => _QuillReadMoreViewerState();
}

class _QuillReadMoreViewerState extends State<QuillReadMoreViewer> {
  quill.QuillController? _quillController;
  bool _isQuill = false;
  late final String plainText;

  @override
  void initState() {
    super.initState();
    _initialize();
  }

  void _initialize() {
    final rawHtml = widget.rawDescription;

    try {
      final delta = HtmlToDelta().convert(rawHtml, transformTableAsEmbed: false);
      final document = quill.Document.fromDelta(delta);

      _quillController = quill.QuillController(document: document, selection: const TextSelection.collapsed(offset: 0));

      _isQuill = true;
      plainText = document.toPlainText().trim();
    } catch (e) {
      // In case something goes wrong, fallback to plain text
      _isQuill = false;
      plainText = rawHtml;
    }
  }

  @override
  void dispose() {
    _quillController?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final localizations = AppLocalizations.of(context);
    if (!_isQuill) {
      return ReadMoreText(
        plainText,
        trimMode: TrimMode.Line,
        trimLines: widget.trimLines,
        trimCollapsedText: localizations.readMore,
        trimExpandedText: localizations.readLess,
        style: theme.textTheme.bodyMedium,
        lessStyle: theme.textTheme.bodyMedium?.copyWith(color: theme.colorScheme.primary),
        moreStyle: theme.textTheme.bodyMedium?.copyWith(color: theme.colorScheme.primary),
      );
    }

    // Quill-formatted viewer with read-more effect
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        ClipRect(
          child: AnimatedSize(
            duration: const Duration(milliseconds: 200),
            curve: Curves.easeInOut,
            child: quill.QuillEditor.basic(
              controller: _quillController!,
              config: quill.QuillEditorConfig(
                textSpanBuilder: (context, node, index, text, textStyle, recognizer) {
                  final attribute = node.style.attributes[quill.Attribute.link.key];
                  if (attribute != null) {
                    final link = attribute.value;
                    return TextSpan(
                      text: text,
                      style: textStyle?.copyWith(
                        color: context.colorScheme.primary,
                        decoration: TextDecoration.underline,
                      ),
                      recognizer:
                          TapGestureRecognizer()
                            ..onTap = () async {
                              final shouldOpen = await showDialog<bool>(
                                context: context,
                                builder:
                                    (_) => AlertDialog(
                                      title: Text(context.localizations.openLink),
                                      content: Text(link.toString()),
                                      actions: [
                                        TextButton(
                                          onPressed: () => Navigator.pop(context, false),
                                          child: Text(context.localizations.cancel),
                                        ),
                                        TextButton(
                                          onPressed: () => Navigator.pop(context, true),
                                          child: Text(context.localizations.openLink),
                                        ),
                                      ],
                                    ),
                              );
                              if (shouldOpen == true) {
                                await launchUrl(Uri.parse(link.toString()));
                              }
                            },
                    );
                  }
                  return TextSpan(text: text, style: textStyle, recognizer: recognizer);
                },

                enableInteractiveSelection: false,
                textSelectionThemeData: const TextSelectionThemeData(
                  selectionColor: Colors.transparent,
                  cursorColor: Colors.transparent,
                ),
                autoFocus: false,
                padding: EdgeInsets.zero,
                customStyles: quill.DefaultStyles(
                  paragraph: quill.DefaultTextBlockStyle(
                    DefaultTextStyle.of(context).style,
                    quill.HorizontalSpacing.zero,
                    quill.VerticalSpacing.zero,
                    quill.VerticalSpacing.zero,
                    null,
                  ),
                  link: TextStyle(
                    color: context.colorScheme.primary,
                    decoration: TextDecoration.underline,
                    decorationColor: context.colorScheme.primary,
                  ),
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}
