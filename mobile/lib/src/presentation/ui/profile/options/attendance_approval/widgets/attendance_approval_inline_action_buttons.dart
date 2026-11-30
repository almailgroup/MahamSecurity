import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

class AttendanceApprovalInlineActionButtons extends StatelessWidget {
  const AttendanceApprovalInlineActionButtons({
    super.key,
    required this.onReject,
    required this.onApprove,
  });

  final VoidCallback? onReject;
  final VoidCallback? onApprove;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final textTheme = context.textTheme;
    const approveColor = AppColors.greenColor;
    final rejectColor = context.colorScheme.error;

    return Row(
      children: [
        Expanded(
          child: AttendanceApprovalActionButton(
            label: l10n.reject.toUpperCase(),
            color: rejectColor,
            onPressed: onReject,
            textStyle: textTheme.labelMedium,
          ),
        ),
        const Gap(Spacing.small),
        Expanded(
          child: AttendanceApprovalActionButton(
            label: l10n.approve.toUpperCase(),
            color: approveColor,
            onPressed: onApprove,
            textStyle: textTheme.labelMedium,
          ),
        ),
      ],
    );
  }
}

class AttendanceApprovalActionButton extends StatelessWidget {
  const AttendanceApprovalActionButton({
    super.key,
    required this.label,
    required this.color,
    required this.textStyle,
    this.onPressed,
  });

  final String label;
  final Color color;
  final TextStyle? textStyle;
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onPressed,
      borderRadius: ShapeBorderRadius.small,
      child: Container(
        decoration: BoxDecoration(
          borderRadius: ShapeBorderRadius.small,
          color: color.applyOpacity(0.1),
          border: Border.all(color: color.applyOpacity(0.35)),
        ),
        padding: const EdgeInsets.symmetric(vertical: Spacing.medium),
        alignment: Alignment.center,
        child: Text(
          label,
          textAlign: TextAlign.center,
          maxLines: 2,
          overflow: TextOverflow.ellipsis,
          style: textStyle?.copyWith(
            color: color,
            fontWeight: FontWeight.bold,
            letterSpacing: 0.4,
          ),
        ),
      ),
    );
  }
}
