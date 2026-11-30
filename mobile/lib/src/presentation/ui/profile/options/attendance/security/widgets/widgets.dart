import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:intl/intl.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/guard_attendance_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/widget/attendance_map_dialog.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/security/logic/security_attendance_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/security/logic/security_attendance_event.dart';
import 'package:security_saas/src/utils/enum.dart';

void showAttendanceTimeLogDialog({
  required BuildContext context,
  required DateTime date,
  required String startTime,
  required String shiftName,
  required String endTime,
  List<DateTime?>? checkIn,
  List<DateTime?>? checkOut,
  List<bool?>? autoCheckedOut,
  required String timezone,
}) {
  showDialog<void>(
    context: context,
    builder: (context) {
      final l10n = context.localizations;
      final commonRepo = RepositoryProvider.of<CommonRepository>(context);
      final colorScheme = context.colorScheme;
      final textTheme = context.textTheme;
      final dateFormatted = DateFormat('MMM d', commonRepo.getLanguageCode() ?? 'en').format(date.toCompanyTimeZone(timezone));

      return AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        contentPadding: const EdgeInsets.fromLTRB(Spacing.medium, Spacing.small, Spacing.medium, Spacing.large),
        titlePadding: const EdgeInsets.fromLTRB(Spacing.medium, Spacing.large, Spacing.medium, Spacing.none),
        title: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              l10n.timeLogs,
              textAlign: TextAlign.center,
              style: textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
            ),
            const Gap(Spacing.small),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.symmetric(horizontal: Spacing.medium, vertical: Spacing.small),
              decoration: BoxDecoration(
                color: colorScheme.surfaceContainerHighest.applyOpacity(0.5),
                borderRadius: BorderRadius.circular(10),
              ),
              child: Column(
                children: [
                  Text(
                    '$shiftName ${l10n.shift} ($dateFormatted)',
                    textAlign: TextAlign.center,
                    style: textTheme.labelLarge?.copyWith(fontWeight: FontWeight.w600),
                  ),
                  const Gap(2),
                  Text(
                    '$startTime - $endTime',
                    textAlign: TextAlign.center,
                    style: textTheme.bodySmall?.copyWith(color: colorScheme.onSurfaceVariant),
                  ),
                ],
              ),
            ),
          ],
        ),
        content: SizedBox(
          width: double.maxFinite,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (!checkIn.isNullOrEmpty)
                Container(
                  decoration: BoxDecoration(
                    color: colorScheme.surface,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: colorScheme.outlineVariant.applyOpacity(0.4)),
                  ),
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      // Header Row
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: Spacing.medium, vertical: Spacing.small + 2),
                        decoration: BoxDecoration(
                          color: colorScheme.surfaceContainerHighest.applyOpacity(0.4),
                          borderRadius: const BorderRadius.vertical(top: Radius.circular(11)),
                        ),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                SvgImageFromAsset(
                                  SvgIcons.icnArrowDownLeft,
                                  color: StatusColor.of(context).success,
                                  height: 14,
                                ),
                                const Gap(Spacing.xSmall),
                                Text(
                                  l10n.checkin,
                                  style: textTheme.labelMedium?.copyWith(
                                    fontWeight: FontWeight.bold,
                                    color: colorScheme.onSurfaceVariant,
                                  ),
                                ),
                              ],
                            ),
                            Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                SvgImageFromAsset(
                                  SvgIcons.icnArrowUpRight,
                                  color: colorScheme.error,
                                  height: 14,
                                ),
                                const Gap(Spacing.xSmall),
                                Text(
                                  l10n.checkout,
                                  style: textTheme.labelMedium?.copyWith(
                                    fontWeight: FontWeight.bold,
                                    color: colorScheme.onSurfaceVariant,
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                      Divider(height: 1, thickness: 1, color: colorScheme.outlineVariant.applyOpacity(0.3)),
                      // Log Rows List
                      ListView.separated(
                        padding: EdgeInsetsDirectional.zero,
                        shrinkWrap: true,
                        itemCount: checkIn?.length ?? 0,
                        separatorBuilder: (context, index) => Divider(
                          height: 1,
                          thickness: 1,
                          color: colorScheme.outlineVariant.applyOpacity(0.2),
                        ),
                        itemBuilder: (context, index) {
                          final checkInTime = checkIn?[index]?.convertUtcToZone(timezone, 'hh:mm:ss a') ?? '';
                          final checkoutAtIndex = checkOut?[index];
                          final isAutoCheckedOut = autoCheckedOut?[index] == true;

                          return Padding(
                            padding: const EdgeInsets.symmetric(horizontal: Spacing.medium, vertical: Spacing.small + 2),
                            child: Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    SvgImageFromAsset(
                                      SvgIcons.icnArrowDownLeft,
                                      color: StatusColor.of(context).success,
                                      height: 16,
                                    ),
                                    const Gap(Spacing.xSmall),
                                    Text(
                                      checkInTime,
                                      style: textTheme.bodySmall?.copyWith(
                                        fontWeight: FontWeight.w500,
                                        fontFeatures: const [FontFeature.tabularFigures()],
                                      ),
                                    ),
                                  ],
                                ),
                                Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    SvgImageFromAsset(
                                      SvgIcons.icnArrowUpRight,
                                      color: colorScheme.error,
                                      height: 16,
                                    ),
                                    const Gap(Spacing.xSmall),
                                    Builder(
                                      builder: (context) {
                                        if (checkoutAtIndex == null) {
                                          return Container(
                                            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                            decoration: BoxDecoration(
                                              color: colorScheme.error.applyOpacity(0.1),
                                              borderRadius: BorderRadius.circular(4),
                                            ),
                                            child: Text(
                                              l10n.missing,
                                              style: textTheme.labelSmall?.copyWith(
                                                color: colorScheme.error,
                                                fontWeight: FontWeight.bold,
                                              ),
                                            ),
                                          );
                                        }
                                        return Column(
                                          crossAxisAlignment: CrossAxisAlignment.end,
                                          mainAxisSize: MainAxisSize.min,
                                          children: [
                                            Text(
                                              checkoutAtIndex.convertUtcToZone(timezone, 'hh:mm:ss a'),
                                              style: textTheme.bodySmall?.copyWith(
                                                fontWeight: FontWeight.w500,
                                                fontFeatures: const [FontFeature.tabularFigures()],
                                              ),
                                            ),
                                            if (isAutoCheckedOut)
                                              Text(
                                                l10n.autoCheckOutUpper,
                                                style: textTheme.labelSmall?.copyWith(
                                                  color: colorScheme.onSurfaceVariant,
                                                  fontSize: 8,
                                                  fontWeight: FontWeight.w600,
                                                ),
                                              ),
                                          ],
                                        );
                                      },
                                    ),
                                  ],
                                ),
                              ],
                            ),
                          );
                        },
                      ),
                    ],
                  ),
                ),
            ],
          ),
        ),
      );
    },
  );
}

