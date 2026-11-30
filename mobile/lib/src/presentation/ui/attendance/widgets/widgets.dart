import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/model/guard_attendance_model.dart';
import 'package:security_saas/src/data/repository/common_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/common/location_provider/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';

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
    final l10n = context.localizations;
    final colorScheme = context.colorScheme;
    final commonRepo = RepositoryProvider.of<CommonRepository>(context);
    final shiftingTypeEnum = ShiftingTypeEnum.values
        .firstWhereOrNull(
          (element) => element.title.toLowerCase() == guardAttendanceInfoData.shifting?.shiftName?.toLowerCase(),
        )
        ?.getLocalizedValue();
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();

    return Column(
      children: [
        Padding(
          padding: PaddingValue.large,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                DateFormat(
                  'd MMM EEEE',
                  commonRepo.getLanguageCode() ?? 'en',
                ).format(guardAttendanceInfoData.date?.toCompanyTimeZone(timezone) ?? getTimezoneCurrentDate(timezone)),
              ),
              const Gap(Spacing.xSmall),
              if (guardAttendanceInfoData.shifting?.startTime?.isNotEmpty ?? false)
                Text(
                  '$shiftingTypeEnum ${context.localizations.shift} (${convertTo12HourFormat(guardAttendanceInfoData.shifting?.startTime ?? '')} - ${convertTo12HourFormat(guardAttendanceInfoData.shifting?.endTime ?? '')})',
                ),
              const Gap(Spacing.medium),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Column(
                    crossAxisAlignment: .start,
                    children: [
                      Text(l10n.clockIn, style: textTheme.labelMedium),
                      const Gap(Spacing.small),
                      Text(
                        guardAttendanceInfoData.attendances?.first.checkIn != null
                            ? DateFormat('hh:mm a', commonRepo.getLanguageCode() ?? 'en').format(
                                guardAttendanceInfoData.attendances?.first.checkIn?.toCompanyTimeZone(timezone) ??
                                    getTimezoneCurrentDate(timezone),
                              )
                            : '',
                        style: textTheme.bodySmall?.copyWith(color: context.colorScheme.error),
                      ),
                    ],
                  ),
                  Column(
                    crossAxisAlignment: .end,
                    children: [
                      Text(l10n.clockOut, style: textTheme.labelMedium),
                      const Gap(Spacing.small),
                      Text(
                        guardAttendanceInfoData.attendances?.last.checkOut != null
                            ? DateFormat('hh:mm a', commonRepo.getLanguageCode() ?? 'en').format(
                                guardAttendanceInfoData.attendances?.last.checkOut?.toCompanyTimeZone(timezone) ??
                                    getTimezoneCurrentDate(timezone),
                              )
                            : l10n.missing,
                        style: textTheme.bodySmall?.copyWith(color: context.colorScheme.error),
                      ),
                    ],
                  ),
                ],
              ),
            ],
          ),
        ),
        const CommonDivider(paddingSize: Spacing.none),
        const Gap(Spacing.medium),
        Text(l10n.timeLogs),
        const Gap(Spacing.small),
        SizedBox(
          height: context.height,
          child: Column(
            children: [
              Expanded(
                child: ListView.separated(
                  padding: const EdgeInsetsDirectional.only(
                    start: Spacing.large,
                    end: Spacing.large,
                    bottom: Spacing.large + 300,
                  ),
                  physics: const AlwaysScrollableScrollPhysics(),
                  shrinkWrap: true,
                  itemBuilder: (context, index) {
                    final list = guardAttendanceInfoData.attendances;
                    return Column(
                      children: [
                        Container(
                          decoration: BoxDecoration(color: colorScheme.primary, borderRadius: ShapeBorderRadius.xSmall),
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
                                            list?[index].checkIn != null
                                                ? DateFormat(
                                                    'hh:mm:ss a',
                                                    commonRepo.getLanguageCode() ?? 'en',
                                                  ).format(list![index].checkIn!.toCompanyTimeZone(timezone))
                                                : '',
                                            style: textTheme.labelLarge?.copyWith(
                                              fontWeight: FontWeight.w500,
                                              color: colorScheme.secondary,
                                            ),
                                          ),
                                          Text(
                                            list?[index].checkInLocation?.address?.fullAddress ?? '',
                                            style: textTheme.bodySmall?.copyWith(color: colorScheme.secondary),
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
                                          position: list?[index].checkInLocation?.location.coordinates.reversed
                                              .toList(),
                                        ),
                                      );
                                    },
                                    child: SvgImageFromAsset(
                                      SvgIcons.icnLocation,
                                      height: 22,
                                      color: colorScheme.secondary,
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
                                              list?[index].checkOut != null
                                                  ? DateFormat(
                                                      'hh:mm:ss a',
                                                      commonRepo.getLanguageCode() ?? 'en',
                                                    ).format(list![index].checkOut!.toCompanyTimeZone(timezone))
                                                  : '',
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
                                            position: list?[index].checkOutLocation?.location.coordinates.reversed
                                                .toList(),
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
                                  l10n.outMissing,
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
        ),
      ],
    );
  }
}
