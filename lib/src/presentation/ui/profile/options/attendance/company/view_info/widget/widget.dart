import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/view_info/logic/view_attendance_info_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/view_info/logic/view_attendance_info_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/view_info/logic/view_attendance_info_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/widget/attendance_map_dialog.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/security/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';

class AttendanceItemView extends StatelessWidget {
  const AttendanceItemView({super.key});

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final textTheme = context.textTheme;
    final colorScheme = context.colorScheme;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final commonRepo = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepo.getCompanyTimeZone();

    return BlocBuilder<ViewAttendanceInfoBloc, ViewAttendanceInfoState>(
      builder: (context, state) {
        AttendanceResponse? data = state.attendanceResponse;
        final attendanceStatus = AutoAttendanceStatus.values.firstWhereOrNull(
          (element) => element.type == data?.autoAttendanceStatus,
        );

        return Padding(
          padding: const EdgeInsets.all(Spacing.large),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              CommonCard(
                padding: PaddingValue.large,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          data?.date?.convertUtcToZone(timezone, 'MMM, dd') ?? '',
                          style: textTheme.titleLarge?.copyWith(color: colorScheme.primary),
                        ),
                        Row(
                          children: [
                            if (data != null && !data.attendances.isNullOrEmpty)
                              GestureDetector(
                                onTap: () => showAttendanceMapDialog(
                                  context,
                                  data.attendances,
                                  guardName: data.guard?.name ?? '',
                                ),
                                child: Padding(
                                  padding: const EdgeInsets.only(right: Spacing.small),
                                  child: SvgImageFromAsset.square(
                                    SvgIcons.icnLocation,
                                    color: colorScheme.primary,
                                    size: 24,
                                  ),
                                ),
                              ),
                            if (attendanceStatus != AutoAttendanceStatus.present ||
                                attendanceStatus != AutoAttendanceStatus.schedule) ...[
                              Container(
                                padding: const EdgeInsets.all(Spacing.small),
                                decoration: BoxDecoration(
                                  borderRadius: BorderRadius.circular(5),
                                  color: attendanceStatus?.color?.applyOpacity(0.2),
                                ),
                                child: Text(
                                  attendanceStatus?.value ?? '',
                                  style: textTheme.labelLarge?.copyWith(color: attendanceStatus?.color),
                                ),
                              ),
                            ],
                          ],
                        ),
                      ],
                    ),
                    Text(data?.guard?.name?.capitalize ?? '', style: textTheme.titleLarge),

                    if (!(data?.site?.name.isNullOrEmpty ?? true))
                      Text(data?.site?.name ?? '', style: textTheme.bodyLarge),

                    LinkText(
                      spans: [
                        TextSpan(
                          text: l10n.effectiveHours,
                          style: TextStyle(color: colorScheme.onSurface, fontSize: 16, letterSpacing: 0.5, height: 1.5),
                        ),
                        TextSpan(
                          text: ' ${formatHourMin(data?.effectiveMinutes)}',
                          style: TextStyle(color: colorScheme.onSurface, fontWeight: FontWeight.bold, fontSize: 16),
                        ),
                      ],
                    ),
                    LinkText(
                      spans: [
                        TextSpan(
                          text: l10n.grossHours,
                          style: TextStyle(color: colorScheme.onSurface, fontSize: 16, letterSpacing: 0.5, height: 1.5),
                        ),
                        TextSpan(
                          text: ' ${formatHourMin(data?.grossMinutes)}',
                          style: TextStyle(color: colorScheme.onSurface, fontWeight: FontWeight.bold, fontSize: 16),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
              const Gap(Spacing.xLarge),
              if (data != null && !data.attendances.isNullOrEmpty) ...[
                Row(
                  children: [
                    Expanded(
                      child: Align(
                        alignment: Alignment.center,
                        child: Text(l10n.checkIn, style: textTheme.titleLarge),
                      ),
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
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.all(Spacing.xSmall).copyWith(bottom: context.bottomPadding),
                    child: ListView(
                      shrinkWrap: true,
                      padding: EdgeInsets.zero,
                      children: List.generate(data.attendances?.length ?? 0, (index) {
                        return Padding(
                          padding: const EdgeInsets.only(bottom: Spacing.medium),
                          child: Row(
                            children: [
                              Expanded(
                                child: Align(
                                  alignment: Alignment.centerLeft,
                                  child: CommonCard(
                                    padding: const EdgeInsets.symmetric(
                                      vertical: Spacing.medium,
                                      horizontal: Spacing.small,
                                    ),
                                    child: Row(
                                      mainAxisAlignment: MainAxisAlignment.center,
                                      children: [
                                        SvgImageFromAsset.square(
                                          SvgIcons.icnArrowDownLeft,
                                          size: 15,
                                          color: StatusColor.of(context).success,
                                        ),
                                        const Gap(Spacing.xSmall),
                                        Text(
                                          data.attendances?[index].checkIn?.convertUtcToZone(timezone, 'hh:mm a') ??
                                              l10n.missing,
                                          style: textTheme.titleSmall?.copyWith(
                                            color: StatusColor.of(context).success,
                                            fontFeatures: [const FontFeature.tabularFigures()],
                                          ),
                                        ),
                                        if ({UserType.supervisor}.contains(userType)
                                            ? (rolePermissionList.contains(
                                                RolePermissionEnum.attendanceUpsertManual.key,
                                              ))
                                            : true) ...[
                                          const Gap(Spacing.small),
                                          Expanded(
                                            child: Align(
                                              alignment: Alignment.centerRight,
                                              child: GestureDetector(
                                                onTap: () => updateAttendanceDialog(
                                                  context: context,
                                                  type: CheckTimeType.checkIn,
                                                  addTimeValue:
                                                      data.attendances?[index].checkOut?.convertUtcToZone(
                                                        timezone,
                                                        'hh:mm a',
                                                      ) ??
                                                      '',
                                                  attendanceId: data.attendances?[index].id ?? '',
                                                  dateController: TextEditingController(
                                                    text: data.date?.convertUtcToZone(timezone, 'yyyy-MM-dd') ?? '',
                                                  ),
                                                  timezone: timezone,
                                                ),
                                                child: Icon(Icons.edit, color: colorScheme.primary, size: 18),
                                              ),
                                            ),
                                          ),
                                        ],
                                      ],
                                    ),
                                  ),
                                ),
                              ),
                              const Gap(Spacing.medium),
                              Expanded(
                                child: Align(
                                  alignment: Alignment.centerLeft,
                                  child: CommonCard(
                                    padding: const EdgeInsets.symmetric(
                                      vertical: Spacing.medium,
                                      horizontal: Spacing.small,
                                    ),
                                    child: Row(
                                      mainAxisAlignment: MainAxisAlignment.center,
                                      children: [
                                        SvgImageFromAsset.square(
                                          SvgIcons.icnArrowUpRight,
                                          size: 15,
                                          color: colorScheme.error,
                                        ),
                                        const Gap(Spacing.xSmall),
                                        Text(
                                          data.attendances?[index].checkOut?.convertUtcToZone(timezone, 'hh:mm a') ??
                                              l10n.missing,
                                          style: textTheme.titleSmall?.copyWith(
                                            color: colorScheme.error,
                                            fontFeatures: [const FontFeature.tabularFigures()],
                                          ),
                                        ),
                                        if ({UserType.supervisor}.contains(userType)
                                            ? (rolePermissionList.contains(
                                                RolePermissionEnum.attendanceUpsertManual.key,
                                              ))
                                            : true) ...[
                                          const Gap(Spacing.small),
                                          Expanded(
                                            child: Align(
                                              alignment: Alignment.centerRight,
                                              child: GestureDetector(
                                                onTap: () => updateAttendanceDialog(
                                                  context: context,
                                                  type: CheckTimeType.checkOut,
                                                  addTimeValue:
                                                      data.attendances?[index].checkIn?.convertUtcToZone(
                                                        timezone,
                                                        'hh:mm a',
                                                      ) ??
                                                      '',
                                                  attendanceId: data.attendances?[index].id ?? '',
                                                  dateController: TextEditingController(
                                                    text: data.date?.convertUtcToZone(timezone, 'yyyy-MM-dd') ?? '',
                                                  ),
                                                  timezone: timezone,
                                                ),
                                                child: Icon(Icons.edit, color: colorScheme.primary, size: 18),
                                              ),
                                            ),
                                          ),
                                        ],
                                      ],
                                    ),
                                  ),
                                ),
                              ),
                              if ({UserType.supervisor}.contains(userType)
                                  ? (rolePermissionList.contains(RolePermissionEnum.attendanceDelete.key))
                                  : true) ...[
                                const Gap(Spacing.medium),
                                InkWell(
                                  onTap: () => onDeleteCheckInOutTime(
                                    context,
                                    onTap: () {
                                      context.pop();
                                      context.read<ViewAttendanceInfoBloc>().add(
                                        DeleteManualAttendance(id: data.attendances?[index].id ?? ''),
                                      );
                                    },
                                  ),
                                  child: Container(
                                    width: 28,
                                    height: 28,
                                    decoration: BoxDecoration(
                                      shape: BoxShape.circle,
                                      color: colorScheme.error.applyOpacity(0.2),
                                    ),
                                    child: Icon(Icons.delete, color: colorScheme.error, size: 18),
                                  ),
                                ),
                              ],
                            ],
                          ),
                        );
                      }),
                    ),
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
        description: localizations.deleteDesc,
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
  required String timezone,
}) async {
  final l10n = context.localizations;
  TextEditingController timeController = TextEditingController(text: '');

  final result = await showDialog<bool>(
    context: context,
    builder: (_) {
      return CustomAlertDialog(
        title: '${l10n.edit} ${type == CheckTimeType.checkIn ? l10n.checkinTime : l10n.checkoutTime}',
        descriptionWidget: Padding(
          padding: const EdgeInsetsGeometry.only(top: Spacing.small + 2),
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
                  onTap: () {
                    onPickTime(
                      context: context,
                      timeController: timeController,
                      type: type,
                      addTimeValue: addTimeValue,
                      timezone: timezone,
                    );
                  },
                  hintText: l10n.selectTime,
                  suffixIcon: const SvgImageFromAsset.square(SvgIcons.icnShift, size: 20),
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
  required String timezone,
}) async {
  await onTimePickerOpen(context).then((value) {
    if (value == null) return;
    DateTime now = getTimezoneCurrentDate(timezone);
    if (type == CheckTimeType.checkOut) {
      final tempVal = addTimeValue.parseTimeOfDay;
      final tempVal2 = value;

      if ((tempVal.hour > tempVal2.hour || tempVal.minute > tempVal2.minute) && context.mounted) {
        return showErrorMessage(context: context, content: AppLocalizations.of(context).checkOutLowerDes);
      }
    } else if (!addTimeValue.isNullOrEmpty) {
      final tempVal = value;
      final tempVal2 = addTimeValue.parseTimeOfDay;

      if ((tempVal.hour > tempVal2.hour || tempVal.minute > tempVal2.minute) && context.mounted) {
        return showErrorMessage(context: context, content: AppLocalizations.of(context).checkInGreaterDes);
      }
    }

    DateTime timePickedDateTime = DateTime(now.year, now.month, now.day, value.hour, value.minute);
    timeController.text = DateFormat('hh:mm a').format(timePickedDateTime);
  });
}
