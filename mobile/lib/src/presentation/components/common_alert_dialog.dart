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

  Widget? _actionButton(
    BuildContext context, {
    required ModalButton? button,
    required ButtonStyle style,
    required TextStyle? textStyle,
  }) {
    if (button == null) return null;
    return ElevatedButton(
      style: style.copyWith(
        padding: const WidgetStatePropertyAll(EdgeInsets.symmetric(vertical: Spacing.small, horizontal: Spacing.small)),
        minimumSize: const WidgetStatePropertyAll(Size(0, 40)),
        tapTargetSize: MaterialTapTargetSize.shrinkWrap,
      ),
      onPressed: button.onPressed ?? () => context.navigator.pop(),
      child: FittedBox(
        fit: BoxFit.scaleDown,
        child: Text(button.label, maxLines: 1, softWrap: false, textAlign: TextAlign.center, style: textStyle),
      ),
    );
  }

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
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              DialogHeader(
                title: Text(title),
                onClose: onClose,
                hasCloseButton: hasCloseButton,
                backgroundColor: backgroundColor,
              ),
              Divider(color: context.colorScheme.onPrimaryContainer.applyOpacity(0.3)),
              if (icon != null) ...[Center(child: SizedBox(height: 100, width: 100, child: icon!))],
              if (customContent != null)
                Expanded(child: customContent!)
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
                        flex: positiveButton == null ? 1 : 2,
                        child: _actionButton(
                          context,
                          button: negativeButton,
                          style: ElevatedButtonSecondaryStyle(context, expanded: false, buttonColor: negativeButtonColor),
                          textStyle: negativeButtonTextStyle,
                        )!,
                      ),
                    if (positiveButton != null && negativeButton != null) const Gap(Spacing.small),
                    if (positiveButton != null)
                      Expanded(
                        flex: negativeButton == null ? 1 : 3,
                        child: _actionButton(
                          context,
                          button: positiveButton,
                          style: ElevatedButtonPrimaryStyle(context, expanded: false, buttonColor: positiveButtonColor),
                          textStyle: positiveButtonTextStyle,
                        )!,
                      ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class DialogHeader extends StatelessWidget implements PreferredSizeWidget {
  const DialogHeader({super.key, required this.title, this.hasCloseButton = true, this.onClose, this.backgroundColor, this.closeButtonColor});

  final Widget? title;
  final bool hasCloseButton;
  final VoidCallback? onClose;
  final Color? backgroundColor;
  final Color? closeButtonColor;

  @override
  Size get preferredSize => const Size.fromHeight(kToolbarHeight);

  @override
  Widget build(BuildContext context) {
    final theme = context.theme;

    Widget? middle, trailing;
    if (hasCloseButton) {
      trailing = CloseButton(color: closeButtonColor ?? theme.colorScheme.onSurface, onPressed: onClose ?? () => context.navigator.pop());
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
