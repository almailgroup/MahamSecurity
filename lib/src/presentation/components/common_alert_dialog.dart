import 'dart:ui';
import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

class CommonAlertDialog extends StatelessWidget {
  const CommonAlertDialog({
    super.key,
    required this.title,
    this.content,
    this.positiveButton,
    this.negativeButton,
    this.icon,
    this.onClose,
    this.hasCloseButton = false,
    this.customContent,
    this.negativeButtonColor,
    this.positiveButtonColor,
    this.negativeButtonTextStyle,
    this.positiveButtonTextStyle,
    this.backgroundColor,
  });

  final String title;
  final String? content;
  final ModalButton? positiveButton;
  final ModalButton? negativeButton;
  final Widget? icon;
  final void Function()? onClose;
  final bool hasCloseButton;
  final Widget? customContent;
  final Color? negativeButtonColor;
  final Color? positiveButtonColor;
  final TextStyle? negativeButtonTextStyle;
  final TextStyle? positiveButtonTextStyle;
  final Color? backgroundColor;

  @override
  Widget build(BuildContext context) {
    return BackdropFilter(
      filter: ImageFilter.blur(sigmaX: 5, sigmaY: 5),
      child: Dialog(
        insetPadding: const EdgeInsets.all(16),
        clipBehavior: Clip.hardEdge,
        backgroundColor: backgroundColor ?? context.colorScheme.surface,
        child: Container(
          constraints: LayoutConstraints.modalDialog,
          padding: const EdgeInsets.symmetric(horizontal: 14),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                DialogHeader(
                  title: Text(title),
                  onClose: onClose,
                  hasCloseButton: hasCloseButton,
                  backgroundColor: backgroundColor,
                ),
                const Divider(),
                if (icon != null) ...[Center(child: SizedBox(height: 100, width: 100, child: icon!))],
                if (customContent != null)
                  Flexible(child: customContent!)
                else if (content?.isNotEmpty ?? false) ...[
                  Flexible(
                    child: Container(
                      constraints: const BoxConstraints(minHeight: 30),
                      padding: const EdgeInsets.all(Spacing.normal),
                      child: Center(heightFactor: 1.0, child: Text(content!, textAlign: TextAlign.center)),
                    ),
                  ),
                ],
                Padding(
                  padding: const EdgeInsets.fromLTRB(Spacing.normal, Spacing.small, Spacing.normal, Spacing.normal),
                  child: Row(
                    children: [
                      if (negativeButton != null)
                        Expanded(
                          child: MaterialButton(
                            color: negativeButtonColor,
                            onPressed: negativeButton!.onPressed ?? () => context.navigator.pop(),
                            // label: negativeButton!.label,
                            child: Text(negativeButton!.label, style: negativeButtonTextStyle),
                          ),
                        ),
                      if (positiveButton != null && negativeButton != null) const Gap(Spacing.normal),
                      if (positiveButton != null)
                        Expanded(
                          child: MaterialButton(
                            color: positiveButtonColor,
                            onPressed: positiveButton!.onPressed ?? () => context.navigator.pop(),
                            child: Text(positiveButton!.label, style: positiveButtonTextStyle),
                            // label: positiveButton!.label,
                            // backgroundColor: positiveButton?.backgroundColor,
                          ),
                        ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class DialogHeader extends StatelessWidget implements PreferredSizeWidget {
  const DialogHeader({super.key, required this.title, this.hasCloseButton = true, this.onClose, this.backgroundColor});

  final Widget? title;
  final bool hasCloseButton;
  final VoidCallback? onClose;
  final Color? backgroundColor;

  @override
  Size get preferredSize => const Size.fromHeight(kToolbarHeight);

  @override
  Widget build(BuildContext context) {
    final theme = context.theme;

    Widget? middle, trailing;
    if (hasCloseButton) {
      trailing = CloseButton(color: theme.colorScheme.onTertiary, onPressed: onClose ?? () => context.navigator.pop());
    }
    if (title != null) {
      middle = DefaultTextStyle.merge(style: theme.textTheme.titleLarge, textAlign: TextAlign.center, child: title!);
    }

    return Material(
      color: backgroundColor ?? theme.colorScheme.surface,
      child: SafeArea(
        left: false,
        right: false,
        bottom: false,
        child: SizedBox(
          height: kToolbarHeight,
          child: NavigationToolbar(centerMiddle: true, middle: middle, trailing: trailing),
        ),
      ),
    );
  }
}

class ModalButton {
  final String label;
  final VoidCallback? onPressed;
  final Color? backgroundColor;

  const ModalButton({required this.label, required this.onPressed, this.backgroundColor});
}
