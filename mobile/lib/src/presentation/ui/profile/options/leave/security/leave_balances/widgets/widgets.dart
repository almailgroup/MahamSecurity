import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/leave_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/widgets/leave_approval_action_helper.dart';
import 'package:security_saas/src/utils/enum.dart';

class LeaveBalanceItemView extends StatelessWidget {
  const LeaveBalanceItemView({
    super.key,
    required this.data,
    required this.onTapCancelLeave,
    required this.onTapViewInfo,
  });

  final LeaveResponseData data;
  final VoidCallback onTapCancelLeave;
  final VoidCallback onTapViewInfo;

  String getLeaveTypeName(int? type, BuildContext context) {
    return LeaveRequestType.values
        .firstWhere((e) => e.value == type, orElse: () => LeaveRequestType.unpaid)
        .getLocalizedValue();
  }

  @override
  Widget build(BuildContext context) {
    final ThemeData(:colorScheme, :textTheme) = context.theme;
    final dateFormat = DateFormat('MMMM d, yyyy');
    final commonRepository = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepository.getCompanyTimeZone();
    final startDate = (DateTime.tryParse(data.leaveDate?[0].date ?? '') ?? DateTime.now()).toCompanyTimeZone(timezone);
    final lastIndex = data.leaveDate?.length ?? 0;
    final endDate = lastIndex > 0
        ? (DateTime.tryParse(data.leaveDate![lastIndex - 1].date ?? '') ?? DateTime.now()).toCompanyTimeZone(timezone)
        : startDate;
    final isSameDate = startDate.isAtSameMomentAs(endDate);
    final dateRange = isSameDate
        ? dateFormat.format(startDate)
        : '${dateFormat.format(startDate)} - ${dateFormat.format(endDate)}';

    final leaveTypeName = data.leaveName?.trim();
    final leaveType = (leaveTypeName != null && leaveTypeName.isNotEmpty)
        ? leaveTypeName
        : getLeaveTypeName(data.leaveType?.value, context);
    final siteName = data.siteName?.trim() ?? '';
    final leaveCode = data.leaveCode?.trim();
    final rawTotalDays = data.totalDays?.toDouble() ?? 0;
    final totalDays = rawTotalDays % 1 == 0 ? rawTotalDays.toInt() : rawTotalDays;
    final localizations = context.localizations;
    final appliedReason = data.reason?.trim() ?? '';
    final rejectionText = (data.companyRejectionReason ?? data.rejectionReason ?? '').trim();
    final actionByName = data.companyActionBy?.name ?? data.approvedBy?.name;
    final attachmentCount = (data.documents ?? data.document)?.length ?? 0;

    final showCancelButton = LeaveApprovalActionHelper.canEmployeeCancel(data, timezone);

    // Determine status-specific icons and color accents
    final statusTheme = context.theme.extension<StatusColor>();
    Color statusColor;
    IconData statusIcon;
    switch (data.status ?? LeaveRequestStatus.pending) {
      case LeaveRequestStatus.approved:
        statusColor = statusTheme?.success ?? const Color(0xFF00AA73);
        statusIcon = Icons.check_circle_rounded;
        break;
      case LeaveRequestStatus.rejected:
        statusColor = colorScheme.error;
        statusIcon = Icons.cancel_rounded;
        break;
      case LeaveRequestStatus.cancelled:
        statusColor = statusTheme?.inProgress ?? const Color(0xFFFF6B00);
        statusIcon = Icons.remove_circle_rounded;
        break;
      case LeaveRequestStatus.pending:
      case LeaveRequestStatus.all:
        statusColor = statusTheme?.pending ?? colorScheme.primary;
        statusIcon = Icons.access_time_filled_rounded;
    }

    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: Container(
          margin: const EdgeInsets.symmetric(vertical: 4),
          decoration: BoxDecoration(
            color: colorScheme.surfaceContainer,
            borderRadius: ShapeBorderRadius.medium,
            border: Border.all(color: colorScheme.onPrimaryContainer.withValues(alpha: 0.5)),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: 0.03),
                offset: const Offset(0, 4),
                blurRadius: 12,
              ),
            ],
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Padding(
                padding: const EdgeInsets.all(Spacing.normal),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Container(
                      padding: const EdgeInsets.all(Spacing.small),
                      decoration: BoxDecoration(
                        color: statusColor.withValues(alpha: 0.1),
                        shape: BoxShape.circle,
                      ),
                      child: Icon(statusIcon, color: statusColor, size: 22),
                    ),
                    const Gap(Spacing.normal),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Expanded(
                                child: Wrap(
                                  spacing: Spacing.xSmall,
                                  runSpacing: Spacing.xSmall,
                                  crossAxisAlignment: WrapCrossAlignment.center,
                                  children: [
                                    Text(
                                      leaveType,
                                      style: textTheme.titleMedium?.copyWith(
                                        fontWeight: FontWeight.w700,
                                      ),
                                    ),
                                    if (leaveCode != null && leaveCode.isNotEmpty)
                                      Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                        decoration: BoxDecoration(
                                          color: colorScheme.onPrimaryContainer,
                                          borderRadius: ShapeBorderRadius.small,
                                          border: Border.all(color: colorScheme.onPrimaryContainer.applyOpacity(0.5)),
                                        ),
                                        child: Text(
                                          leaveCode,
                                          style: textTheme.labelSmall?.copyWith(
                                            fontWeight: FontWeight.w700,
                                            color: colorScheme.surface,
                                          ),
                                        ),
                                      ),
                                  ],
                                ),
                              ),
                              const Gap(Spacing.small),
                              StatusContainer(status: data.status ?? LeaveRequestStatus.pending),
                            ],
                          ),
                          const Gap(Spacing.xSmall),
                          Text(
                            dateRange,
                            style: textTheme.bodyMedium?.copyWith(
                              fontWeight: FontWeight.w500,
                              color: colorScheme.onSurfaceVariant,
                            ),
                          ),
                          const Gap(Spacing.xSmall),
                          if (siteName.isNotEmpty) ...[
                            const Gap(Spacing.xSmall),
                            Text(
                              '${localizations.siteName}: $siteName',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: textTheme.bodySmall?.copyWith(
                                fontWeight: FontWeight.w600,
                                color: colorScheme.onSurface,
                              ),
                            ),
                          ],
                          const Gap(Spacing.small),
                          Wrap(
                            spacing: Spacing.xSmall,
                            runSpacing: Spacing.xSmall,
                            children: [
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                                decoration: BoxDecoration(
                                  border: Border.all(color: colorScheme.onPrimaryContainer),
                                  borderRadius: ShapeBorderRadius.large,
                                ),
                                child: Text(
                                  '$totalDays ${totalDays == 1 ? localizations.day : localizations.days}',
                                  style: textTheme.labelMedium?.copyWith(
                                    color: colorScheme.onPrimaryContainer,
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                              ),
                              if (attachmentCount > 0)
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                                  decoration: BoxDecoration(
                                    color: colorScheme.surfaceContainerHighest,
                                    borderRadius: ShapeBorderRadius.large,
                                  ),
                                  child: Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      Icon(Icons.attach_file_rounded, size: 14, color: colorScheme.onSurfaceVariant),
                                      const Gap(4),
                                      Text(
                                        localizations.attachmentCount(attachmentCount),
                                        style: textTheme.labelSmall?.copyWith(
                                          color: colorScheme.onSurfaceVariant,
                                          fontWeight: FontWeight.w600,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                            ],
                          ),
                          if (appliedReason.isNotEmpty) ...[
                            const Gap(Spacing.small),
                            Text(
                              '${localizations.reason}: $appliedReason',
                              style: textTheme.bodySmall?.copyWith(
                                color: colorScheme.onPrimaryContainer,
                                fontWeight: FontWeight.w500,
                              ),
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                            ),
                          ],
                          if (data.status == LeaveRequestStatus.rejected && rejectionText.isNotEmpty) ...[
                            const Gap(Spacing.small),
                            Container(
                              width: double.infinity,
                              padding: const EdgeInsets.all(Spacing.small),
                              decoration: BoxDecoration(
                                color: colorScheme.error.withValues(alpha: 0.05),
                                borderRadius: ShapeBorderRadius.small,
                                border: Border.all(color: colorScheme.error.withValues(alpha: 0.12)),
                              ),
                              child: Text(
                                localizations.reasonRejection(rejectionText),
                                style: textTheme.bodySmall?.copyWith(color: colorScheme.error, fontWeight: FontWeight.w500),
                              ),
                            ),
                          ],
                          if (actionByName != null &&
                              actionByName.isNotEmpty &&
                              (data.status == LeaveRequestStatus.rejected ||
                                  data.status == LeaveRequestStatus.approved)) ...[
                            const Gap(Spacing.xSmall),
                            Text(
                              data.status == LeaveRequestStatus.rejected
                                  ? localizations.rejectedBy(actionByName)
                                  : localizations.approvedBy(actionByName),
                              style: textTheme.bodySmall?.copyWith(
                                color: colorScheme.onPrimaryContainer,
                                fontWeight: FontWeight.w500,
                              ),
                            ),
                          ],
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.small),
                child: Row(
                  spacing: Spacing.normal,
                  children: [
                    if (showCancelButton)
                      Expanded(
                        child: OutlinedButton.icon(
                          onPressed: onTapCancelLeave,
                          icon: Icon(Icons.close_rounded, size: 16, color: colorScheme.error),
                          label: Text(
                            context.localizations.cancelLeave,
                            style: TextStyle(color: colorScheme.error, fontWeight: FontWeight.w700),
                          ),
                          style: OutlinedButton.styleFrom(
                            side: BorderSide(color: colorScheme.error.withValues(alpha: 0.3)),
                            shape: const RoundedRectangleBorder(borderRadius: ShapeBorderRadius.medium),
                            padding: const EdgeInsets.symmetric(vertical: 12),
                          ),
                        ),
                      ),
                    Expanded(
                      child: Builder(
                        builder: (context) {
                          final viewInfoColor = showCancelButton ? colorScheme.onSurface : colorScheme.onPrimary;
                          return ElevatedButton.icon(
                            onPressed: onTapViewInfo,
                            icon: Icon(Icons.info_outline_rounded, size: 16, color: viewInfoColor),
                            label: Text(
                              context.localizations.viewInfo,
                              style: TextStyle(color: viewInfoColor, fontWeight: FontWeight.w700),
                            ),
                            style: ElevatedButton.styleFrom(
                              backgroundColor: showCancelButton ? colorScheme.surfaceContainerHighest : colorScheme.primary,
                              foregroundColor: viewInfoColor,
                              iconColor: viewInfoColor,
                              elevation: 0,
                              shape: const RoundedRectangleBorder(borderRadius: ShapeBorderRadius.medium),
                              padding: const EdgeInsets.symmetric(vertical: 12),
                            ),
                          );
                        },
                      ),
                    ),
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

class LeaveBalanceItemShimmer extends StatelessWidget {
  const LeaveBalanceItemShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: const CommonCard(
          padding: EdgeInsets.only(left: Spacing.small, right: Spacing.small, top: Spacing.normal),
          child: Column(
            children: [
              // Top row with icon, details and status
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  IconShimmer(size: 50),
                  Gap(Spacing.normal),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        TextShimmer(width: 100), // Leave type
                        Gap(Spacing.xSmall),
                        TextShimmer(width: 180), // Date range
                        Gap(Spacing.xSmall),
                        TextShimmer(width: 120), // Total days
                      ],
                    ),
                  ),
                  TextShimmer(width: 60), // Status badge
                ],
              ),
              Gap(Spacing.normal),
              CommonDivider(paddingSize: Spacing.none),

              // Simulate conditional buttons (cancel + view)
              Row(
                children: [
                  Expanded(child: Center(child: TextShimmer(width: 100))),
                  CommonVerticalDivider(),
                  Expanded(child: Center(child: TextShimmer(width: 100))),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class StatusContainer extends StatelessWidget {
  final LeaveRequestStatus status;

  const StatusContainer({required this.status, super.key});

  @override
  Widget build(BuildContext context) {
    final statusTheme = context.theme.extension<StatusColor>();
    final Color statusColor = switch (status) {
      LeaveRequestStatus.pending => statusTheme?.pending ?? const Color(0xFFF5AF19),
      LeaveRequestStatus.approved => statusTheme?.success ?? const Color(0xFF00AA73),
      LeaveRequestStatus.rejected => context.colorScheme.error,
      LeaveRequestStatus.cancelled || LeaveRequestStatus.all => statusTheme?.inProgress ?? const Color(0xFFFF6B00),
    };

    return Container(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(6),
        color: statusColor.applyOpacity(0.08),
        border: Border.all(color: statusColor.applyOpacity(0.2), width: 1),
      ),
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      child: Text(
        status.getLocalizedValue().capitalize,
        style: context.textTheme.labelSmall?.copyWith(
          color: statusColor,
          fontWeight: FontWeight.w700,
          letterSpacing: 0.2,
        ),
      ),
    );
  }
}

class LeaveBalanceTile extends StatelessWidget {
  final String title;
  final String consumed;
  final String available;
  final String annualQuota;
  final VoidCallback onTap;

  const LeaveBalanceTile({
    super.key,
    required this.title,
    required this.consumed,
    required this.available,
    required this.annualQuota,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final textTheme = context.textTheme;
    final colorScheme = context.colorScheme;
    final localizations = context.localizations;

    final isUnlimited = annualQuota == '∞';
    double progress = 0.0;
    if (!isUnlimited) {
      final consumedValue = double.tryParse(consumed) ?? 0.0;
      final quotaValue = double.tryParse(annualQuota) ?? 0.0;
      progress = quotaValue > 0 ? (consumedValue / quotaValue).clamp(0.0, 1.0) : 0.0;
    }

    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: Container(
          margin: const EdgeInsets.symmetric(vertical: 6),
          decoration: BoxDecoration(
            color: colorScheme.surfaceContainer,
            borderRadius: ShapeBorderRadius.medium,
            border: Border.all(color: colorScheme.onPrimaryContainer.applyOpacity(0.5)),
            boxShadow: [
              BoxShadow(
                color: Colors.black.applyOpacity(0.02),
                offset: const Offset(0, 4),
                blurRadius: 10,
              ),
            ],
          ),
          child: InkWell(
            onTap: onTap,
            borderRadius: ShapeBorderRadius.medium,
            child: Padding(
              padding: const EdgeInsets.all(Spacing.normal),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          title,
                          style: textTheme.titleMedium?.copyWith(
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                      ),
                      Icon(Icons.chevron_right, color: colorScheme.onSurfaceVariant.applyOpacity(0.5)),
                    ],
                  ),
                  const Gap(Spacing.medium),
                  Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              localizations.available,
                              style: textTheme.bodySmall?.copyWith(
                                color: colorScheme.onSurfaceVariant,
                                fontWeight: FontWeight.w500,
                              ),
                            ),
                            const Gap(4),
                            Text(
                              isUnlimited ? '∞' : available,
                              style: textTheme.titleLarge?.copyWith(
                                fontWeight: FontWeight.w800,
                                color: colorScheme.onPrimaryContainer,
                              ),
                            ),
                          ],
                        ),
                      ),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              localizations.consumedTitle,
                              style: textTheme.bodySmall?.copyWith(
                                color: colorScheme.onSurfaceVariant,
                                fontWeight: FontWeight.w500,
                              ),
                            ),
                            const Gap(4),
                            Text(
                              consumed,
                              style: textTheme.titleLarge?.copyWith(
                                fontWeight: FontWeight.w800,
                                color: colorScheme.onSurface,
                              ),
                            ),
                          ],
                        ),
                      ),
                      if (!isUnlimited)
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                localizations.annualQuota,
                                style: textTheme.bodySmall?.copyWith(
                                  color: colorScheme.onSurfaceVariant,
                                  fontWeight: FontWeight.w500,
                                ),
                              ),
                              const Gap(4),
                              Text(
                                annualQuota,
                                style: textTheme.titleLarge?.copyWith(
                                  fontWeight: FontWeight.w800,
                                  color: colorScheme.onPrimaryContainer,
                                ),
                              ),
                            ],
                          ),
                        ),
                    ],
                  ),
                  if (!isUnlimited) ...[
                    const Gap(Spacing.medium),
                    ClipRRect(
                      borderRadius: BorderRadius.circular(4),
                      child: LinearProgressIndicator(
                        value: progress,
                        minHeight: 6,
                        backgroundColor: colorScheme.onPrimaryContainer.applyOpacity(0.1),
                        valueColor: AlwaysStoppedAnimation<Color>(colorScheme.onPrimaryContainer),
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class LeaveBalanceDetailBottomSheet extends StatelessWidget {
  final String leaveType;
  final String available;
  final String consumed;
  final String annualQuota;
  final BuildContext ctx;

  const LeaveBalanceDetailBottomSheet({
    super.key,
    required this.leaveType,
    required this.available,
    required this.consumed,
    required this.annualQuota,
    required this.ctx,
  });

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;
    final localizations = context.localizations;

    return Container(
      decoration: BoxDecoration(
        color: colorScheme.surface,
        borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
      ),
      padding: EdgeInsets.only(
        left: Spacing.large,
        right: Spacing.large,
        bottom: Spacing.large + context.bottomPadding,
        top: Spacing.normal,
      ),
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Center(
              child: Container(
                width: 38,
                height: 4,
                decoration: BoxDecoration(
                  color: colorScheme.onPrimaryContainer.applyOpacity(0.3),
                  borderRadius: BorderRadius.circular(2),
                ),
              ),
            ),
            const Gap(Spacing.large),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Expanded(
                  child: Text(
                    localizations.leaveTypeBalance(leaveType),
                    style: textTheme.titleLarge?.copyWith(
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                ),
                IconButton.filledTonal(
                  onPressed: () => context.pop(),
                  icon:  Icon(Icons.close_rounded, size: 20,color: colorScheme.primary),
                  style: IconButton.styleFrom(
                    tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                  ),
                ),
              ],
            ),
            const Gap(Spacing.large),
            CircularLeaveStatus(
              available: available,
              consumed: consumed,
              annualQuota: annualQuota,
            ),
            const Gap(Spacing.large),
            Row(
              children: [
                Expanded(
                  child: Container(
                    padding: const EdgeInsets.symmetric(vertical: 16, horizontal: 12),
                    decoration: BoxDecoration(
                      color: colorScheme.surfaceContainerHighest.applyOpacity(0.4),
                      borderRadius: ShapeBorderRadius.medium,
                      border: Border.all(color: colorScheme.onPrimaryContainer.applyOpacity(0.5)),
                    ),
                    child: Column(
                      children: [
                        Text(
                          consumed,
                          style: textTheme.titleLarge?.copyWith(
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                        const Gap(4),
                        Text(
                          localizations.consumedTitle,
                          style: textTheme.bodySmall?.copyWith(
                            color: colorScheme.onSurfaceVariant,
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                const Gap(Spacing.normal),
                Expanded(
                  child: Container(
                    padding: const EdgeInsets.symmetric(vertical: 16, horizontal: 12),
                    decoration: BoxDecoration(
                      color: colorScheme.surfaceContainerHighest.applyOpacity(0.4),
                      borderRadius: ShapeBorderRadius.medium,
                      border: Border.all(color: colorScheme.onPrimaryContainer.applyOpacity(0.5)),
                    ),
                    child: Column(
                      children: [
                        Text(
                          annualQuota,
                          style: textTheme.titleLarge?.copyWith(
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                        const Gap(4),
                        Text(
                          localizations.annualQuota,
                          style: textTheme.bodySmall?.copyWith(
                            color: colorScheme.onSurfaceVariant,
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
            const Gap(Spacing.large),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                style: ElevatedButton.styleFrom(
                  backgroundColor: colorScheme.primary,
                  foregroundColor: colorScheme.onPrimary,
                  elevation: 0,
                  minimumSize: const Size(0, 48),
                  maximumSize: Size.infinite,
                  shape: const RoundedRectangleBorder(borderRadius: ShapeBorderRadius.medium),
                ),
                onPressed: () {
                  context.pop();
                  WidgetsBinding.instance.addPostFrameCallback((_) {
                    final userType = DependencyHelper.instance<LocalStorageService>().userData?.userType;
                    ctx.push(
                      '${ctx.currentPath}/apply-leave',
                      extra: LeaveResponseData(
                        moduleType: FormActionType.add.value,
                        personalLeave: userType == UserType.siteSupervisor.value,
                      ),
                    );
                  });
                },
                child: Text(
                  localizations.applyLeave,
                  style: const TextStyle(fontWeight: FontWeight.w700),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class CircularLeaveStatus extends StatelessWidget {
  final String available;
  final String consumed;
  final String annualQuota;

  const CircularLeaveStatus({
    super.key,
    required this.available,
    required this.consumed,
    required this.annualQuota,
  });

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;

    final isUnlimited = annualQuota == '∞';
    double progress = 1.0;
    if (!isUnlimited) {
      final consumedVal = double.tryParse(consumed) ?? 0.0;
      final quotaVal = double.tryParse(annualQuota) ?? 0.0;
      progress = quotaVal > 0 ? ((quotaVal - consumedVal) / quotaVal).clamp(0.0, 1.0) : 1.0;
    }

    return Center(
      child: Stack(
        alignment: Alignment.center,
        children: [
          SizedBox(
            width: 150,
            height: 150,
            child: CircularProgressIndicator(
              value: progress,
              strokeWidth: 10,
              backgroundColor: colorScheme.onPrimaryContainer.applyOpacity(0.5),
              valueColor: AlwaysStoppedAnimation<Color>(colorScheme.onPrimaryContainer),
              strokeCap: StrokeCap.round,
            ),
          ),
          Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                available,
                style: textTheme.headlineLarge?.copyWith(
                  fontWeight: FontWeight.w800,
                  color: colorScheme.onPrimaryContainer,
                ),
              ),
              const Gap(2),
              Text(
                AppLocalizations.of(context).daynavailable.replaceAll('\n', ' '),
                textAlign: TextAlign.center,
                style: textTheme.labelSmall?.copyWith(
                  color: colorScheme.onPrimaryContainer,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class SliverLeaveBalance extends StatelessWidget {
  const SliverLeaveBalance({super.key, required this.itemCount, required this.itemBuilder});

  final int itemCount;
  final NullableIndexedWidgetBuilder itemBuilder;

  @override
  Widget build(BuildContext context) {
    return SliverSafeArea(
      top: false,
      bottom: false,
      minimum: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.large),
      sliver: SliverList.separated(
        itemCount: itemCount,
        itemBuilder: itemBuilder,
        separatorBuilder: (context, index) => const Gap(Spacing.normal),
      ),
    );
  }
}

class SliverLeaveList extends StatelessWidget {
  const SliverLeaveList({super.key, required this.itemCount, required this.itemBuilder});

  final int itemCount;
  final NullableIndexedWidgetBuilder itemBuilder;

  @override
  Widget build(BuildContext context) {
    return SliverSafeArea(
      top: false,
      bottom: false,
      minimum: const EdgeInsets.symmetric(horizontal: Spacing.large),
      sliver: SliverList.separated(
        itemCount: itemCount,
        itemBuilder: itemBuilder,
        separatorBuilder: (context, index) => const Gap(Spacing.normal),
      ),
    );
  }
}

Future<void> onCancelLeave(BuildContext context, {required VoidCallback onTap}) async {
  final localizations = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        title: localizations.cancel,
        description: localizations.areYouSureYouWantToCancelThisLeave,
        action: Row(
          spacing: Spacing.small,
          children: [
            Flexible(
              child: ElevatedButton(
                onPressed: () {
                  context.pop();
                },
                style: ElevatedButtonSecondaryStyle(context),
                child: Text(localizations.goBack),
              ),
            ),
            Flexible(
              child: ElevatedButton(
                onPressed: onTap,
                style: ElevatedButtonPrimaryStyle(context),
                child: Text(localizations.cancel),
              ),
            ),
          ],
        ),
      );
    },
  );
}
