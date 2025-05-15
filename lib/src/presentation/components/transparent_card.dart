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
  final ShapeBorder? shape;
  final Color? color;
  final Color? shadowColor;
  final EdgeInsetsGeometry? margin;
  final double? elevation;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    return Card(
      elevation: elevation ?? 0,
      shape: shape,
      clipBehavior: clipBehavior,
      color: color ?? colorScheme.inverseSurface.withValues(alpha: 0.075),
      shadowColor: shadowColor,
      margin: margin,
      child: child,
    );
  }
}
