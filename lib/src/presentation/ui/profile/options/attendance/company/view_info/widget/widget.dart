import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/data/services/network/response/attendance_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/view_info/logic/view_attendance_info_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/view_info/logic/view_attendance_info_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/view_info/logic/view_attendance_info_state.dart';

class AttendanceItemView extends StatelessWidget {
  const AttendanceItemView({super.key});

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final textTheme = context.textTheme;
    final colorScheme = context.colorScheme;
    return BlocBuilder<ViewAttendanceInfoBloc, ViewAttendanceInfoState>(
      builder: (context, state) {
        AttendanceResponse? data = state.attendanceResponse;

        return Padding(
          padding: const EdgeInsets.all(Spacing.large),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    data?.date?.toLocalString('MMM, dd') ?? '',
                    style: textTheme.titleLarge?.copyWith(color: colorScheme.primary),
                  ),
                  const Gap(Spacing.small),
                  Container(
                    padding: const EdgeInsets.all(Spacing.small),
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(5),
                      color: colorScheme.primary.applyOpacity(0.2),
                    ),
                    child: Text('WEEK OFF', style: textTheme.labelLarge?.copyWith(color: colorScheme.primary)),
                  ),
                ],
              ),
              const Gap(Spacing.small),
              Text(data?.guard?.name?.capitalize ?? '', style: textTheme.titleLarge),
              Text(data?.site?.name ?? '', style: textTheme.bodyLarge),
              const Gap(Spacing.small),
              Row(
                children: [
                  Expanded(
                    child: Align(
                      alignment: Alignment.centerLeft,
                      child: LinkText(
                        spans: [
                          TextSpan(
                            text: l10n.effectiveHours,
                            style: TextStyle(color: colorScheme.onPrimaryContainer, fontSize: 16),
                          ),
                          TextSpan(
                            text: ' ${formatHourMin(data?.effectiveMinutes)}',
                            style: TextStyle(color: colorScheme.onSurface, fontWeight: FontWeight.bold, fontSize: 16),
                          ),
                        ],
                      ),
                    ),
                  ),
                  Expanded(
                    child: Align(
                      alignment: Alignment.centerRight,
                      child: LinkText(
                        spans: [
                          TextSpan(
                            text: l10n.grossHours,
                            style: TextStyle(color: colorScheme.onPrimaryContainer, fontSize: 16),
                          ),
                          TextSpan(
                            text: ' ${formatHourMin(data?.grossMinutes)}',
                            style: TextStyle(color: colorScheme.onSurface, fontWeight: FontWeight.bold, fontSize: 16),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
              const Gap(Spacing.xxLarge),
              if (data != null && !data.attendances.isNullOrEmpty) ...[
                Row(
                  children: [
                    Expanded(
                      child: Align(alignment: Alignment.center, child: Text(l10n.checkIn, style: textTheme.titleLarge)),
                    ),
                    Expanded(
                      child: Align(
                        alignment: Alignment.center,
                        child: Text(l10n.checkOut, style: textTheme.titleLarge),
                      ),
                    ),
                    const Gap(Spacing.medium + Spacing.xxLarge),
                  ],
                ),
                const Gap(Spacing.small),
                Padding(
                  padding: const EdgeInsets.all(Spacing.medium),
                  child: Column(
                    children: List.generate(data.attendances?.length ?? 0, (index) {
                      return Padding(
                        padding: const EdgeInsets.only(bottom: Spacing.medium),
                        child: Row(
                          children: [
                            Expanded(
                              child: Align(
                                alignment: Alignment.centerLeft,
                                child: CommonCard(
                                  padding: const EdgeInsets.symmetric(vertical: Spacing.medium),
                                  child: Row(
                                    mainAxisAlignment: MainAxisAlignment.center,
                                    children: [
                                      SvgImageFromAsset.square(
                                        SvgIcons.icnArrowDownLeft,
                                        size: 18,
                                        color: StatusColor.of(context).success,
                                      ),
                                      const Gap(Spacing.xSmall),
                                      Text(
                                        data.attendances?[index].checkIn?.toLocalString('hh:mm a') ?? l10n.missing,
                                        style: textTheme.titleSmall?.copyWith(
                                          color: StatusColor.of(context).success,
                                          fontSize: 18,
                                        ),
                                      ),
                                      const Gap(Spacing.large),
                                      GestureDetector(
                                        onTap:
                                            () => updateAttendanceDialog(
                                              context: context,
                                              type: CheckTimeType.checkIn,
                                              addTimeValue:
                                                  data.attendances?[index].checkOut?.toLocalString('hh:mm a') ?? '',
                                              attendanceId: data.attendances?[index].id ?? '',
                                              dateController: TextEditingController(
                                                text: data.date?.toLocalString('yyyy-MM-dd') ?? '',
                                              ),
                                            ),
                                        child: Icon(Icons.edit, color: colorScheme.primary),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ),
                            const Gap(Spacing.large),
                            Expanded(
                              child: Align(
                                alignment: Alignment.centerLeft,
                                child: CommonCard(
                                  padding: const EdgeInsets.symmetric(vertical: Spacing.medium),
                                  child: Row(
                                    mainAxisAlignment: MainAxisAlignment.center,
                                    children: [
                                      SvgImageFromAsset.square(
                                        SvgIcons.icnArrowUpRight,
                                        size: 18,
                                        color: colorScheme.error,
                                      ),
                                      const Gap(Spacing.xSmall),
                                      Text(
                                        data.attendances?[index].checkOut?.toLocalString('hh:mm a') ?? l10n.missing,
                                        style: textTheme.titleSmall?.copyWith(color: colorScheme.error, fontSize: 18),
                                      ),
                                      const Gap(Spacing.large),
                                      GestureDetector(
                                        onTap:
                                            () => updateAttendanceDialog(
                                              context: context,
                                              type: CheckTimeType.checkOut,
                                              addTimeValue:
                                                  data.attendances?[index].checkIn?.toLocalString('hh:mm a') ?? '',
                                              attendanceId: data.attendances?[index].id ?? '',
                                              dateController: TextEditingController(
                                                text: data.date?.toLocalString('yyyy-MM-dd') ?? '',
                                              ),
                                            ),
                                        child: Icon(Icons.edit, color: colorScheme.primary),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                            ),
                            const Gap(Spacing.medium),
                            SizedBox(
                              width: 30,
                              height: 30,
                              child: GestureDetector(
                                onTap:
                                    () => onDeleteCheckInOutTime(
                                      context,
                                      onTap: () {
                                        context.pop();
                                        context.read<ViewAttendanceInfoBloc>().add(
                                          DeleteManualAttendance(id: data.attendances?[index].id ?? ''),
                                        );
                                      },
                                    ),
                                child: Icon(Icons.delete, color: colorScheme.error),
                              ),
                            ),
                          ],
                        ),
                      );
                    }),
                  ),
                ),
              ],
            ],
          ),
        );
      },
    );
  }
}

Future<void> onDeleteCheckInOutTime(BuildContext context, {required VoidCallback onTap}) async {
  final localizations = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        icon: LottieBuilder.asset(LottieFiles.delete, fit: BoxFit.cover),
        title: localizations.delete,
        description: localizations.areYouSureYouWantToDeleteTime,
        action: Row(
          spacing: Spacing.small,
          children: [
            Flexible(
              child: ElevatedButton(
                onPressed: () => context.pop(),
                style: ElevatedButtonSecondaryStyle(context),
                child: Text(localizations.cancel),
              ),
            ),
            Flexible(
              child: ElevatedButton(
                onPressed: onTap,
                style: ElevatedButtonPrimaryStyle(context),
                child: Text(localizations.delete),
              ),
            ),
          ],
        ),
      );
    },
  );
}

Future<bool> updateAttendanceDialog({
  required BuildContext context,
  int? index,
  required CheckTimeType type,
  required String attendanceId,
  required String addTimeValue,
  required TextEditingController dateController,
}) async {
  final l10n = context.localizations;
  TextEditingController timeController = TextEditingController(text: '');

  final result = await showDialog<bool>(
    context: context,
    builder: (_) {
      return CustomAlertDialog(
        title: '${l10n.edit} ${type == CheckTimeType.checkIn ? l10n.checkinTime : l10n.checkoutTime}',
        descriptionWidget: Padding(
          padding: const EdgeInsets.only(top: Spacing.small + 2),
          child: Column(
            spacing: Spacing.small,
            mainAxisSize: MainAxisSize.min,
            children: [
              /// date
              InputFieldDecoration(
                labelText: l10n.date,
                child: CommonTextField(
                  controller: dateController,
                  hintText: l10n.selectDate,
                  readOnly: true,
                  suffixIcon: const Icon(Icons.calendar_month),
                ),
              ),
              const Gap(Spacing.small),
              InputFieldDecoration(
                labelText: type == CheckTimeType.checkIn ? l10n.checkinTime : l10n.checkoutTime,
                child: CommonTextField(
                  controller: timeController,
                  readOnly: true,
                  onTap:
                      () => onPickTime(
                        context: context,
                        timeController: timeController,
                        type: type,
                        addTimeValue: addTimeValue,
                      ),
                  hintText: l10n.selectTime,
                  suffixIcon: const SvgImageFromAsset.square(SvgIcons.icnClock, size: 20),
                ),
              ),
            ],
          ),
        ),
        action: Row(
          spacing: Spacing.small,
          children: [
            Flexible(
              child: ElevatedButton(
                onPressed: () => context.pop(),
                style: ElevatedButtonSecondaryStyle(context),
                child: Text(context.localizations.cancel),
              ),
            ),
            Flexible(
              child: ElevatedButton(
                onPressed: () {
                  if (timeController.text.isNullOrEmpty) {
                    showErrorMessage(
                      context: context,
                      content: l10n.pleaseSelectTime(
                        type == CheckTimeType.checkIn
                            ? l10n.checkinTime.toLowerCase()
                            : l10n.checkoutTime.toLowerCase(),
                      ),
                    );
                    return;
                  }
                  context.pop();
                  context.read<ViewAttendanceInfoBloc>().add(
                    EditManualAttendance(
                      type: type == CheckTimeType.checkIn ? 1 : 2,
                      attendanceId: attendanceId,
                      date: dateController.text,
                      time: timeController.text.convertToHHmmFormat(
                        inputFormat: DateFormat('hh:mm a'),
                        outputFormat: DateFormat('HH:mm'),
                      ),
                    ),
                  );
                },
                style: ElevatedButtonPrimaryStyle(context),
                child: Text(l10n.update),
              ),
            ),
          ],
        ),
        descriptionTextAlign: AlignmentDirectional.center,
      );
    },
  );

  return result ?? false;
}

Future<void> onPickTime({
  required BuildContext context,
  required TextEditingController timeController,
  required CheckTimeType type,
  required String addTimeValue,
}) async {
  await onTimePickerOpen(context).then((value) {
    if (value == null) return;
    DateTime now = DateTime.now();
    if (type == CheckTimeType.checkOut) {
      final tempVal = addTimeValue.parseTimeOfDay;
      final tempVal2 = value;

      if (tempVal.hour > tempVal2.hour && context.mounted) {
        return showErrorMessage(context: context, content: AppLocalizations.of(context).checkOutLowerDes);
      }
    } else if (!addTimeValue.isNullOrEmpty) {
      final tempVal = value;
      final tempVal2 = addTimeValue.parseTimeOfDay;

      if (tempVal.hour > tempVal2.hour && context.mounted) {
        return showErrorMessage(context: context, content: AppLocalizations.of(context).checkInGreaterDes);
      }
    }

    DateTime timePickedDateTime = DateTime(now.year, now.month, now.day, value.hour, value.minute);
    timeController.text = DateFormat('hh:mm a').format(timePickedDateTime);
  });
}
