import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/attendance_approval_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/widgets/attendance_approval_helpers.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance_approval/widgets/attendance_approval_inline_action_buttons.dart';
import 'package:security_saas/src/utils/enum.dart';

class AttendanceApprovalListItem extends StatelessWidget {
  const AttendanceApprovalListItem({
    super.key,
    required this.item,
    required this.onTap,
    this.showInlineActions = false,
    this.isDetailView = false,
    this.onApprove,
    this.onReject,
    this.onRevoke,
  });

  final AttendanceApprovalModel item;
  final VoidCallback onTap;
  final bool showInlineActions;
  final bool isDetailView;
  final VoidCallback? onApprove;
  final VoidCallback? onReject;
  final VoidCallback? onRevoke;

  static const _headerPadding = EdgeInsets.fromLTRB(
    Spacing.normal,
    Spacing.normal,
    Spacing.normal,
    Spacing.medium,
  );
  static const _sectionPadding = EdgeInsets.symmetric(
    horizontal: Spacing.normal,
    vertical: Spacing.medium,
  );
  static const _footerPadding = EdgeInsets.fromLTRB(
    Spacing.normal,
    Spacing.medium,
    Spacing.normal,
    Spacing.normal,
  );

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
    final timeFormat = DateFormat('hh:mm a');
    final dateFormat = DateFormat('dd/MM/yyyy');
    final stackDateFormat = DateFormat('MMM dd, yyyy');
    final mutedColor = colorScheme.onSurface.applyOpacity(0.55);

    String formatTimeOnly(DateTime? dateTime) {
      if (dateTime == null) return '—';
      return timeFormat.format(dateTime.toCompanyTimeZone(timezone));
    }

    String formatDateOnly(DateTime? dateTime) {
      if (dateTime == null) return '—';
      return dateFormat.format(dateTime.toCompanyTimeZone(timezone));
    }

    String formatStackDate(DateTime? dateTime) {
      if (dateTime == null) return '—';
      return stackDateFormat.format(dateTime.toCompanyTimeZone(timezone));
    }

    final shiftDate = item.scheduledTime ?? item.shiftContext?.shiftDate;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final userType = UserType.fromValue(userData?.userType);

