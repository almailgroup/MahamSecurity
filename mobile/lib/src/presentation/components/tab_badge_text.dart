import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

class TabBadgeText extends StatelessWidget {
  const TabBadgeText({
    super.key,
    required this.text,
    this.count,
  });

  final String text;
  final int? count;

  @override
  Widget build(BuildContext context) {
    final showBadge = count != null && count! > 0;

    return Padding(
      padding: EdgeInsetsDirectional.only(end: showBadge ? Spacing.normal : 0),
      child: Stack(
        clipBehavior: Clip.none,
        alignment: Alignment.center,
        children: [
          Text(
            text,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
          if (showBadge)
            PositionedDirectional(
              top: -4,
              end: -4,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 1.5),
                decoration: BoxDecoration(
                  color: context.colorScheme.error,
                  borderRadius: ShapeBorderRadius.large,
                ),
                child: Text(
                  count! > 99 ? '99+' : count.toString(),
                  style: context.textTheme.labelSmall?.copyWith(
                    color: context.colorScheme.onError,
                    fontWeight: FontWeight.bold,
                    fontSize: 9,
                    height: 1.1,
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}
