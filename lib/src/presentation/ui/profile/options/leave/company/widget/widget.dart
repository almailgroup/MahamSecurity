import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:readmore/readmore.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/leave_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/widget/widget.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/company/logic/company_leave_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';

import '../../../../../../../core/core.dart';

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
    final commonRepository = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepository.getCompanyTimeZone();
    final startDate = DateTime.parse(data.leaveDate?[0].date ?? '').toCompanyTimeZone(timezone);
    final lastIndex = data.leaveDate?.length ?? 0;
    final endDate = DateTime.parse(data.leaveDate?[lastIndex - 1].date ?? '').toCompanyTimeZone(timezone);
    final isSameDate = startDate.isAtSameMomentAs(endDate);
    final dateRange = isSameDate
        ? dateFormat.format(startDate)
        : '${dateFormat.format(startDate)} - ${dateFormat.format(endDate)}';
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
                  padding: const EdgeInsetsGeometry.only(
                    top: Spacing.medium,
                    left: Spacing.medium,
                    right: Spacing.medium,
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.center,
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
                              ],
                            ),
                          ),
                          StatusContainer(status: data.status ?? LeaveRequestStatus.pending),
                        ],
                      ),
                      const Gap(Spacing.xMedium),
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Expanded(
                            flex: 1,
                            child: Text(
                              localizations.leaveType,
                              style: textTheme.bodyMedium?.copyWith(
                                fontWeight: FontWeight.bold,
                                fontSize: 13,
                                color: colorScheme.onSurface,
                              ),
                            ),
                          ),
                          Expanded(
                            flex: 2,
                            child: Text(leaveType, style: textTheme.bodyMedium?.copyWith(color: colorScheme.onSurface)),
                          ),
                        ],
                      ),
                      const Gap(Spacing.xSmall),
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Expanded(
                            flex: 1,
                            child: Text(
                              localizations.dateRange,
                              style: textTheme.bodyMedium?.copyWith(
                                fontWeight: FontWeight.bold,
                                fontSize: 13,
                                color: colorScheme.onSurface,
                              ),
                            ),
                          ),
                          Expanded(
                            flex: 2,
                            child: Text(dateRange, style: textTheme.bodyMedium?.copyWith(color: colorScheme.onSurface)),
                          ),
                        ],
                      ),
                      const Gap(Spacing.xSmall),
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Expanded(
                            flex: 1,
                            child: Text(
                              localizations.totalDays,
                              style: textTheme.bodyMedium?.copyWith(
                                fontWeight: FontWeight.bold,
                                fontSize: 13,
                                color: colorScheme.onSurface,
                              ),
                            ),
                          ),
                          Expanded(
                            flex: 2,
                            child: Text(
                              totalDays.toString(),
                              style: textTheme.bodyMedium?.copyWith(color: colorScheme.onSurface),
                            ),
                          ),
                        ],
                      ),
                      const Gap(Spacing.xSmall),
                      if ((data.reason ?? '').trim().isNotEmpty) ...[
                        Row(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Expanded(
                              flex: 1,
                              child: Text(
                                localizations.reason,
                                style: textTheme.bodyMedium?.copyWith(
                                  fontWeight: FontWeight.bold,
                                  fontSize: 13,
                                  color: colorScheme.onSurface,
                                ),
                              ),
                            ),
                            Expanded(
                              flex: 2,
                              child: ReadMoreText(
                                data.reason ?? '',
                                trimMode: TrimMode.Line,
                                trimLines: 2,
                                trimCollapsedText: localizations.readMore,
                                trimExpandedText: localizations.readLess,
                                style: textTheme.bodyMedium?.copyWith(color: colorScheme.onSurface),
                                lessStyle: textTheme.bodyMedium?.copyWith(color: colorScheme.primary),
                                moreStyle: textTheme.bodyMedium?.copyWith(color: colorScheme.primary),
                              ),
                            ),
                          ],
                        ),
                      ],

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
                      ],
                    ],
                  ),
                ),

                if (data.status == LeaveRequestStatus.pending) ...[
                  const Gap(Spacing.xMedium),
                  const CommonDivider(paddingSize: Spacing.none),
                  Row(
                    children: [
                      Expanded(
                        child: CommonTileButton(
                          onTap: () {
                            context
                                .push(
                                  '${context.currentPath}/apply-leave',
                                  extra: data.copyWith(moduleType: FormActionType.edit.value),
                                )
                                .then((value) {
                                  if (value == true && context.mounted) {
                                    context.read<CompanyLeaveHistoryBloc>().add(const RefreshPaginationList());
                                  }
                                });
                          },
                          text: context.localizations.edit,
                          color: colorScheme.primary,
                        ),
                      ),
                      SizedBox(
                        height: 48,
                        child: VerticalDivider(color: context.colorScheme.outline.applyOpacity(0.1)),
                      ),
                      Expanded(
                        child: CommonTileButton(
                          onTap: onTapReject,
                          text: context.localizations.reject,
                          color: colorScheme.error,
                        ),
                      ),
                      SizedBox(
                        height: 48,
                        child: VerticalDivider(color: context.colorScheme.outline.applyOpacity(0.1)),
                      ),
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
                if (data.status != LeaveRequestStatus.pending) const Gap(Spacing.medium),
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
        child: CommonCard(
          child: Padding(
            padding: const EdgeInsets.only(top: Spacing.medium, left: Spacing.medium, right: Spacing.medium),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                /// Avatar + Name + Status row
                const Row(
                  crossAxisAlignment: CrossAxisAlignment.center,
                  children: [
                    IconShimmer(),
                    Gap(Spacing.normal),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          TextShimmer(width: 140), // Name
                        ],
                      ),
                    ),
                    TextShimmer(width: 80), // Simulated status container
                  ],
                ),
                const Gap(Spacing.xMedium),

                /// Leave Type
                const Row(
                  children: [
                    Expanded(child: TextShimmer(width: 80)),
                    Gap(Spacing.small),
                    Expanded(flex: 2, child: TextShimmer(width: 120)),
                  ],
                ),
                const Gap(Spacing.xSmall),

                /// Date Range
                const Row(
                  children: [
                    Expanded(child: TextShimmer(width: 80)),
                    Gap(Spacing.small),
                    Expanded(flex: 2, child: TextShimmer(width: 160)),
                  ],
                ),
                const Gap(Spacing.xSmall),

                /// Total Days
                const Row(
                  children: [
                    Expanded(child: TextShimmer(width: 80)),
                    Gap(Spacing.small),
                    Expanded(flex: 2, child: TextShimmer(width: 60)),
                  ],
                ),
                const Gap(Spacing.xSmall),

                /// Reason (1–2 lines)
                const TextShimmer(width: double.infinity),
                const Gap(Spacing.xSmall),
                const TextShimmer(width: double.infinity),
                const Gap(Spacing.medium),

                /// Action buttons
                const CommonDivider(paddingSize: Spacing.none),
                Row(
                  children: [
                    const Expanded(
                      child: Center(child: TextShimmer(width: 60)), // Reject
                    ),
                    SizedBox(height: 48, child: VerticalDivider(color: context.colorScheme.outline.applyOpacity(0.1))),
                    const Expanded(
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
      minimum: const EdgeInsets.symmetric(horizontal: Spacing.large),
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
        backgroundColor = LeaveRequestStatus.pending.color.applyOpacity(0.2);
        textColor = LeaveRequestStatus.pending.color;
        break;
      case LeaveRequestStatus.approved:
        backgroundColor = LeaveRequestStatus.approved.color.applyOpacity(0.2);
        textColor = LeaveRequestStatus.approved.color;
        break;
      case LeaveRequestStatus.rejected:
        backgroundColor = context.colorScheme.error.applyOpacity(0.2);
        textColor = context.colorScheme.error;
        break;
      case LeaveRequestStatus.cancelled:
        backgroundColor = LeaveRequestStatus.cancelled.color.applyOpacity(0.2);
        textColor = LeaveRequestStatus.cancelled.color;
        break;
      case LeaveRequestStatus.all:
        backgroundColor = LeaveRequestStatus.cancelled.color.applyOpacity(0.2);
        textColor = LeaveRequestStatus.cancelled.color;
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

/// filter Leave dialog
Future<Map<String, String?>?> filterLeaveDialog({
  required BuildContext context,
  required String? selectStatus,
  required String? selectLeaveType,
  required TextEditingController fromDateController,
  required TextEditingController toDateController,
  required DateTime joinDate,
}) async {
  final l10n = context.localizations;
  List<String?> statusList = LeaveRequestStatus.values
      .map((element) => element.getLocalizedValue().toLowerCase().capitalize)
      .toList();
  List<String?> leaveTypeList = LeavePolicy.values.map((element) => element.getLocalizedValue()).toList();
  final commonRepo = RepositoryProvider.of<CommonRepository>(context);
  final timezone = commonRepo.getCompanyTimeZone();
  DateTime now = getTimezoneCurrentDate(timezone);

  return await showDialog<Map<String, String?>>(
    context: context,
    builder: (_) {
      return CustomAlertDialog(
        title: l10n.filter,
        descriptionWidget: Padding(
          padding: const EdgeInsetsGeometry.only(top: Spacing.small + 2),
          child: Column(
            spacing: Spacing.small,
            mainAxisSize: MainAxisSize.min,
            children: [
              InputFieldDecoration(
                labelText: l10n.selectStatus,
                child: CustomDropDown(
                  items: statusList,
                  value: selectStatus,
                  dropDownPadding: false,
                  onChanged: (value) => selectStatus = value,
                  hintText: l10n.selectStatus,
                ),
              ),
              InputFieldDecoration(
                labelText: l10n.selectLeaveType,
                child: CustomDropDown(
                  dropDownPadding: false,
                  items: leaveTypeList,
                  value: selectLeaveType,
                  onChanged: (value) => selectLeaveType = value,
                  hintText: l10n.selectLeaveType,
                ),
              ),
              Row(
                spacing: Spacing.small,
                children: [
                  Expanded(
                    child: ValueListenableBuilder(
                      valueListenable: fromDateController,
                      builder: (context, value, child) => InputFieldDecoration(
                        labelText: l10n.fromDate,
                        child: CommonTextField(
                          controller: fromDateController,
                          hintText: l10n.select,
                          readOnly: true,
                          suffixIcon: fromDateController.text.isNullOrEmpty
                              ? const Icon(Icons.calendar_month)
                              : IconButton(
                                  icon: const Icon(Icons.close),
                                  onPressed: () => fromDateController.clear(),
                                  onLongPress: () {},
                                ),
                          onTap: () async {
                            await pickDate(
                              context: context,
                              initialDate: fromDateController.text.isNullOrEmpty
                                  ? now
                                  : DateTime.parse(fromDateController.text),
                              controller: fromDateController,
                              firstDate: joinDate,
                              lastDate: now.copyWith(year: now.year + 5),
                              onChanged: (date) {
                                fromDateController.text = date;
                                if (!toDateController.text.isNullOrEmpty) {
                                  if (DateTime.parse(
                                    toDateController.text,
                                  ).isBefore(DateTime.parse(fromDateController.text))) {
                                    toDateController.clear();
                                  }
                                }
                              },
                            );
                          },
                        ),
                      ),
                    ),
                  ),
                  Expanded(
                    child: ValueListenableBuilder(
                      valueListenable: toDateController,
                      builder: (context, value, child) => InputFieldDecoration(
                        labelText: l10n.toDate,
                        child: CommonTextField(
                          controller: toDateController,
                          hintText: l10n.select,
                          readOnly: true,
                          suffixIcon: toDateController.text.isNullOrEmpty
                              ? const Icon(Icons.calendar_month)
                              : IconButton(
                                  icon: const Icon(Icons.close),
                                  onPressed: () => toDateController.clear(),
                                  onLongPress: () {},
                                ),
                          onTap: () async {
                            final fromDateText = fromDateController.text;
                            DateTime? fromDate;
                            if (fromDateText.isNotEmpty) {
                              try {
                                fromDate = DateFormat('yyyy-MM-dd').parse(fromDateText);
                              } catch (_) {}
                            }
                            await pickDate(
                              context: context,
                              controller: toDateController,
                              initialDate: () {
                                if (toDateController.text.isNullOrEmpty) {
                                  return (fromDate != null && fromDate.isAfter(now)) ? fromDate : now;
                                } else {
                                  return DateTime.parse(toDateController.text);
                                }
                              }(),
                              firstDate: fromDate ?? joinDate,
                              lastDate: now.copyWith(year: now.year + 5),
                              onChanged: (date) => toDateController.text = date,
                            );
                          },
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
        action: ElevatedButton(
          onPressed: () async {
            if (context.mounted) {
              context.pop({
                'selectStatus': selectStatus,
                'selectLeaveType': selectLeaveType,
                'startDate': fromDateController.text,
                'endDate': toDateController.text,
              });
            }
          },
          style: ElevatedButtonPrimaryStyle(context),
          child: Text(l10n.apply),
        ),
        descriptionTextAlign: AlignmentDirectional.center,
      );
    },
  );
}
