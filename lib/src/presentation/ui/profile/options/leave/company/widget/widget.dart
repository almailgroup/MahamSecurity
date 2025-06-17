import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:readmore/readmore.dart';
import 'package:security_saas/src/data/services/network/response/leave_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';

class CompanyLeaveItemView extends StatelessWidget {
  const CompanyLeaveItemView({
    super.key,
    required this.data,
    required this.onTapReject,
    required this.onTapApprove,
    required this.onLeaveTap,
  });

  final LeaveResponseData data;
  final VoidCallback onTapReject;
  final VoidCallback onTapApprove;
  final VoidCallback onLeaveTap;

  String getLeaveTypeName(int? type) {
    return LeaveRequestType.values.firstWhere((e) => e.value == type, orElse: () => LeaveRequestType.unpaid).name;
  }

  @override
  Widget build(BuildContext context) {
    final ThemeData(:colorScheme, :textTheme) = context.theme;
    final dateFormat = DateFormat('MMMM d, yyyy');
    final localizations = context.localizations;

    final startDate = DateTime.parse(data.leaveDate?[0].date ?? '').toLocal();
    final lastIndex = data.leaveDate?.length ?? 0;
    final endDate = DateTime.parse(data.leaveDate?[lastIndex - 1].date ?? '').toLocal();
    final isSameDate = startDate.isAtSameMomentAs(endDate);
    final dateRange =
        isSameDate ? dateFormat.format(startDate) : '${dateFormat.format(startDate)} - ${dateFormat.format(endDate)}';
    final guardName = data.userId?.name ?? 'Invalid name';
    final leaveType = getLeaveTypeName(data.leaveType?.value);
    final rawTotalDays = data.totalDays?.toDouble() ?? 0;
    final totalDays = rawTotalDays % 1 == 0 ? rawTotalDays.toInt() : rawTotalDays;
    final status = LeaveRequestStatus.values.firstWhereOrNull((element) => element == data.status);
    return GestureDetector(
      onTap: onLeaveTap,
      child: Center(
        child: ConstrainedBox(
          constraints: LayoutConstraints.medium,
          child: CommonCard(
            child: Column(
              children: [
                Padding(
                  padding: const EdgeInsets.only(
                    top: Spacing.normal,
                    left: Spacing.normal,
                    right: Spacing.normal,
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          CircleAvatar(
                            backgroundColor: status?.color.applyOpacity(0.2),
                            radius: 24,
                            child: Icon(Icons.flight_takeoff, size: 24, color: status?.color),
                          ),
                          const Gap(Spacing.normal),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(guardName, style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold)),
                                const Gap(Spacing.xSmall),
                                Row(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Expanded(
                                      flex: 2,
                                      child: Text(
                                        localizations.leaveType,
                                        style: textTheme.bodyMedium?.copyWith(
                                          fontWeight: FontWeight.bold,
                                          fontSize: 13,
                                          color: colorScheme.onSurfaceVariant,
                                        ),
                                      ),
                                    ),
                                    Expanded(
                                      flex: 3,
                                      child: Text(
                                        leaveType,
                                        style: textTheme.bodyMedium?.copyWith(color: colorScheme.onSurfaceVariant),
                                      ),
                                    ),
                                  ],
                                ),
                                Row(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Expanded(
                                      flex: 2,
                                      child: Text(
                                        localizations.dateRange,
                                        style: textTheme.bodyMedium?.copyWith(
                                          fontWeight: FontWeight.bold,
                                          fontSize: 13,
                                          color: colorScheme.onSurfaceVariant,
                                        ),
                                      ),
                                    ),
                                    Expanded(
                                      flex: 3,
                                      child: Text(
                                        dateRange,
                                        style: textTheme.bodyMedium?.copyWith(color: colorScheme.onSurfaceVariant),
                                      ),
                                    ),
                                  ],
                                ),
                                Row(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Expanded(
                                      flex: 2,
                                      child: Text(
                                        'Total Days',
                                        style: textTheme.bodyMedium?.copyWith(
                                          fontWeight: FontWeight.bold,
                                          fontSize: 13,
                                          color: colorScheme.onSurfaceVariant,
                                        ),
                                      ),
                                    ),
                                    Expanded(
                                      flex: 3,
                                      child: Text(
                                        totalDays.toString(),
                                        style: textTheme.bodyMedium?.copyWith(color: colorScheme.onSurfaceVariant),
                                      ),
                                    ),
                                  ],
                                ),
                                if ((data.reason ?? '').trim().isNotEmpty) ...[
                                  const Gap(Spacing.xSmall),
                                  Row(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Expanded(
                                        flex: 2,
                                        child: Text(
                                          localizations.reason,
                                          style: textTheme.bodyMedium?.copyWith(
                                            fontWeight: FontWeight.bold,
                                            fontSize: 13,
                                            color: colorScheme.onSurfaceVariant,
                                          ),
                                        ),
                                      ),
                                      Expanded(
                                        flex: 3,

                                        child: ReadMoreText(
                                          data.reason ?? '',
                                          trimMode: TrimMode.Line,
                                          trimLines: 2,
                                          trimCollapsedText: localizations.readMore,
                                          trimExpandedText: localizations.readLess,
                                          style: textTheme.bodyMedium?.copyWith(color: colorScheme.onSurfaceVariant),
                                          lessStyle: textTheme.bodyMedium?.copyWith(color: colorScheme.primary),
                                          moreStyle: textTheme.bodyMedium?.copyWith(color: colorScheme.primary),
                                        ),
                                      ),
                                    ],
                                  ),
                                ],
                              ],
                            ),
                          ),
                          StatusContainer(status: data.status ?? LeaveRequestStatus.pending),
                        ],
                      ),
                      const Gap(Spacing.medium),

                      /// Rejection Reason (only if rejected)
                      if (data.status == LeaveRequestStatus.rejected &&
                          (data.rejectionReason?.toString().trim().isNotEmpty ?? false)) ...[
                        ReadMoreText(
                          '${context.localizations.rejectionReason}: ${data.rejectionReason}',
                          trimMode: TrimMode.Line,
                          trimLines: 2,
                          trimCollapsedText: localizations.readMore,
                          trimExpandedText: localizations.readLess,
                          style: TextStyle(color: context.colorScheme.error),
                          lessStyle: context.textTheme.bodyMedium?.copyWith(color: context.colorScheme.primary),
                          moreStyle: context.textTheme.bodyMedium?.copyWith(color: context.colorScheme.primary),
                        ),
                        const Gap(Spacing.small),
                      ],
                    ],
                  ),
                ),

                if (data.status == LeaveRequestStatus.pending) ...[
                  const CommonDivider(paddingSize: Spacing.none),
                  Row(
                    children: [
                      Expanded(
                        child: CommonTileButton(
                          onTap: onTapReject,
                          text: context.localizations.reject,
                          color: colorScheme.error,
                        ),
                      ),
                      const SizedBox(height: 48, child: VerticalDivider(color: AppColors.dividerColor)),
                      Expanded(
                        child: CommonTileButton(
                          onTap: onTapApprove,
                          text: context.localizations.approve,
                          color: AppColors.green,
                        ),
                      ),
                    ],
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class CompanyLeaveItemShimmer extends StatelessWidget {
  const CompanyLeaveItemShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: const CommonCard(
          child: Padding(
            padding: EdgeInsets.only(top: Spacing.normal, left: Spacing.normal, right: Spacing.normal),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    IconShimmer(size: 48),
                    Gap(Spacing.normal),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          TextShimmer(width: 140), // Guard name
                          Gap(Spacing.xSmall),
                          TextShimmer(width: 100), // Leave type
                          TextShimmer(width: 180), // Date range
                          TextShimmer(width: 120), // Total days
                        ],
                      ),
                    ),
                  ],
                ),
                Gap(Spacing.medium),

                /// Reason section
                TextShimmer(width: double.infinity),
                Gap(Spacing.xSmall),
                TextShimmer(width: double.infinity),
                Gap(Spacing.medium),

                /// Action buttons
                CommonDivider(paddingSize: Spacing.none),
                Row(
                  children: [
                    Expanded(
                      child: Center(child: TextShimmer(width: 60)), // Reject
                    ),
                    SizedBox(height: 48, child: VerticalDivider(color: AppColors.dividerColor)),
                    Expanded(
                      child: Center(child: TextShimmer(width: 60)), // Approve
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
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
      minimum: const EdgeInsets.symmetric(horizontal: Spacing.normal),
      sliver: SliverList.separated(
        itemCount: itemCount,
        itemBuilder: itemBuilder,
        separatorBuilder: (context, index) => const Gap(Spacing.normal),
      ),
    );
  }
}

