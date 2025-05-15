import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';

class ColorSafeArea extends StatelessWidget {
  const ColorSafeArea({
    super.key,
    required this.child,
    this.color,
  });

  final Widget child;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    final colorscheme = context.colorScheme;
    return Container(
      color: color ?? colorscheme.surface,
      child: SafeArea(
        top: false,
        right: false,
        left: false,
        child: child,
      ),
    );
  }
}