    final showActions = showInlineActions && AttendanceApprovalActionsHelper.shouldShowInlineActions(item, userType);
    final showRevoke = onRevoke != null && AttendanceApprovalActionsHelper.canRevokePenalty(item);

    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: CommonCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Material(
                color: Colors.transparent,
                child: InkWell(
                  onTap: onTap,
                  borderRadius: showActions || showRevoke || AttendanceApprovalFinalStatusHelper.shouldShow(item)
                      ? const BorderRadius.only(
                          topLeft: RadiusValues.medium,
                          topRight: RadiusValues.medium,
                        )
                      : ShapeBorderRadius.medium,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Padding(
                        padding: _headerPadding,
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
                                    item.guard?.name ?? '—',
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                                  ),
                                  const Gap(Spacing.xSmall),
                                  Text(
                                    item.guard?.email ?? '—',
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: textTheme.bodySmall?.copyWith(color: mutedColor),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                      if (isDetailView) ...[
                        const CommonDivider(paddingSize: Spacing.none),
                        Padding(
                          padding: _sectionPadding,
                          child: _DetailMetaSection(
                            date: formatDateOnly(shiftDate),
                            graceMinutes: item.graceMinutes ?? 0,
                          ),
                        ),
                      ],
                      const CommonDivider(paddingSize: Spacing.none),
                      Padding(
                        padding: _sectionPadding,
                        child: _ScheduleComparisonSection(
                          scheduledDate: formatStackDate(item.displayScheduledTime),
                          scheduledTime: formatTimeOnly(item.displayScheduledTime),
                          actualDate: formatStackDate(item.displayActualTime),
                          actualTime: formatTimeOnly(item.displayActualTime),
                          type: item.type,
                          minutesDeviation: item.minutesDeviation,
                          entryBadges: AttendanceEntryBadgeHelper.entryBadges(item),
                        ),
                      ),
                      const CommonDivider(paddingSize: Spacing.none),
                      Padding(
                        padding: _footerPadding,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            _ApprovalStatusTilesRow(
                              siteStatus: item.siteStatus,
                              companyStatus: item.companyStatus,
                            ),
                            if (AttendanceApprovalActionsHelper.dayFinalOwnership(item) case final ownership?) ...[
                              const Gap(Spacing.small),
                              DayFinalOwnershipBadge(ownership: ownership),
                            ],
                            if (AttendanceApprovalFinalStatusHelper.shouldShow(item)) ...[
                              const Gap(Spacing.small),
                              _FinalStatusSection(item: item),
                            ],
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              if (showActions)
                _InlineActionsFooter(
                  onApprove: onApprove,
                  onReject: onReject,
                ),
              if (showRevoke)
                Padding(
                  padding: const EdgeInsets.fromLTRB(Spacing.normal, 0, Spacing.normal, Spacing.normal),
                  child: AttendanceApprovalActionButton(
                    label: context.localizations.approvalRevokeCurrentFinal.toUpperCase(),
                    color: colorScheme.error,
                    onPressed: onRevoke,
                    textStyle: textTheme.labelMedium,
                  ),
                ),
            ],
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

class _DetailMetaSection extends StatelessWidget {
  const _DetailMetaSection({
    required this.date,
    required this.graceMinutes,
  });

  final String date;
  final int graceMinutes;

  static const _labelStyle = TextStyle(
    fontWeight: FontWeight.w500,
    letterSpacing: 0.4,
  );

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final textTheme = context.textTheme;
    final mutedColor = context.colorScheme.onSurface.applyOpacity(0.55);
    final labelTextStyle = textTheme.labelSmall?.copyWith(color: mutedColor).merge(_labelStyle);
    final valueTextStyle = textTheme.titleSmall?.copyWith(fontWeight: FontWeight.bold);

    return Row(
      children: [
        Expanded(
          child: _TimeBlock(
            label: l10n.attendanceApprovalDateLabel,
            value: date,
            labelStyle: labelTextStyle,
            valueStyle: valueTextStyle,
            crossAxisAlignment: CrossAxisAlignment.start,
          ),
        ),
        const _ScheduledActualDivider(),
        Expanded(
          child: _TimeBlock(
            label: l10n.attendanceApprovalGracePeriod,
            value: l10n.attendanceApprovalGracePeriodMinutes(graceMinutes.toString()),
            labelStyle: labelTextStyle,
            valueStyle: valueTextStyle,
            crossAxisAlignment: CrossAxisAlignment.end,
          ),
        ),
      ],
    );
  }
}

class _ScheduleComparisonSection extends StatelessWidget {
  const _ScheduleComparisonSection({
    required this.scheduledDate,
    required this.scheduledTime,
    required this.actualDate,
    required this.actualTime,
    required this.type,
    required this.minutesDeviation,
    required this.entryBadges,
  });

  final String scheduledDate;
  final String scheduledTime;
  final String actualDate;
  final String actualTime;
  final int? type;
  final int? minutesDeviation;
  final List<AttendanceEntryBadgeType> entryBadges;

  static const _labelStyle = TextStyle(
    fontWeight: FontWeight.w500,
    letterSpacing: 0.5,
  );

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final textTheme = context.textTheme;
    final colorScheme = context.colorScheme;
    final mutedColor = colorScheme.onSurface.applyOpacity(0.45);
    final dateColor = colorScheme.onSurface.applyOpacity(0.55);
    final labelTextStyle = textTheme.labelSmall?.copyWith(
      color: mutedColor,
      fontSize: 10,
    ).merge(_labelStyle);
    final dateTextStyle = textTheme.bodySmall?.copyWith(color: dateColor);
    final timeTextStyle = textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w600);
    final duration = AttendanceApprovalDeviationHelper.formatDuration(minutesDeviation);
    final hasDeviation = (minutesDeviation ?? 0) > 0;
    final typeLabel = AttendanceApprovalTypeHelper.centerTypeLabel(type).replaceAll('\n', ' ');

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              Expanded(
                child: _ScheduleTimeColumn(
                  label: l10n.attendanceApprovalScheduled,
                  time: scheduledTime,
                  date: scheduledDate,
                  labelStyle: labelTextStyle,
                  timeStyle: timeTextStyle,
                  dateStyle: dateTextStyle,
                  alignEnd: false,
                ),
              ),
              const _ScheduledActualDivider(),
              Expanded(
                child: _ScheduleTimeColumn(
                  label: l10n.attendanceApprovalActual,
                  time: actualTime,
                  date: actualDate,
                  labelStyle: labelTextStyle,
                  timeStyle: timeTextStyle,
                  dateStyle: dateTextStyle,
                  alignEnd: true,
                ),
              ),
            ],
          ),
        ),
        if (hasDeviation || entryBadges.isNotEmpty) ...[
          const Gap(Spacing.small),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.symmetric(
              horizontal: Spacing.medium,
              vertical: Spacing.small + 2,
            ),
            decoration: BoxDecoration(
              color: colorScheme.onSurface.applyOpacity(0.04),
              borderRadius: ShapeBorderRadius.medium,
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (hasDeviation) ...[
                  Text(
                    typeLabel,
                    style: textTheme.labelSmall?.copyWith(
                      color: mutedColor,
                      fontWeight: FontWeight.w600,
                      fontSize: 10,
                      letterSpacing: 0.5,
                    ),
                  ),
                  const Gap(2),
                  Text(
                    duration,
                    style: textTheme.titleSmall?.copyWith(
                      color: colorScheme.error,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ],
                if (entryBadges.isNotEmpty) ...[
                  if (hasDeviation) const Gap(Spacing.xSmall),
                  Wrap(
                    spacing: Spacing.xSmall,
                    runSpacing: Spacing.xSmall,
                    children: entryBadges.map((badge) => _EntryFlagBadge(type: badge)).toList(),
                  ),
                ],
              ],
            ),
          ),
        ],
      ],
    );
  }
}

