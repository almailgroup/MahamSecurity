import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/model/guard_attendance_model.dart';
import 'package:security_saas/src/data/repository/common_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/common/location_provider/widgets/widgets.dart';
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
}) {
  showDialog<void>(
    context: context,
    builder: (context) {
      final l10n = context.localizations;
      final commonRepo = RepositoryProvider.of<CommonRepository>(context);
      return AlertDialog(
        contentPadding: const EdgeInsetsGeometry.only(
          bottom: Spacing.large,
          top: Spacing.small,
          left: Spacing.large,
          right: Spacing.large,
        ),
        title: Column(
          children: [
            Text(l10n.timeLogs, textAlign: TextAlign.center),
            const Gap(Spacing.xSmall),
            Text(
              '$shiftName ${l10n.shift} (${date.toLocalString('MMM d', commonRepo.getLanguageCode() ?? '')})\n $startTime - $endTime',
              textAlign: TextAlign.center,
              style: context.textTheme.bodyMedium,
            ),
            if (!checkIn.isNullOrEmpty) ...[
              const Gap(Spacing.small),
              const CommonDivider(paddingSize: Spacing.none),
              const Gap(Spacing.small),
              Align(
                alignment: Alignment.centerLeft,
                child: Text(
                  context.localizations.checkin,
                  style: context.textTheme.bodyMedium,
                  textAlign: TextAlign.start,
                ),
              ),
            ],
          ],
        ),
        content: SizedBox(
          width: double.maxFinite,
          child: ListView(
            padding: EdgeInsetsDirectional.zero,
            shrinkWrap: true,
            children: [
              ...List.generate(checkIn?.length ?? 0, (index) {
                return Padding(
                  padding: const EdgeInsets.only(bottom: Spacing.small),
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Row(
                        children: [
                          SvgImageFromAsset(
                            SvgIcons.icnArrowDownLeft,
                            color: StatusColor.of(context).success,
                            height: 18,
                          ),
                          const Gap(Spacing.xSmall),
                          Text(checkIn?[index]?.toLocalString('hh:mm:ss a') ?? ''),
                        ],
                      ),
                      Row(
                        children: [
                          SvgImageFromAsset(SvgIcons.icnArrowUpRight, color: context.colorScheme.error, height: 18),
                          const Gap(Spacing.xSmall),
                          if (checkOut?[index] != null)
                            Text(checkOut?[index]?.toLocalString('hh:mm:ss a') ?? '')
                          else
                            Text(
                              l10n.missing,
                              style: context.textTheme.bodyMedium?.copyWith(color: context.colorScheme.error),
                            ),
                        ],
                      ),
                    ],
                  ),
                );
              }),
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

                  DateTime now = DateTime.now();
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
                      fromDate: fromDate.toLocalString('yyyy-MM-dd'),
                      toDate: toDate.toLocalString('yyyy-MM-dd'),
                    ),
                  );
                },
                child: Container(
                  width: 100,
                  decoration: BoxDecoration(
                    color: isSelected ? colorScheme.primary : Colors.transparent,
                    border: Border.all(color: colorScheme.onSecondaryContainer),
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
                      color: isSelected ? colorScheme.onPrimary : colorScheme.primary,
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
                    Expanded(child: Text(l10n.date)),
                    const Flexible(child: Text('\t')),
                    Expanded(child: Text(l10n.grossHours.toUpperCase())),
                    Flexible(child: Text(l10n.log)),
                  ],
                ),
              ),
            ),
            SliverList.separated(
              itemCount: attendanceList.length,
              itemBuilder: (context, index) {
                final attendanceModel = attendanceList[index];
                final attendanceStatus = AutoAttendanceStatus.values.firstWhereOrNull(
                  (element) => element.type == attendanceModel.autoAttendanceStatus,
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
                          child: Text(
                            (attendanceModel.date?.toLocalString('MMM d, E', commonRepo.getLanguageCode() ?? 'en') ??
                                ''),
                          ),
                        ),
                        if (attendanceModel.autoAttendanceStatus == AutoAttendanceStatus.leave.type ||
                            attendanceModel.autoAttendanceStatus == AutoAttendanceStatus.cmpNotAvailable.type) ...[
                          Expanded(child: Text(attendanceStatus?.value ?? '')),
                        ] else ...[
                          const Expanded(child: SizedBox()),
                        ],
                        if (attendanceModel.autoAttendanceStatus == AutoAttendanceStatus.holiday.type ||
                            attendanceModel.autoAttendanceStatus == AutoAttendanceStatus.absent.type) ...[
                          Expanded(
                            child: Container(
                              alignment: Alignment.center,
                              height: 45,
                              child: Text(attendanceStatus?.value ?? '', style: context.textTheme.bodyMedium),
                            ),
                          ),
                          const Expanded(child: SizedBox()),
                        ] else ...[
                          Flexible(
                            child: GestureDetector(
                              onTap: () {
                                context.push(
                                  '${context.currentPath}/location-provider',
                                  extra: LocationArgs(
                                    position: attendanceModel
                                        .attendances
                                        ?.firstOrNull
                                        ?.checkInLocation
                                        ?.location
                                        ?.coordinates,
                                    address:
                                        attendanceModel.attendances?.firstOrNull?.checkInLocation?.address?.fullAddress,
                                  ),
                                );
                              },
                              child: SvgImageFromAsset(
                                SvgIcons.icnLocation,
                                color: colorScheme.outline.applyOpacity(0.3),
                              ),
                            ),
                          ),
                          Expanded(child: Text(formatMinutesToHourMinute(attendanceList[index].effectiveMinutes ?? 0))),
                          Flexible(
                            child: IconButton(
                              onPressed: () {
                                showAttendanceTimeLogDialog(
                                  context: context,
                                  date: attendanceModel.date ?? DateTime.now(),
                                  checkIn: attendanceList[index].attendances?.map((e) => e.checkIn).toList(),
                                  checkOut: attendanceList[index].attendances?.map((e) => e.checkOut).toList(),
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
                                );
                              },
                              icon: SvgImageFromAsset(SvgIcons.icnInfo, color: colorScheme.primary),
                              visualDensity: VisualDensity.comfortable,
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                );
              },
              separatorBuilder: (context, index) => Divider(color: colorScheme.surfaceContainerHigh.applyOpacity(0.5)),
            ),
          ],
        ),
      ),
    );
  }
}

List<String> getMonthsBetween(DateTime joinDate, int selectedYear) {
  final now = DateTime.now();

  // If selected year is before join year or after current year, return empty
  if (selectedYear < joinDate.year || selectedYear > now.year) return [];

  int startMonth = 1;
  int endMonth = 12;

  if (selectedYear == joinDate.year) {
    // Start from join month
    startMonth = joinDate.month;
  }

  if (selectedYear == now.year) {
    // End at previous month (exclude current)
    endMonth = now.month - 1;
  }

  if (startMonth > endMonth) return [];

  // Generate the list with "30 DAYS" as the first item
  final months = List<String>.generate(
    endMonth - startMonth + 1,
    (index) => DateFormat.MMMM().format(DateTime(selectedYear, startMonth + index)),
  ).reversed.toList();

  months.insert(0, AppLocalizations.current.thirtyDays);

  return months;
}

List<String> getYearsBetween(int? joinYear, int nowYear) {
  if (joinYear == null || joinYear > nowYear) return [];

  return List.generate(nowYear - joinYear + 1, (index) => DateFormat.y().format(DateTime(joinYear + index)));
}
