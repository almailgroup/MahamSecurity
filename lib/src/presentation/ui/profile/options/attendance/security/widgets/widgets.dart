import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

void showAttendanceTimeLogDialog({
  required BuildContext context,
  required DateTime date,
  List<DateTime>? checkIn,
  List<DateTime>? checkOut,
}) {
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
            ListView.separated(
              shrinkWrap: true,
              itemCount: checkIn?.length ?? 0,
              itemBuilder: (context, index) {
                return Row(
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
                        Text(checkIn?[index].toLocalString('hh:mm:ss a') ?? ''),
                      ],
                    ),
                    Row(
                      children: [
                        SvgImageFromAsset(SvgIcons.icnArrowUpRight, color: context.colorScheme.error, height: 18),
                        const Gap(Spacing.xSmall),
                        Text(checkOut?[index].toLocalString('hh:mm:ss a') ?? ''),
                      ],
                    ),
                  ],
                );
              },
              separatorBuilder: (context, index) {
                return const Gap(Spacing.small);
              },
            ),
          ],
        ),
        description: 'General Shift (${date.toLocalString('MMM d')})\n 9:00 AM - 11:00 AM',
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
