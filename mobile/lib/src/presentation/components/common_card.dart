import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

class CommonCard extends StatelessWidget {
  const CommonCard({
    super.key,
    required this.child,
    this.color,
    this.border,
    this.borderRadius,
    this.padding,
    this.width,
  });

  final Widget child;
  final Color? color;
  final BoxBorder? border;
  final BorderRadiusGeometry? borderRadius;
  final EdgeInsetsGeometry? padding;
  final double? width;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final effectiveBorderRadius = borderRadius ?? ShapeBorderRadius.medium;
    final effectiveBorder = border ?? Border.all(color: colorScheme.onPrimaryContainer.applyOpacity(0.3));
    final borderSide = effectiveBorder is Border ? effectiveBorder.top : BorderSide.none;

    Widget content = child;
    if (padding != null) {
      content = Padding(padding: padding!, child: content);
    }
    if (width != null) {
      content = SizedBox(width: width, child: content);
    }

    return Material(
      color: color ?? colorScheme.surfaceContainerHighest.applyOpacity(0.7),
      shape: RoundedRectangleBorder(
        borderRadius: effectiveBorderRadius,
        side: borderSide,
      ),
      clipBehavior: Clip.antiAlias,
      child: content,
    );
  }
}
