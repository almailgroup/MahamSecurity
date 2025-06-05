import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/model/guard_attendance_model.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/common/location_provider/widgets/widgets.dart';

void showTimeLogDialog({required BuildContext context, required DateTime date, DateTime? checkIn, DateTime? checkOut}) {
  showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        title: 'Time Logs',
        descriptionWidget: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const CommonDivider(paddingSize: Spacing.none),
            const Gap(Spacing.small),
            const Text('Check-in'),
            const Gap(Spacing.small),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Row(
                  children: [
                    SvgImageFromAsset(SvgIcons.icnArrowDownLeft, color: StatusColor.of(context).success, height: 18),
                    const Gap(Spacing.xSmall),
                    Text(checkIn?.toLocalString('HH:mm:ss') ?? ''),
                  ],
                ),
                Row(
                  children: [
                    SvgImageFromAsset(SvgIcons.icnArrowUpRight, color: context.colorScheme.error, height: 18),
                    const Gap(Spacing.xSmall),
                    Text(checkOut?.toLocalString('HH:mm:ss') ?? ''),
                  ],
                ),
              ],
            ),
            // const Gap(Spacing.small),
          ],
        ),
        description: 'General Shift (${date.toLocalString('MMM d')})\n 9:00 AM - 11:00 AM',
      );
    },
  );
}

class AttendanceArgs {
  final String? attendanceId;

  const AttendanceArgs({this.attendanceId});

  Map<String, dynamic> toMap() {
    return {'title': attendanceId};
  }

  factory AttendanceArgs.fromMap(Map<String, dynamic> map) {
    return AttendanceArgs(attendanceId: map['attendanceId'] as String?);
  }
}

class AttendanceInfoContain extends StatelessWidget {
  final GuardAttendanceData guardAttendanceInfoData;

  const AttendanceInfoContain({super.key, required this.guardAttendanceInfoData});

