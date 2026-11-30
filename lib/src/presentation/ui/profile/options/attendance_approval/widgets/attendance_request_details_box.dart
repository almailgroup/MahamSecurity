import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/data/model/attendance_approval_model.dart';
import 'package:security_saas/src/data/repository/common_repository.dart';
import 'package:security_saas/src/presentation/components/common_card.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/widgets/attendance_approval_helpers.dart';

class AttendanceRequestDetailsBox extends StatelessWidget {
  const AttendanceRequestDetailsBox({super.key, required this.item, this.shiftContext});

  final AttendanceApprovalModel item;
  final ShiftContext? shiftContext;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
    final timeFormat = DateFormat('dd/MM/yyyy hh:mm a');

    String formatDateTime(DateTime? dateTime) {
      if (dateTime == null) return '—';
      return timeFormat.format(dateTime.toCompanyTimeZone(timezone));
    }

    final badges = AttendanceEntryBadgeHelper.entryBadges(item);

    return CommonCard(
      padding: const EdgeInsets.all(Spacing.normal),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                'Request Details',
                style: textTheme.titleSmall?.copyWith(fontWeight: FontWeight.bold),
              ),
              if (item.type != null)
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: Spacing.small,
                    vertical: Spacing.xSmall,
                  ),
                  decoration: BoxDecoration(
                    color: colorScheme.surfaceContainerHighest,
                    borderRadius: ShapeBorderRadius.large,
                  ),
                  child: Text(
                    AttendanceApprovalTypeHelper.label(item.type),
                    style: textTheme.labelSmall?.copyWith(
                      color: colorScheme.onSurfaceVariant,
                    ),
                  ),
                )
              else if (badges.isNotEmpty)
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: Spacing.small,
                    vertical: Spacing.xSmall,
                  ),
                  decoration: BoxDecoration(
                    color: colorScheme.surfaceContainerHighest,
                    borderRadius: ShapeBorderRadius.large,
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(
                        AttendanceEntryBadgeHelper.icon(badges.first),
                        size: 12,
                        color: colorScheme.onSurfaceVariant,
                      ),
                      const Gap(Spacing.xSmall),
                      Text(
                        AttendanceEntryBadgeHelper.label(badges.first),
                        style: textTheme.labelSmall?.copyWith(
                          color: colorScheme.onSurfaceVariant,
                        ),
                      ),
                    ],
                  ),
                ),
            ],
          ),
          const Gap(Spacing.normal),
          Row(
            children: [
              Expanded(
                child: _DetailItem(
                  label: 'Employee Name',
                  value: item.guard?.name ?? '—',
                ),
              ),
              const Gap(Spacing.small),
              Expanded(
                child: _DetailItem(
                  label: 'Shift',
                  value: shiftContext?.shiftName ?? item.shiftContext?.shiftName ?? item.shift?.shiftName ?? '—',
                ),
              ),
            ],
          ),
          const Gap(Spacing.small),
          Row(
            children: [
              Expanded(
                child: _DetailItem(
                  label: 'Scheduled Time',
                  value: formatDateTime(item.displayScheduledTime),
                ),
              ),
              const Gap(Spacing.small),
              Expanded(
                child: _DetailItem(
                  label: 'Actual Time',
                  value: formatDateTime(item.displayActualTime),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _DetailItem extends StatelessWidget {
  const _DetailItem({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;

    return CommonCard(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.medium, vertical: Spacing.small),
      color: colorScheme.surface,
      borderRadius: ShapeBorderRadius.small,
      border: Border.all(color: colorScheme.outline.applyOpacity(0.2)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: textTheme.labelSmall?.copyWith(
              color: colorScheme.onSurface.applyOpacity(0.5),
              fontSize: 10,
            ),
          ),
          const Gap(2),
          Text(
            value,
            style: textTheme.labelMedium?.copyWith(
              fontWeight: FontWeight.bold,
            ),
          ),
        ],
      ),
    );
  }
}
