import 'package:flutter/material.dart';

class LinkTextSpan extends TextSpan {
  const LinkTextSpan({required super.text, super.style, required this.onPressed});

  final VoidCallback? onPressed;
}

class LinkText extends StatelessWidget {
  const LinkText({super.key, required this.spans, this.style, this.textAlign});

  final List<TextSpan> spans;
  final TextStyle? style;
  final TextAlign? textAlign;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final effectiveTextStyle = DefaultTextStyle.of(context).style
        .copyWith(color: theme.colorScheme.onSurfaceVariant)
        .merge(style);

    final linkTextStyle = effectiveTextStyle.copyWith(
      color: theme.colorScheme.primary,
      fontWeight: FontWeight.w600,
    );

    return RichText(
      textAlign: textAlign ?? TextAlign.start,
      text: TextSpan(
        children: spans.map((span) {
          if (span is LinkTextSpan && span.onPressed != null) {
            return WidgetSpan(
              alignment: PlaceholderAlignment.baseline,
              baseline: TextBaseline.alphabetic,
              child: InkWell(
                onTap: span.onPressed,
                borderRadius: BorderRadius.circular(15),
                splashFactory: InkSplash.splashFactory,
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 3),
                  child: Text(
                    span.text ?? '',
                    style: linkTextStyle.merge(span.style),
                  ),
                ),
              ),
            );
          } else {
            return span;
          }
        }).toList(),
      ),
    );
  }
}

