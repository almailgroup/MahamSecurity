import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/attendance_approval_model.dart';
import 'package:security_saas/src/data/repository/common_repository.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/widgets/attendance_approval_helpers.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/widgets/attendance_approval_inline_action_buttons.dart';
import 'package:security_saas/src/presentation/ui/profile/options/manual_entry/widgets/manual_entry_helpers.dart';
import 'package:security_saas/src/utils/enum.dart';

import '../../../../../../localization/localization.dart';

class ManualEntryListItem extends StatelessWidget {
  const ManualEntryListItem({
    super.key,
    required this.item,
    required this.onTap,
    this.showInlineActions = false,
    this.isDetailedAction = false,
    this.onApprove,
    this.onReject,
    this.onCancel,
    this.onRevoke,
    this.userType,
  });

  final AttendanceApprovalModel item;
  final VoidCallback onTap;
  final bool showInlineActions;
  final bool isDetailedAction;
  final VoidCallback? onApprove;
  final VoidCallback? onReject;
  final VoidCallback? onCancel;
  final VoidCallback? onRevoke;
  final UserType? userType;

  static const _padding = EdgeInsets.all(Spacing.normal);

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;
    final l10n = context.localizations;
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();

    final dateFormat = DateFormat('dd-MM-yyyy');
    final dateTimeFormat = DateFormat('dd/MM/yyyy hh:mm a');
    final shiftTimeFormat = DateFormat('HH:mm');

    String formatDate(DateTime? date) {
      if (date == null) return '—';
      return dateFormat.format(date.toCompanyTimeZone(timezone));
    }

    String formatDateTime(DateTime? date) {
      if (date == null) return '—';
      return dateTimeFormat.format(date.toCompanyTimeZone(timezone));
    }

    String formatTime(DateTime? date) {
      if (date == null) return '—';
      return shiftTimeFormat.format(date.toCompanyTimeZone(timezone));
    }

    final createdAt = item.createdAt ?? item.appliedAt;
    final shiftString = item.manualEntryShiftString;

    String sessionString = '—';
    final action = item.actionType ?? item.appliedActionType;
    if (action == 4) {
      final target = item.targetAttendance;
      if (target != null && target.checkIn != null) {
        final checkIn = formatTime(DateTime.tryParse(target.checkIn!));
        final checkOut = target.checkOut != null ? formatTime(DateTime.tryParse(target.checkOut!)) : l10n.missing;
        sessionString = '$checkIn - $checkOut';
      }
    } else if (action != 3) {
      if (item.checkInTime != null && item.checkOutTime != null) {
        sessionString = '${item.checkInTime} - ${item.checkOutTime}';
      } else if (item.checkInTime != null) {
        sessionString = item.checkInTime!;
      } else if (item.checkOutTime != null) {
        sessionString = item.checkOutTime!;
      }
    }