class _ScheduleTimeColumn extends StatelessWidget {
  const _ScheduleTimeColumn({
    required this.label,
    required this.time,
    required this.date,
    required this.labelStyle,
    required this.timeStyle,
    required this.dateStyle,
    required this.alignEnd,
  });

  final String label;
  final String time;
  final String date;
  final TextStyle? labelStyle;
  final TextStyle? timeStyle;
  final TextStyle? dateStyle;
  final bool alignEnd;

  @override
  Widget build(BuildContext context) {
    final align = alignEnd ? CrossAxisAlignment.end : CrossAxisAlignment.start;
    final textAlign = alignEnd ? TextAlign.end : TextAlign.start;

    return Column(
      crossAxisAlignment: align,
      children: [
        Text(label, style: labelStyle, textAlign: textAlign),
        const Gap(3),
        Text(time, style: timeStyle, textAlign: textAlign),
        Text(date, style: dateStyle, textAlign: textAlign),
      ],
    );
  }
}

class _ApprovalStatusTilesRow extends StatelessWidget {
  const _ApprovalStatusTilesRow({
    required this.siteStatus,
    required this.companyStatus,
  });

  final int? siteStatus;
  final int? companyStatus;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    return Row(
      children: [
        Expanded(
          child: _ApprovalStatusTile(
            label: l10n.attendanceApprovalSiteApproval,
            status: siteStatus,
          ),
        ),
        const Gap(Spacing.small),
        Expanded(
          child: _ApprovalStatusTile(
            label: l10n.attendanceApprovalCompanyApproval,
            status: companyStatus,
          ),
        ),
      ],
    );
  }
}

class _ApprovalStatusTile extends StatelessWidget {
  const _ApprovalStatusTile({
    required this.label,
    required this.status,
  });

  final String label;
  final int? status;

  @override
  Widget build(BuildContext context) {
    final textTheme = context.textTheme;
    final colorScheme = context.colorScheme;
    final mutedColor = colorScheme.onSurface.applyOpacity(0.45);

    return Container(
      padding: const EdgeInsets.symmetric(
        horizontal: Spacing.small + 2,
        vertical: Spacing.small,
      ),
      decoration: BoxDecoration(
        color: colorScheme.onSurface.applyOpacity(0.04),
        borderRadius: ShapeBorderRadius.medium,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: textTheme.labelSmall?.copyWith(
              color: mutedColor,
              fontWeight: FontWeight.w600,
              fontSize: 10,
              letterSpacing: 0.5,
            ),
          ),
          const Gap(3),
          _ApprovalStatusPill(status: status),
        ],
      ),
    );
  }
}

class _ApprovalStatusPill extends StatelessWidget {
  const _ApprovalStatusPill({required this.status});

  final int? status;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final statusLabel = AttendanceApprovalStatusHelper.label(status);
    final statusColor = AttendanceApprovalStatusHelper.color(status, context);

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.small, vertical: 3),
      decoration: BoxDecoration(
        color: colorScheme.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: statusColor),
      ),
      child: Text(
        statusLabel,
        style: context.textTheme.labelSmall?.copyWith(
          color: statusColor,
          fontWeight: FontWeight.w600,
        ),
      ),
    );
  }
}

class _EntryFlagBadge extends StatelessWidget {
  const _EntryFlagBadge({required this.type});

  final AttendanceEntryBadgeType type;

