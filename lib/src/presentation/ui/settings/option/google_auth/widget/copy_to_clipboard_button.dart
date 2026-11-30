import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

enum CopyIconButtonSize { small, medium, large }

class CopyIconButton extends StatefulWidget {
  final String textToCopy;
  final bool isFilled;
  final CopyIconButtonSize size;

  const CopyIconButton({
    super.key,
    required this.textToCopy,
    this.isFilled = false,
    this.size = CopyIconButtonSize.medium,
  });

  factory CopyIconButton.filled({
    required String textToCopy,
    CopyIconButtonSize size = CopyIconButtonSize.large,
    Key? key,
  }) {
    return CopyIconButton(key: key, textToCopy: textToCopy, isFilled: true, size: size);
  }

  @override
  State<CopyIconButton> createState() => _CopyIconButtonState();
}

class _CopyIconButtonState extends State<CopyIconButton> {
  final ValueNotifier<bool> _copiedNotifier = ValueNotifier(false);

  void copyToClipboard(BuildContext context, String content) {
    Clipboard.setData(ClipboardData(text: content)).then((value) {
      if (context.mounted) {
        showSuccessMessage(context: context, content: AppLocalizations.of(context).copiedToClipboard);
      }
    });
  }

  void _handleCopy() {
    if (_copiedNotifier.value) return;
    copyToClipboard(context, widget.textToCopy);
    _copiedNotifier.value = true;
    Future.delayed(const Duration(seconds: 2), () {
      if (mounted) {
        _copiedNotifier.value = false;
      }
    });
  }

  @override
  void dispose() {
    _copiedNotifier.dispose();
    super.dispose();
  }

  double _getSize() {
    switch (widget.size) {
      case CopyIconButtonSize.small:
        return 24;
      case CopyIconButtonSize.medium:
        return 28;
      case CopyIconButtonSize.large:
        return 36;
    }
  }

  double _getIconSize() {
    switch (widget.size) {
      case CopyIconButtonSize.small:
        return 16;
      case CopyIconButtonSize.medium:
        return 20;
      case CopyIconButtonSize.large:
        return 24;
    }
  }

  @override
  Widget build(BuildContext context) {
    final colorScheme = Theme.of(context).colorScheme;
    final size = _getSize();
    final iconSize = _getIconSize();

    return ValueListenableBuilder<bool>(
      valueListenable: _copiedNotifier,
      builder: (context, copied, _) {
        final icon = AnimatedSwitcher(
          duration: const Duration(milliseconds: 300),
          child: Icon(
            Icons.copy,
            key: ValueKey(copied),
            size: iconSize,
            color: widget.isFilled ? Colors.white : colorScheme.onSurfaceVariant,
          ),
        );

        if (widget.isFilled) {
          return SizedBox(
            width: size,
            height: size,
            child: IconButton(
              style: IconButton.styleFrom(
                shape: const RoundedRectangleBorder(borderRadius: BorderRadius.all(Radius.circular(8))),
                backgroundColor: colorScheme.primary,
                // padding: const EdgeInsets.all(4),
                padding: const EdgeInsets.all(Spacing.xSmall),
                tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                minimumSize: Size.zero,
              ),
              onPressed: _handleCopy,
              icon: icon,
            ),
          );
        } else {
          return InkWell(
            onTap: _handleCopy,
            borderRadius: BorderRadius.circular(8),
            child: Container(
              width: size,
              height: size,
              // padding: const EdgeInsets.all(4),
              padding: const EdgeInsets.all(Spacing.xSmall),
              child: icon,
            ),
          );
        }
      },
    );
  }
}

class CopyTextTile extends StatelessWidget {
  final String text;
  final bool isFilled;
  final CopyIconButtonSize size;
  final EdgeInsetsGeometry? padding;
  final BoxConstraints? constraints;

  const CopyTextTile({
    super.key,
    required this.text,
    this.isFilled = true,
    this.size = CopyIconButtonSize.large,
    this.padding,
    this.constraints,
  });

  @override
  Widget build(BuildContext context) {
    final colorScheme = Theme.of(context).colorScheme;

    return Container(
      constraints: constraints ?? LayoutConstraints.formField,
      decoration: BoxDecoration(color: colorScheme.inversePrimary, borderRadius: ShapeBorderRadius.medium),
      padding: padding ?? const EdgeInsets.all(Spacing.small),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Expanded(
            child: Padding(
              padding: const EdgeInsetsDirectional.only(start: Spacing.small, end: Spacing.small),
              child: SingleChildScrollView(scrollDirection: Axis.horizontal, child: Text(text)),
            ),
          ),
          CopyIconButton(textToCopy: text, isFilled: isFilled, size: size),
        ],
      ),
    );
  }
}