  @override
  Widget build(BuildContext context) {
    final textTheme = context.textTheme;
    final colorScheme = context.colorScheme;
    return Column(
      children: [
        Padding(
          padding: PaddingValue.large,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(guardAttendanceInfoData.date?.toLocalString('d MMM EEEE') ?? ''),
              const Gap(Spacing.xSmall),
              if (guardAttendanceInfoData.shifting?.startTime?.isNotEmpty ?? false)
                Text(
                  '${guardAttendanceInfoData.shifting?.shiftName} Shift (${convertTo12HourFormat(guardAttendanceInfoData.shifting?.startTime ?? '')} - ${convertTo12HourFormat(guardAttendanceInfoData.shifting?.endTime ?? '')})',
                ),
              const Gap(Spacing.medium),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text('CLOCK IN', style: textTheme.labelMedium),
                  Text('CLOCK OUT', style: textTheme.labelMedium),
                ],
              ),
              const Gap(Spacing.small),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    guardAttendanceInfoData.attendances?.first.checkIn?.toLocalString('hh:mm a') ?? '',
                    style: textTheme.bodyMedium?.copyWith(color: context.colorScheme.error),
                  ),
                  Text(
                    guardAttendanceInfoData.attendances?.last.checkOut != null
                        ? (guardAttendanceInfoData.attendances?.last.checkOut?.toLocalString('hh:mm a') ?? '')
                        : 'MISSING',
                    style: textTheme.bodyMedium?.copyWith(color: context.colorScheme.error),
                  ),
                ],
              ),
            ],
          ),
        ),
        const CommonDivider(paddingSize: Spacing.none),
        Padding(
          padding: const EdgeInsetsDirectional.only(start: Spacing.large, end: Spacing.large, top: Spacing.large),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('TIME LOGS'),
              const Gap(Spacing.normal),
              Row(
                children: [
                  Flexible(
                    child: ListView.separated(
                      physics: const AlwaysScrollableScrollPhysics(),
                      shrinkWrap: true,
                      padding: EdgeInsets.zero,
                      itemBuilder: (context, index) {
                        final list = guardAttendanceInfoData.attendances;
                        return Column(
                          children: [
                            Container(
                              decoration: BoxDecoration(
                                color: AppColors.greyColor.applyOpacity(0.2),
                                borderRadius: ShapeBorderRadius.xSmall,
                              ),
                              padding: PaddingValue.small,
                              child: Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  Expanded(
                                    child: Row(
                                      children: [
                                        SvgImageFromAsset(
                                          SvgIcons.icnArrowDownLeft,
                                          color: StatusColor.of(context).success,
                                        ),
                                        const Gap(Spacing.small),
                                        Expanded(
                                          child: Column(
                                            crossAxisAlignment: CrossAxisAlignment.start,
                                            children: [
                                              Text(
                                                list?[index].checkIn?.toLocalString('hh:mm:ss a') ?? '',
                                                style: textTheme.labelLarge?.copyWith(fontWeight: FontWeight.w500),
                                              ),
                                              Text(
                                                list?[index].checkInLocation?.address?.fullAddress ?? '',
                                                style: textTheme.bodySmall?.copyWith(color: colorScheme.onSecondary),
                                              ),
                                            ],
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                  Row(
                                    children: [
                                      GestureDetector(
                                        onTap: () {
                                          context.push(
                                            '${context.currentPath}/location-provider',
                                            extra: LocationArgs(
                                              position: list?[index].checkInLocation?.location?.coordinates,
                                            ),
                                          );
                                        },
                                        child: SvgImageFromAsset(
                                          SvgIcons.icnLocation,
                                          height: 22,
                                          color: colorScheme.outline.applyOpacity(0.5),
                                        ),
                                      ),
                                    ],
                                  ),
                                ],
                              ),
                            ),
                            const Gap(Spacing.small),
                            if (list?[index].checkOut != null) ...[
                              Container(
                                decoration: BoxDecoration(
                                  color: colorScheme.error.applyOpacity(0.1),
                                  borderRadius: ShapeBorderRadius.xSmall,
                                ),
                                padding: PaddingValue.small,
                                child: Row(
                                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                  children: [
                                    Expanded(
                                      child: Row(
                                        children: [
                                          SvgImageFromAsset(SvgIcons.icnArrowUpRight, color: colorScheme.error),
                                          const Gap(Spacing.small),
                                          Expanded(
                                            child: Column(
                                              crossAxisAlignment: CrossAxisAlignment.start,
                                              children: [
                                                Text(
                                                  list?[index].checkOut?.toLocalString('hh:mm:ss a') ?? '',
                                                  style: textTheme.labelLarge?.copyWith(fontWeight: FontWeight.w500),
                                                ),
                                                Text(
                                                  list?[index].checkOutLocation?.address?.fullAddress ?? '',
                                                  style: textTheme.bodySmall?.copyWith(color: colorScheme.onSecondary),
                                                ),
                                              ],
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                    Row(
                                      children: [
                                        GestureDetector(
                                          onTap: () {
                                            context.push(
                                              '${context.currentPath}/location-provider',
                                              extra: LocationArgs(
                                                position: list?[index].checkOutLocation?.location?.coordinates,
                                              ),
                                            );
                                          },
                                          child: SvgImageFromAsset(
                                            SvgIcons.icnLocation,
                                            height: 22,
                                            color: colorScheme.outline.applyOpacity(0.5),
                                          ),
                                        ),
                                      ],
                                    ),
                                  ],
                                ),
                              ),
                            ] else ...[
                              Container(
                                decoration: BoxDecoration(
                                  color: colorScheme.error.applyOpacity(0.1),
                                  borderRadius: ShapeBorderRadius.xSmall,
                                ),
                                padding: PaddingValue.small,
                                child: Row(
                                  mainAxisAlignment: MainAxisAlignment.start,
                                  children: [
                                    SvgImageFromAsset(SvgIcons.icnArrowUpRight, color: colorScheme.error),
                                    const Gap(Spacing.small),
                                    Text(
                                      'OUT missing',
                                      style: textTheme.labelLarge?.copyWith(fontWeight: FontWeight.w500),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          ],
                        );
                      },
                      separatorBuilder: (context, index) {
                        return const Gap(Spacing.small);
                      },
                      itemCount: guardAttendanceInfoData.attendances?.length ?? 0,
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ],
    );
  }
}
