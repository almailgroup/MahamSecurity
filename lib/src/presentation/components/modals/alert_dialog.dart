import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

class CustomAlertDialog extends StatelessWidget {
  const CustomAlertDialog({
    super.key,
    this.icon,
    required this.title,
    this.description,
    this.action,
    this.descriptionWidget,
    this.descriptionTextAlign,
  });

  final Widget? icon;
  final String title;
  final String? description;
  final Widget? action;
  final Widget? descriptionWidget;
  final AlignmentGeometry? descriptionTextAlign;

  @override
  Widget build(BuildContext context) {
    final ThemeData(:colorScheme, :textTheme) = context.theme;

    return Dialog(
      backgroundColor: colorScheme.surface,
      child: ConstrainedBox(
        constraints: LayoutConstraints.modalDialog,
        child: Padding(
          padding: const EdgeInsets.all(Spacing.large),
          child: DefaultTextStyle.merge(
            textAlign: TextAlign.center,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                if (icon != null) ...[
                  ConstrainedBox(constraints: const BoxConstraints(maxHeight: 160), child: icon!),
                  const SizedBox(height: Spacing.xLarge),
                ],
                Column(
                  mainAxisSize: MainAxisSize.min,
                  spacing: Spacing.small,
                  children: [
                    DefaultTextStyle.merge(
                      style: textTheme.headlineSmall,
                      textAlign: TextAlign.center,
                      child: Text(title),
                    ),
                    if (description != null)
                      Align(
                        alignment: descriptionTextAlign ?? Alignment.center,
                        child: DefaultTextStyle.merge(textAlign: TextAlign.center, child: Text(description!)),
                      ),
                  ],
                ),
                if (descriptionWidget != null) ...[
                  const SizedBox(height: Spacing.small),
                  Flexible(
                    child: SingleChildScrollView(
                      child: descriptionWidget!,
                    ),
                  ),
                ],
                if (action != null) ...[
                  const SizedBox(height: Spacing.xLarge),
                  action!,
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}