String formatMinutesToHourMinute(int totalMinutes) {
  final hours = totalMinutes ~/ 60;
  final minutes = totalMinutes % 60;
  final minutesPadded = minutes.toString().padLeft(2, '0');
  return '${hours}h ${minutesPadded}m';
}

enum AutoAttendanceStatus {
  present('Present', 1, AppColors.green),
  absent('Absent', 2, AppColors.redColor),
  leave('Leave', 3, AppColors.lightPurpleColor),
  holiday('Holiday', 4, AppColors.mustardGreenColor),
  cmpNotAvailable('W-OFF', 5, AppColors.greyColor),
  schedule('Schedule', 6, AppColors.mustardColor);

  final String? value;
  final int? type;
  final Color? color;

  const AutoAttendanceStatus(this.value, this.type, this.color);
}

class SecurityAttendanceContainView extends StatelessWidget {
  final List<String> monthList;
  final List<GuardAttendanceData> attendanceList;
  final int selectMonthTab;
  final bool isLoading;

  const SecurityAttendanceContainView({
    super.key,
    required this.monthList,
    required this.attendanceList,
    required this.selectMonthTab,
    this.isLoading = false,
  });

  @override
  Widget build(BuildContext context) {
    final commonRepo = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepo.getCompanyTimeZone();
    final colorScheme = context.colorScheme;
    final textTheme = context.textTheme;
    return Column(
      children: [
        const Gap(Spacing.large),
        SizedBox(
          height: 50,
          child: ListView.builder(
            scrollDirection: Axis.horizontal,
            itemCount: monthList.length,
            padding: const EdgeInsets.symmetric(horizontal: Spacing.normal),
            itemBuilder: (context, index) {
              final radius = RadiusValues.xSmall;
              final isFirst = index == 0;
              final isLast = index == monthList.length - 1;
              final month = monthList[index];
              final isSelected = selectMonthTab == index;

              return InkWell(
                onTap: () {
                  context.read<SecurityAttendanceBloc>().add(ChangeMonthTab(tabIndex: index));

                  DateTime now = getTimezoneCurrentDate(timezone);
                  DateTime fromDate, toDate;

                  if (index == 0) {
                    toDate = now;
                    fromDate = now.subtract(const Duration(days: 30));
                  } else {
                    DateTime selectedMonth = DateTime(now.year, now.month - index, 1);
                    fromDate = selectedMonth;
                    toDate = DateTime(selectedMonth.year, selectedMonth.month + 1, 0);
                  }

                  context.read<SecurityAttendanceBloc>().add(
                    GuardAttendanceEvent(
                      fromDate: fromDate.convertUtcToZone(timezone, 'yyyy-MM-dd'),
                      toDate: toDate.convertUtcToZone(timezone, 'yyyy-MM-dd'),
                    ),
                  );
                },
                child: Container(
                  width: 100,
                  decoration: BoxDecoration(
                    color: isSelected ? colorScheme.primary : Colors.transparent,
                    border: Border.all(color: colorScheme.onPrimaryContainer.applyOpacity(0.4)),
                    borderRadius: BorderRadius.only(
                      topLeft: isFirst ? radius : Radius.zero,
                      topRight: isLast ? radius : Radius.zero,
                      bottomLeft: isFirst ? radius : Radius.zero,
                      bottomRight: isLast ? radius : Radius.zero,
                    ),
                  ),
                  alignment: Alignment.center,
                  child: Text(
                    month,
                    style: textTheme.labelLarge?.copyWith(
                      color: isSelected ? colorScheme.onPrimary : colorScheme.onPrimaryContainer,
                    ),
                  ),
                ),
              );
            },
          ),
        ),
        const Gap(Spacing.small),
        _buildAttendanceList(context, colorScheme),
      ],
    );
  }