Future<void> onApproveLeave(BuildContext context, {required VoidCallback onTap}) async {
  final localizations = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        // icon: LottieBuilder.asset(LottieFiles., fit: BoxFit.cover),
        title: localizations.approve,
        description: localizations.approveDesc,
        action: Row(
          spacing: Spacing.small,
          children: [
            Flexible(
              child: ElevatedButton(
                onPressed: () {
                  context.pop();
                },
                style: ElevatedButtonSecondaryStyle(context),
                child: Text(localizations.cancel),
              ),
            ),
            Flexible(
              child: ElevatedButton(
                onPressed: onTap,
                style: ElevatedButtonPrimaryStyle(context),
                child: Text(context.localizations.approve),
              ),
            ),
          ],
        ),
      );
    },
  );
}

Future<void> onRejectLeave(BuildContext context, {VoidCallback? onTap, required Widget reasonTextField}) async {
  final localizations = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        // icon: LottieBuilder.asset(LottieFiles., fit: BoxFit.cover),
        title: context.localizations.reject,
        description: context.localizations.areYouSureYouWantToRejectTheLeaveIf,
        action: Column(
          children: [
            reasonTextField,
            const Gap(Spacing.xMedium),
            Row(
              spacing: Spacing.small,
              children: [
                Flexible(
                  child: ElevatedButton(
                    onPressed: () {
                      context.pop();
                    },
                    style: ElevatedButtonSecondaryStyle(context),
                    child: Text(localizations.cancel),
                  ),
                ),
                Flexible(
                  child: ElevatedButton(
                    onPressed: onTap,
                    style: ElevatedButtonPrimaryStyle(context, buttonColor: context.colorScheme.error),
                    child: Text(context.localizations.reject),
                  ),
                ),
              ],
            ),
          ],
        ),
      );
    },
  );
}

class StatusContainer extends StatelessWidget {
  final LeaveRequestStatus status;

  const StatusContainer({required this.status, super.key});

  @override
  Widget build(BuildContext context) {
    final Color backgroundColor;
    final Color textColor;

    switch (status) {
      case LeaveRequestStatus.pending:
        backgroundColor = context.colorScheme.primary.applyOpacity(0.2);
        textColor = context.colorScheme.primary;
        break;
      case LeaveRequestStatus.approved:
        backgroundColor = AppColors.green.applyOpacity(0.2);
        textColor = AppColors.green;
        break;
      case LeaveRequestStatus.rejected:
        backgroundColor = Colors.red.applyOpacity(0.2);
        textColor = context.colorScheme.error;
        break;
      case LeaveRequestStatus.cancelled:
        backgroundColor = AppColors.orange.applyOpacity(0.2);
        textColor = AppColors.orange;
        break;
    }

    return Container(
      decoration: BoxDecoration(borderRadius: ShapeBorderRadius.small, color: backgroundColor),
      padding: PaddingValue.small,
      child: Text(status.name.capitalize, style: context.textTheme.labelSmall?.copyWith(color: textColor)),
    );
  }
}
