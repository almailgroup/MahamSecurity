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
    return Container(
      padding: padding,
      width: width,
      decoration: BoxDecoration(
        borderRadius: borderRadius ?? ShapeBorderRadius.medium,
        color: color ?? colorScheme.surfaceContainerHighest.applyOpacity(0.7),
        border: border ?? Border.all(color: colorScheme.outline.applyOpacity(0.1)),
      ),
      child: child,
    );
  }
}