  Widget _buildAttendanceList(BuildContext context, ColorScheme colorScheme) {
    final commonRepo = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepo.getCompanyTimeZone();
    final l10n = context.localizations;
    if (attendanceList.isEmpty && !isLoading) {
      return Expanded(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: Spacing.xxLarge),
          child: EmptyDataView(
            icon: LottieBuilder.asset(LottieFiles.attendance, height: 200, fit: BoxFit.cover),
            title: l10n.noAttendanceDataFoundForThisMonth,
          ),
        ),
      );
    }

    return Expanded(
      child: Scrollbar(
        child: CustomScrollView(
          slivers: [
            const SliverGap(Spacing.large),
            SliverToBoxAdapter(
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: Spacing.medium, vertical: Spacing.small),
                color: colorScheme.surfaceContainerHighest,
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Expanded(flex: 3, child: Text(l10n.date)),
                    const Expanded(flex: 2, child: SizedBox()),
                    Expanded(flex: 2, child: Text(l10n.grossHours.toUpperCase())),
                    Flexible(child: Text(l10n.log)),
                  ],
                ),
              ),
            ),
            SliverList.separated(
              itemCount: attendanceList.length,
              itemBuilder: (context, index) {
                final attendanceModel = attendanceList[index];
                final typeToUse = (attendanceModel.status == 3 || attendanceModel.status == 4 || attendanceModel.status == 5)
                    ? attendanceModel.status
                    : attendanceModel.autoAttendanceStatus;
                final attendanceStatus = AutoAttendanceStatus.values.firstWhereOrNull(
                  (element) => element.type == typeToUse,
                );
                return Container(
                  color:
                      (attendanceStatus?.type == AutoAttendanceStatus.schedule.type ||
                          attendanceStatus?.type == AutoAttendanceStatus.present.type)
                      ? colorScheme.surface
                      : attendanceStatus?.color?.applyOpacity(0.3),
                  child: Padding(
                    padding: const EdgeInsets.only(left: Spacing.medium, right: Spacing.xSmall),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Expanded(
                          flex: 3,
                          child: Text(
                            DateFormat('MMM d, E', commonRepo.getLanguageCode() ?? 'en').format(
                              attendanceModel.date?.toCompanyTimeZone(timezone) ?? getTimezoneCurrentDate(timezone),
                            ),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                        if ((attendanceModel.autoAttendanceStatus == AutoAttendanceStatus.leave.type &&
                                !attendanceModel.attendances.isNullOrEmpty) ||
                            attendanceModel.autoAttendanceStatus == AutoAttendanceStatus.cmpNotAvailable.type) ...[
                          Expanded(flex: 2, child: Text(attendanceStatus?.value ?? '')),
                        ] else ...[
                          const Expanded(flex: 2, child: SizedBox()),
                        ],
                        if (attendanceModel.autoAttendanceStatus == AutoAttendanceStatus.holiday.type ||
                            attendanceModel.autoAttendanceStatus == AutoAttendanceStatus.absent.type ||
                            (attendanceModel.autoAttendanceStatus == AutoAttendanceStatus.leave.type &&
                                attendanceModel.attendances.isNullOrEmpty)) ...[
                          Expanded(
                            flex: 4,
                            child: Container(
                              alignment: Alignment.center,
                              height: 45,
                              child: Text(attendanceStatus?.value ?? '', style: context.textTheme.bodyMedium),
                            ),
                          ),
                        ] else ...[
                          if (!attendanceModel.attendances.isNullOrEmpty)
                            Flexible(
                              child: GestureDetector(
                                onTap: () {
                                  showAttendanceMapDialog(
                                    context,
                                    attendanceModel.attendances,
                                    guardName: context.read<UserProfileBloc>().state.data?.name,
                                  );
                                },
                                child: SvgImageFromAsset.square(
                                  SvgIcons.icnLocation,
                                  color: colorScheme.onPrimaryContainer,
                                ),
                              ),
                            ),
                          if (attendanceModel.attendances.isNullOrEmpty) const SizedBox(height: 24, width: 24),
                          Expanded(
                            flex: 2,
                            child: Text(formatMinutesToHourMinute(attendanceList[index].effectiveMinutes ?? 0)),
                          ),
                          Flexible(
                            child: IconButton(
                              onPressed: () {
                                final attendances = attendanceList[index].attendances;
                                List<Attendance>? sortedAttendances;
                                if (attendances != null) {
                                  sortedAttendances = List<Attendance>.from(attendances)
                                    ..sort((a, b) {
                                      if (a.checkIn == null && b.checkIn == null) return 0;
                                      if (a.checkIn == null) return 1;
                                      if (b.checkIn == null) return -1;
                                      return a.checkIn!.compareTo(b.checkIn!);
                                    });
                                }
                                showAttendanceTimeLogDialog(
                                  context: context,
                                  date: attendanceModel.date ?? getTimezoneCurrentDate(timezone),
                                  checkIn: sortedAttendances?.map((e) => e.checkIn).toList(),
                                  checkOut: sortedAttendances?.map((e) => e.checkOut).toList(),
                                  autoCheckedOut: sortedAttendances
                                      ?.map((e) => e.autoCheckedOut)
                                      .toList(),
                                  startTime: convertTo12HourFormat(attendanceList[index].shifting?.startTime ?? ''),
                                  endTime: convertTo12HourFormat(attendanceList[index].shifting?.endTime ?? ''),
                                  shiftName:
                                      ShiftingTypeEnum.values
                                          .firstWhereOrNull(
                                            (element) =>
                                                element.title.toLowerCase() ==
                                                attendanceList[index].shifting?.shiftName?.toLowerCase(),
                                          )
                                          ?.getLocalizedValue() ??
                                      '',
                                  timezone: timezone,
                                );
                              },
                              icon: SvgImageFromAsset(SvgIcons.icnInfo, color: colorScheme.onPrimaryContainer),
                              visualDensity: VisualDensity.comfortable,
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                );
              },
              separatorBuilder: (context, index) => Divider(color: colorScheme.onPrimaryContainer.applyOpacity(0.2)),
            ),
          ],
        ),
      ),
    );
  }
}
