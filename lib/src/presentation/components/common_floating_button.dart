import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';

class CommonFloatingButton extends StatelessWidget {
  const CommonFloatingButton({super.key, required this.onPressed, this.icon, this.iconWidget, this.buttonSize = 56});

  final void Function() onPressed;
  final IconData? icon;
  final Widget? iconWidget;
  final double? buttonSize;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;

    return SizedBox(
      width: buttonSize,
      height: buttonSize,
      child: FittedBox(
        child: FloatingActionButton(
          onPressed: onPressed,
          child: iconWidget ?? Icon(icon ?? Icons.add, color: colorScheme.onPrimary, size: 35),
        ),
      ),
    );
  }
}
