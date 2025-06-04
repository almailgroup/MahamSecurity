import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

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
