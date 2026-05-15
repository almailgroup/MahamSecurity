import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/leave_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/circle_avatar.dart';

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
    final startDate = DateTime.parse(data.leaveDate?[0].date ?? '').toCompanyTimeZone(timezone);
    final lastIndex = data.leaveDate?.length ?? 0;
    final endDate = DateTime.parse(data.leaveDate?[lastIndex - 1].date ?? '').toCompanyTimeZone(timezone);
    final isSameDate = startDate.isAtSameMomentAs(endDate);
    final dateRange = isSameDate
        ? dateFormat.format(startDate)
        : '${dateFormat.format(startDate)} - ${dateFormat.format(endDate)}';

    final leaveType = getLeaveTypeName(data.leaveType?.value, context);
    final rawTotalDays = data.totalDays?.toDouble() ?? 0;
    final totalDays = rawTotalDays % 1 == 0 ? rawTotalDays.toInt() : rawTotalDays;

    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: CommonCard(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: Spacing.small, vertical: Spacing.normal),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const CommonCircleAvatarIcon(iconAsset: SvgIcons.icnCalendar),
                        const Gap(Spacing.normal),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(leaveType, style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold)),
                              const Gap(Spacing.xSmall),
                              Text(dateRange, style: textTheme.bodyMedium?.copyWith(color: colorScheme.onSurface)),
                              Text(
                                context.localizations.totalDaysData(totalDays),
                                style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurface),
                              ),
                              if (data.status == LeaveRequestStatus.rejected && (data.rejectionReason ?? '').isNotEmpty)
                                Text(
                                  context.localizations.reasonRejection(data.rejectionReason ?? ''),
                                  style: textTheme.bodyMedium?.copyWith(color: colorScheme.error),
                                ),
                            ],
                          ),
                        ),
                        StatusContainer(status: data.status ?? LeaveRequestStatus.pending),
                      ],
                    ),
                  ],
                ),
              ),
              if (data.status == LeaveRequestStatus.approved ||
                  data.status == LeaveRequestStatus.rejected ||
                  data.status == LeaveRequestStatus.cancelled) ...[
                CommonDivider(paddingSize: Spacing.none, color: colorScheme.outline.applyOpacity(0.1)),
                CommonTileButton(onTap: onTapViewInfo, text: context.localizations.viewInfo),
              ],
              if (data.status == LeaveRequestStatus.pending) ...[
                CommonDivider(paddingSize: Spacing.none, color: colorScheme.outline.applyOpacity(0.1)),
                Row(
                  children: [
                    Expanded(
                      child: CommonTileButton(onTap: onTapCancelLeave, text: context.localizations.cancelLeave),
                    ),
                    SizedBox(height: 48, child: VerticalDivider(color: context.colorScheme.outline.applyOpacity(0.1))),
                    Expanded(
                      child: CommonTileButton(onTap: onTapViewInfo, text: context.localizations.viewInfo),
                    ),
                  ],
                ),
              ],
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
        child: CommonCard(
          padding: const EdgeInsets.only(left: Spacing.small, right: Spacing.small, top: Spacing.normal),
          child: Column(
            children: [
              // Top row with icon, details and status
              const Row(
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
              const Gap(Spacing.normal),
              const CommonDivider(paddingSize: Spacing.none),

              // Simulate conditional buttons (cancel + view)
              Row(
                children: [
                  const Expanded(child: Center(child: TextShimmer(width: 100))),
                  SizedBox(height: 48, child: VerticalDivider(color: context.colorScheme.outline.applyOpacity(0.1))),
                  const Expanded(child: Center(child: TextShimmer(width: 100))),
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
      case LeaveRequestStatus.all:
        backgroundColor = AppColors.orange.applyOpacity(0.2);
        textColor = AppColors.orange;
        break;
    }

    return Container(
      decoration: BoxDecoration(borderRadius: ShapeBorderRadius.small, color: backgroundColor),
      padding: PaddingValue.small,
      child: Text(
        status.getLocalizedValue().capitalize,
        style: context.textTheme.labelSmall?.copyWith(color: textColor),
      ),
    );
  }
}

class LeaveBalanceTile extends StatelessWidget {
  final String title;
  final String consumed;
  final String available;
  final VoidCallback onTap;

  const LeaveBalanceTile({
    super.key,
    required this.title,
    required this.consumed,
    required this.available,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final textTheme = context.textTheme;
    final colorScheme = context.colorScheme;
    final localizations = context.localizations;

    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: Spacing.large),
        child: Row(
          children: [
            Expanded(
              child: Column(
                spacing: Spacing.xSmall,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, style: textTheme.titleMedium),
                  Text(localizations.consumed(consumed), style: textTheme.bodySmall?.copyWith(color: Colors.grey)),
                ],
              ),
            ),
            Column(
              spacing: Spacing.xSmall,

              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Text(available, style: textTheme.titleMedium?.copyWith(color: colorScheme.primary)),
                Text(localizations.available, style: textTheme.bodySmall?.copyWith(color: Colors.grey)),
              ],
            ),
            const Gap(Spacing.small),
            const Icon(Icons.chevron_right, color: Colors.grey),
          ],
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
    final localizations = context.localizations;
    return Container(
      decoration: BoxDecoration(
        gradient: LinearGradient(
          colors: [colorScheme.primary, colorScheme.primary, colorScheme.primary],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        color: context.colorScheme.primary,
        borderRadius: const BorderRadius.vertical(top: Radius.circular(24)),
      ),
      padding: const EdgeInsetsDirectional.only(
        start: Spacing.large,
        end: Spacing.large,
        bottom: Spacing.large,
        top: Spacing.large,
      ),
      child: ListView(
        shrinkWrap: true,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                localizations.leaveTypeBalance(leaveType),
                style: TextStyle(fontSize: 14, fontWeight: FontWeight.bold, color: colorScheme.onPrimary),
              ),
              GestureDetector(
                onTap: () => context.pop(),
                child: Icon(Icons.close, color: colorScheme.onPrimary),
              ),
            ],
          ),
          const Gap(Spacing.large),
          CircularLeaveStatus(available: available),
          const Gap(Spacing.large),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceAround,
            children: [
              LeaveStat(label: localizations.consumedTitle, value: consumed),
              LeaveStat(label: localizations.annualQuota, value: annualQuota),
            ],
          ),
          const Gap(Spacing.large),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: context.colorScheme.onPrimary,
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(Spacing.medium)),
            ),
            onPressed: () {
              context.pop();
              WidgetsBinding.instance.addPostFrameCallback((_) {
                ctx.push(
                  '${ctx.currentPath}/apply-leave',
                  extra: LeaveResponseData(moduleType: FormActionType.add.value),
                );
              });
            },
            child: Text(localizations.applyLeave, style: TextStyle(color: context.colorScheme.primary)),
          ),
          Gap(context.bottomPadding),
        ],
      ),
    );
  }
}

class LeaveStat extends StatelessWidget {
  final String label;
  final String value;

  const LeaveStat({super.key, required this.label, required this.value});

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Text(
          value,
          style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: context.colorScheme.onPrimary),
        ),
        const Gap(Spacing.xSmall),
        Text(label, style: TextStyle(fontSize: 13, color: context.colorScheme.onPrimary)),
      ],
    );
  }
}

class CircularLeaveStatus extends StatelessWidget {
  final String available;

  const CircularLeaveStatus({super.key, required this.available});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Container(
        width: 160,
        height: 160,
        decoration: const BoxDecoration(
          shape: BoxShape.circle,
          gradient: SweepGradient(colors: [Colors.green, Colors.greenAccent, Colors.green, Colors.green]),
        ),
        child: Center(
          child: Container(
            width: 120,
            height: 120,
            decoration: const BoxDecoration(shape: BoxShape.circle, color: Colors.black),
            alignment: Alignment.center,
            child: Text(
              '$available ${AppLocalizations.of(context).daynavailable}',
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 16, color: Colors.white),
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
