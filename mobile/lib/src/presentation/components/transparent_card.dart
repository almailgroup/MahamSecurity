import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';

class TransparentCard extends StatelessWidget {
  const TransparentCard({
    super.key,
    required this.child,
    this.clipBehavior,
    this.shape,
    this.color,
    this.shadowColor,
    this.margin,
    this.elevation,
  });

  final Widget child;
  final Clip? clipBehavior;
  final BorderRadiusGeometry? shape;
  final Color? color;
  final Color? shadowColor;
  final EdgeInsetsGeometry? margin;
  final double? elevation;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    return Container(
      clipBehavior: clipBehavior ?? Clip.none,
      margin: margin,
      decoration: BoxDecoration(
        color: color ?? colorScheme.inverseSurface.withValues(alpha: 0.075),
        borderRadius: shape ?? BorderRadius.zero,
      ),
      child: child,
    );
  }
}