    final showActions = showInlineActions && item.status == 1;
    final showRevoke = onRevoke != null && ManualEntryStatusHelper.canRevokePenalty(item);
    final siteName = item.site?.name;
    final showSite =
        userType != UserType.siteManagement &&
        userType != UserType.siteSupervisor &&
        !siteName.isNullOrEmpty;

    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: CommonCard(
          padding: EdgeInsets.zero,
          child: InkWell(
            onTap: onTap,
            borderRadius: ShapeBorderRadius.medium,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Padding(
                  padding: _padding,
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      _buildAvatar(context, colorScheme),
                      const Gap(Spacing.normal),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              item.guard?.name ?? 'Unknown',
                              style: textTheme.titleSmall?.copyWith(
                                fontWeight: FontWeight.bold,
                                color: colorScheme.onSurface,
                              ),
                            ),
                            if (item.guard?.email != null) ...[
                              const Gap(Spacing.xSmall),
                              Text(
                                item.guard!.email!,
                                style: textTheme.bodySmall?.copyWith(
                                  color: colorScheme.onSurface.withValues(alpha: 0.6),
                                ),
                              ),
                            ],
                          ],
                        ),
                      ),
                      const Gap(Spacing.small),
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: [
                          _StatusPillBadge(status: item.status ?? 0),
                          if (ManualEntryStatusHelper.dayFinalOwnership(item) case final ownership?) ...[
                            const Gap(Spacing.xSmall),
                            DayFinalOwnershipBadge(ownership: ownership),
                          ],
                        ],
                      ),
                    ],
                  ),
                ),
                Padding(
                  padding: _padding.copyWith(top: 0),
                  child: Column(
                    children: [
                      if (showSite) ...[
                        Align(
                          alignment: Alignment.centerLeft,
                          child: _InfoColumn(label: l10n.sitesManagement, value: siteName!),
                        ),
                        const Gap(Spacing.normal),
                      ],
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Expanded(
                            child: _InfoColumn(
                              label: l10n.manualEntryCardDate,
                              value: formatDate(item.displayScheduledTime),
                            ),
                          ),
                          Expanded(
                            child: _InfoColumn(
                              label: l10n.manualEntryCardRequestTime,
                              value: formatDateTime(createdAt),
                            ),
                          ),
                        ],
                      ),
                      const Gap(Spacing.normal),
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Expanded(
                            child: _InfoColumn(label: l10n.manualEntryCardShiftTime, value: shiftString),
                          ),
                          Expanded(
                            child: _InfoColumn(label: l10n.manualEntryCardSessionTime, value: sessionString),
                          ),
                        ],
                      ),
                      const Gap(Spacing.normal),
                      Align(
                        alignment: Alignment.centerLeft,
                        child: _InfoColumn(
                          label: l10n.manualEntryCardEntryAction,
                          value: isDetailedAction ? item.detailedSiteRequestedActionLabel : item.manualEntryActionLabel,
                        ),
                      ),
                    ],
                  ),
                ),
                if (showActions) ...[
                  const Divider(height: 1, thickness: 1),
                  Padding(
                    padding: _padding,
                    child: userType != UserType.siteSupervisor
                        ? AttendanceApprovalInlineActionButtons(onApprove: onApprove, onReject: onReject)
                        : AttendanceApprovalActionButton(
                            label: l10n.cancel.toUpperCase(),
                            color: context.colorScheme.error,
                            onPressed: onCancel,
                            textStyle: textTheme.labelMedium,
                          ),
                  ),
                ],
                if (showRevoke)
                  Padding(
                    padding: _padding,
                    child: AttendanceApprovalActionButton(
                      label: l10n.approvalRevokeCurrentFinal.toUpperCase(),
                      color: colorScheme.error,
                      onPressed: onRevoke,
                      textStyle: textTheme.labelMedium,
                    ),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildAvatar(BuildContext context, ColorScheme colorScheme) {
    final profileImage = item.guard?.profileImage;
    if (profileImage.isNullOrEmpty) {
      return CircleAvatar(
        backgroundColor: colorScheme.primary.applyOpacity(0.1),
        radius: 22,
        child: Icon(Icons.person_outline, size: 22, color: colorScheme.primary),
      );
    }

    return Container(
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        border: Border.all(color: colorScheme.outline.applyOpacity(0.2)),
      ),
      child: ClipOval(
        child: NetworkImageBuilder(
          imageUrl: '${AppEnvironment.fromDartEnvironment().imageBaseUrl}$profileImage',
          fit: BoxFit.cover,
          height: 44,
          width: 44,
          placeholderBuilder: (context) => const UserAvatar(),
        ),
      ),
    );
  }
}

class _StatusPillBadge extends StatelessWidget {
  const _StatusPillBadge({required this.status});

  final int status;

  String _buildStatusLabel(int? status) {
    return ManualEntryStatusHelper.label(status);
  }

  Color _buildStatusColor(int? status, BuildContext context) {
    return ManualEntryStatusHelper.color(status, context);
  }

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final statusLabel = _buildStatusLabel(status);
    final statusColor = _buildStatusColor(status, context);

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xSmall),
      decoration: BoxDecoration(
        color: colorScheme.surface,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: statusColor),
      ),
      child: Text(
        statusLabel,
        style: context.textTheme.labelMedium?.copyWith(color: statusColor, fontWeight: FontWeight.w600),
      ),
    );
  }
}

class _InfoColumn extends StatelessWidget {
  const _InfoColumn({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    final textTheme = context.textTheme;
    final colorScheme = context.colorScheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(
          label,
          style: textTheme.labelSmall?.copyWith(
            color: colorScheme.onSurface.withValues(alpha: 0.5),
            fontWeight: FontWeight.w500,
          ),
          textAlign: TextAlign.start,
        ),
        const Gap(2),
        Text(
          value,
          style: textTheme.bodyMedium?.copyWith(color: colorScheme.onSurface, fontWeight: FontWeight.w500),
          textAlign: TextAlign.start,
        ),
      ],
    );
  }
}

class ManualEntryListItemShimmer extends StatelessWidget {
  const ManualEntryListItemShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: CommonCard(
          color: context.colorScheme.surface,
          padding: EdgeInsets.zero,
          child: const Padding(
            padding: ManualEntryListItem._padding,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    BoxShimmer(width: 44, height: 44, radius: 22),
                    Gap(Spacing.normal),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [TextShimmer(width: 140), Gap(Spacing.xSmall), TextShimmer(width: 180)],
                      ),
                    ),
                    Gap(Spacing.small),
                    BoxShimmer(width: 72, height: 28, radius: 14),
                  ],
                ),
                Gap(Spacing.normal),
                Row(
                  children: [
                    Expanded(child: BoxShimmer(width: double.infinity, height: 40)),
                    Gap(Spacing.normal),
                    Expanded(child: BoxShimmer(width: double.infinity, height: 40)),
                  ],
                ),
                Gap(Spacing.normal),
                Row(
                  children: [
                    Expanded(child: BoxShimmer(width: double.infinity, height: 40)),
                    Gap(Spacing.normal),
                    Expanded(child: BoxShimmer(width: double.infinity, height: 40)),
                  ],
                ),
                Gap(Spacing.normal),
                BoxShimmer(width: double.infinity, height: 40),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
