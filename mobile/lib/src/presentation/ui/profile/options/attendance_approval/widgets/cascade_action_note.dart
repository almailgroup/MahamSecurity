import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

/// Same note the web shows under penalty, half day, and absent.
class CascadeActionNote extends StatelessWidget {
  const CascadeActionNote({super.key});

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(Spacing.small),
      decoration: BoxDecoration(
        color: colorScheme.onSurface.applyOpacity(0.04),
        borderRadius: ShapeBorderRadius.small,
        border: Border.all(color: colorScheme.outline.applyOpacity(0.2)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(Icons.info_outline, size: 16, color: colorScheme.onSurface.applyOpacity(0.7)),
          const Gap(Spacing.small),
          Expanded(
            child: Text(
              context.localizations.attendanceApprovalActionScopeNote,
              style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurface.applyOpacity(0.7)),
            ),
          ),
        ],
      ),
    );
  }
}