  static const _repeatColor = Color(0xFFF5AF19);

  @override
  Widget build(BuildContext context) {
    final textTheme = context.textTheme;
    final colorScheme = context.colorScheme;
    final isManual = type == AttendanceEntryBadgeType.manual;

    final backgroundColor = colorScheme.surface;
    final borderColor = colorScheme.outline.applyOpacity(0.35);
    final textColor = isManual ? colorScheme.onSurface.applyOpacity(0.7) : _repeatColor;

    return Container(
      decoration: BoxDecoration(
        borderRadius: ShapeBorderRadius.medium,
        color: backgroundColor,
        border: Border.all(color: borderColor),
      ),
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(
            AttendanceEntryBadgeHelper.icon(type),
            size: 12,
            color: textColor,
          ),
          const Gap(4),
          Text(
            AttendanceEntryBadgeHelper.label(type),
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: textTheme.labelSmall?.copyWith(
              color: textColor,
              fontWeight: FontWeight.w600,
              fontSize: 11,
            ),
          ),
        ],
      ),
    );
  }
}

class _ScheduledActualDivider extends StatelessWidget {
  const _ScheduledActualDivider();

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final dividerColor = colorScheme.outline.applyOpacity(0.45);

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.xSmall),
      child: VerticalDivider(
        width: 1,
        thickness: 1,
        color: dividerColor,
      ),
    );
  }
}

class _TimeBlock extends StatelessWidget {
  const _TimeBlock({
    required this.label,
    required this.value,
    required this.labelStyle,
    required this.valueStyle,
    required this.crossAxisAlignment,
    this.date,
    this.dateStyle,
  });

  final String label;
  final String? date;
  final String value;
  final TextStyle? labelStyle;
  final TextStyle? dateStyle;
  final TextStyle? valueStyle;
  final CrossAxisAlignment crossAxisAlignment;

  @override
  Widget build(BuildContext context) {
    final textAlign = switch (crossAxisAlignment) {
      CrossAxisAlignment.end => TextAlign.end,
      CrossAxisAlignment.center => TextAlign.center,
      _ => TextAlign.start,
    };

    return Column(
      crossAxisAlignment: crossAxisAlignment,
      mainAxisAlignment: date != null ? MainAxisAlignment.spaceBetween : MainAxisAlignment.center,
      mainAxisSize: MainAxisSize.max,
      children: [
        Text(
          label,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          textAlign: textAlign,
          style: labelStyle,
        ),
        if (date != null)
          Text(
            date!,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            textAlign: textAlign,
            style: dateStyle,
          ),
        Text(
          value,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          textAlign: textAlign,
          style: valueStyle,
        ),
      ],
    );
  }
}

class _InlineActionsFooter extends StatelessWidget {
  const _InlineActionsFooter({
    this.onApprove,
    this.onReject,
  });

  final VoidCallback? onApprove;
  final VoidCallback? onReject;

  @override
  Widget build(BuildContext context) {
    return ClipRRect(
      borderRadius: const BorderRadius.only(
        bottomLeft: RadiusValues.medium,
        bottomRight: RadiusValues.medium,
      ),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(
          Spacing.normal,
          Spacing.none,
          Spacing.normal,
          Spacing.normal,
        ),
        child: AttendanceApprovalInlineActionButtons(
          onReject: onReject,
          onApprove: onApprove,
        ),
      ),
    );
  }
}

class _FinalStatusSection extends StatelessWidget {
  const _FinalStatusSection({required this.item});

  final AttendanceApprovalModel item;

