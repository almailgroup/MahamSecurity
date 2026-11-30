import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:security_saas/src/presentation/components/components.dart';

class CommonCircleAvatarIcon extends StatelessWidget {
  const CommonCircleAvatarIcon({super.key, required this.iconAsset, this.color, this.radius = 24, this.iconSize = 24});

  final String iconAsset;
  final Color? color;
  final double radius;
  final double iconSize;

  @override
  Widget build(BuildContext context) {
    return CircleAvatar(
      radius: radius,
      child: SvgImageFromAsset.square(iconAsset, size: iconSize, color: color ?? context.colorScheme.onPrimary),
    );
  }
}