  String _formatPenaltyAmount(num amount) {
    return amount % 1 == 0 ? amount.toInt().toString() : amount.toString();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final textTheme = context.textTheme;
    final colorScheme = context.colorScheme;
    final mutedColor = colorScheme.onSurface.applyOpacity(0.55);
    final status = AttendanceApprovalFinalStatusHelper.resolveStatus(item);
    // final statusLabel = AttendanceApprovalStatusHelper.label(status);
    final statusColor = AttendanceApprovalStatusHelper.color(status, context);
    final isRejected = status == 3;
    final actionType = AttendanceRejectionActionType.fromValue(item.rejectionActionType);
    final actionBadgeLabel = actionType?.displayBadgeLabel();
    final isNeutralAction = actionType == AttendanceRejectionActionType.fullDayAbsent ||
        actionType == AttendanceRejectionActionType.halfDayLeave;
    final reason = item.rejectionReason?.trim();
    final hasReason = reason != null && reason.isNotEmpty;
    final showPenaltyAmount = isRejected &&
        item.rejectionActionType == AttendanceRejectionActionType.penalty.value &&
        item.penaltyAmount != null;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          width: double.infinity,
          padding: const EdgeInsets.symmetric(
            horizontal: Spacing.medium,
            vertical: Spacing.small + 2,
          ),
          decoration: BoxDecoration(
            color: colorScheme.onSurface.applyOpacity(0.04),
            borderRadius: ShapeBorderRadius.medium,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Text(
                    l10n.attendanceApprovalRejectionAction,
                    style: textTheme.bodySmall?.copyWith(
                      color: mutedColor,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  const Spacer(),
                  Wrap(
                    spacing: Spacing.xSmall,
                    runSpacing: Spacing.xSmall,
                    children: [
                      if (actionBadgeLabel != null)
                        _FinalStatusChip(
                          label: actionBadgeLabel,
                          color: statusColor,
                          neutral: isNeutralAction,
                        ),
                    ],
                  ),
                ],
              ),
              if (showPenaltyAmount) ...[
                Padding(
                  padding: const EdgeInsets.only(top: Spacing.small),
                  child: Divider(
                    height: 1,
                    color: colorScheme.outline.applyOpacity(0.25),
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.only(top: Spacing.small),
                  child: Row(
                    children: [
                      Text(
                        l10n.attendanceApprovalPenaltyAmountLabel,
                        style: textTheme.bodySmall?.copyWith(color: mutedColor),
                      ),
                      const Spacer(),
                      Text(
                        _formatPenaltyAmount(item.penaltyAmount!),
                        style: textTheme.titleSmall?.copyWith(
                          color: statusColor,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
              if (hasReason) ...[
                Padding(
                  padding: const EdgeInsets.only(top: Spacing.small),
                  child: Divider(
                    height: 1,
                    color: colorScheme.outline.applyOpacity(0.25),
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.only(top: Spacing.small),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        l10n.attendanceApprovalReasonPrefix.trim(),
                        style: textTheme.bodySmall?.copyWith(color: mutedColor),
                      ),
                      const Gap(Spacing.small),
                      Expanded(
                        child: Text(
                          reason,
                          textAlign: TextAlign.end,
                          style: textTheme.bodySmall?.copyWith(
                            color: colorScheme.onSurface.applyOpacity(0.7),
                            fontStyle: FontStyle.italic,
                          ),
                          maxLines: 3,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ],
          ),
        ),
      ],
    );
  }
}

class _FinalStatusChip extends StatelessWidget {
  const _FinalStatusChip({
    required this.label,
    required this.color,
    this.neutral = false,
  });

  final String label;
  final Color color;
  final bool neutral;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textColor = neutral ? colorScheme.onSurface.applyOpacity(0.7) : color;
    final borderColor = neutral ? colorScheme.outline.applyOpacity(0.35) : color.applyOpacity(0.45);

    return Container(
      decoration: BoxDecoration(
        borderRadius: ShapeBorderRadius.medium,
        color: colorScheme.surface,
        border: Border.all(color: borderColor),
      ),
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
      child: Text(
        label,
        style: context.textTheme.labelSmall?.copyWith(
          color: textColor,
          fontWeight: FontWeight.w600,
          fontSize: 11,
        ),
      ),
    );
  }
}

class AttendanceApprovalListItemShimmer extends StatelessWidget {
  const AttendanceApprovalListItemShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: const CommonCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Padding(
                padding: AttendanceApprovalListItem._headerPadding,
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    IconShimmer(),
                    Gap(Spacing.normal),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          TextShimmer(width: 140),
                          Gap(Spacing.xSmall),
                          TextShimmer(width: 180),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              CommonDivider(paddingSize: Spacing.none),
              Padding(
                padding: AttendanceApprovalListItem._sectionPadding,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      children: [
                        Expanded(child: BoxShimmer(width: double.infinity, height: 56)),
                        Gap(Spacing.small),
                        Expanded(child: BoxShimmer(width: double.infinity, height: 56)),
                      ],
                    ),
                    Gap(Spacing.small),
                    BoxShimmer(width: double.infinity, height: 48),
                  ],
                ),
              ),
              CommonDivider(paddingSize: Spacing.none),
              Padding(
                padding: AttendanceApprovalListItem._footerPadding,
                child: Row(
                  children: [
                    Expanded(child: BoxShimmer(width: double.infinity, height: 48)),
                    Gap(Spacing.small),
                    Expanded(child: BoxShimmer(width: double.infinity, height: 48)),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
