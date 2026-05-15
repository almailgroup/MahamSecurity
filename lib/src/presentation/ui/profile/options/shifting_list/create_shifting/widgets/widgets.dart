import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/shifting_list/create_shifting/logic/create_shifting_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/shifting_list/create_shifting/logic/create_shifting_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/shifting_list/create_shifting/logic/create_shifting_state.dart';
import 'package:security_saas/src/utils/enum.dart';

Future<TimeOfDay?> onTimePickerOpen(BuildContext context) async {
  LocalStorageService pref = DependencyHelper.instance<LocalStorageService>();
  final TimeOfDay now = TimeOfDay.now();
  return await showTimePicker(
    context: context,
    initialTime: now,
    initialEntryMode: TimePickerEntryMode.dialOnly,
    builder: (context, child) {
      return MediaQuery(
        data: MediaQuery.of(context).copyWith(alwaysUse24HourFormat: false),
        child: Theme(
          data: pref.themeMode == ThemeMode.light
              ? ThemeData.light(useMaterial3: false).copyWith(
                  primaryColor: Colors.blueAccent,
                  colorScheme: ColorScheme.light(primary: context.colorScheme.primary),
                  textButtonTheme: TextButtonThemeData(
                    style: TextButton.styleFrom(foregroundColor: context.colorScheme.primary),
                  ),
                  timePickerTheme: TimePickerThemeData(
                    dialBackgroundColor: context.colorScheme.primary.applyOpacity(0.1),
                  ),
                )
              : ThemeData.dark(useMaterial3: false).copyWith(
                  primaryColor: Colors.blueAccent,
                  colorScheme: ColorScheme.dark(primary: context.colorScheme.primary),
                  textButtonTheme: TextButtonThemeData(
                    style: TextButton.styleFrom(foregroundColor: context.colorScheme.primary),
                  ),
                  timePickerTheme: TimePickerThemeData(
                    dialBackgroundColor: context.colorScheme.primary.applyOpacity(0.1),
                  ),
                ),
          child: child!,
        ),
      );
    },
  );
}

class CreateShiftingForm extends StatefulWidget {
  final String? fromTime;
  final String? toTime;

  const CreateShiftingForm({super.key, required this.toTime, required this.fromTime});

  @override
  State<CreateShiftingForm> createState() => _CreateShiftingFormState();
}

class _CreateShiftingFormState extends State<CreateShiftingForm> {
  late TextEditingController _fromTimeController;
  late TextEditingController _toTimeController;

  @override
  void dispose() {
    _fromTimeController.dispose();
    _toTimeController.dispose();
    super.dispose();
  }

  @override
  void initState() {
    _fromTimeController = TextEditingController(text: widget.fromTime);
    _toTimeController = TextEditingController(text: widget.toTime);
    super.initState();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;

    return ListView(
      padding: PaddingValue.large,
      children: [
        BlocSelector<
          CreateShiftingBloc,
          CreateShiftingState,
          ({String? selectShiftingType, List<String> shiftingTypeList})
        >(
          selector: (state) => (selectShiftingType: state.selectShiftingType, shiftingTypeList: state.shiftingTypeList),
          builder: (context, state) {
            return CustomDropDown(
              key: ValueKey(state.shiftingTypeList.length),
              labelText: l10n.dutyType,
              items: state.shiftingTypeList,
              dropDownPadding: false,
              value: state.selectShiftingType,
              onChanged: (value) {
                context.read<CreateShiftingBloc>().add(
                  ChangeDropdownValue(type: value, shiftingDropdownType: ShiftingDropdownType.duty),
                );
              },
              hintText: l10n.selectDutyType,
            );
          },
        ),
        const Gap(Spacing.medium),
        BlocSelector<
          CreateShiftingBloc,
          CreateShiftingState,
          ({SiteData? selectSite, List<SiteData> sitesList, CreateShiftingType createShiftingType, String? siteId})
        >(
          selector: (state) => (
            selectSite: state.selectSite,
            sitesList: state.sitesList,
            createShiftingType: state.createShiftingType,
            siteId: state.siteId,
          ),
          builder: (context, state) {
            return CustomDropDown(
              key: ValueKey(state.sitesList.length),
              labelText: l10n.site,
              items: state.sitesList
                  .where((e) => e.isActive == ActiveStatus.active.value)
                  .map((e) => (e.name ?? ''))
                  .toList(),
              value: state.selectSite?.name,
              dropDownPadding: false,
              isReadOnly: state.createShiftingType == CreateShiftingType.edit
                  ? !state.sitesList.where((e) => e.id == state.siteId).toList().isNullOrEmpty
                  : false,
              onChanged: (value) {
                SiteData data = state.sitesList.firstWhere(
                  (e) => (e.name == value && e.isActive == ActiveStatus.active.value),
                );
                context.read<CreateShiftingBloc>().add(
                  ChangeDropdownValue(type: data, shiftingDropdownType: ShiftingDropdownType.site),
                );
              },
              hintText: l10n.selectSite,
            );
          },
        ),
        const Gap(Spacing.medium),
        IntrinsicHeight(
          child: BlocSelector<CreateShiftingBloc, CreateShiftingState, ({String? fromTime, String? toTime})>(
            selector: (state) => (fromTime: state.fromTime, toTime: state.toTime),
            builder: (context, state) {
              return Row(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Expanded(
                    child: InputFieldDecoration(
                      labelText: l10n.fromTime,
                      child: CommonTextField(
                        constraints: const BoxConstraints(minHeight: 55),
                        controller: _fromTimeController,
                        readOnly: true,
                        onTap: () => _onPickTime(
                          context: context,
                          timeController: _fromTimeController,
                          type: TimeType.from,
                          l10n: l10n,
                        ),
                        hintText: l10n.fromTime,
                        suffixIcon: SvgImageFromAsset.square(
                          SvgIcons.icnShift,
                          size: 20,
                          color: context.colorScheme.onSurface,
                        ),
                      ),
                    ),
                  ),
                  const Gap(Spacing.medium),
                  Expanded(
                    child: IgnorePointer(
                      ignoring: state.fromTime.isNullOrEmpty,
                      child: InputFieldDecoration(
                        labelText: l10n.toTime,

                        child: CommonTextField(
                          controller: _toTimeController,
                          readOnly: true,
                          suffixIcon: SvgImageFromAsset.square(
                            SvgIcons.icnShift,
                            size: 20,
                            color: context.colorScheme.onSurface,
                          ),
                          onTap: () => _onPickTime(
                            context: context,
                            timeController: _toTimeController,
                            type: TimeType.to,
                            l10n: l10n,
                          ),
                          hintText: l10n.toTime,
                        ),
                      ),
                    ),
                  ),
                ],
              );
            },
          ),
        ),
      ],
    );
  }

  Future<void> _onPickTime({
    required BuildContext context,
    required TextEditingController timeController,
    required TimeType type,
    required AppLocalizations l10n,
  }) async {
    final picked = await onTimePickerOpen(context);
    if (picked == null) return;
    final commonRepo = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepo.getCompanyTimeZone();
    DateTime now = getTimezoneCurrentDate(timezone);
    final pickedDateTime = DateTime(now.year, now.month, now.day, picked.hour, picked.minute);

    String? otherTimeText;
    if (type == TimeType.from) {
      otherTimeText = _toTimeController.text;
    } else {
      otherTimeText = _fromTimeController.text;
    }

    if (otherTimeText.isNotEmpty && context.mounted) {
      try {
        final otherTime = DateFormat('h:mm a', 'en_US').parse(otherTimeText);
        final otherDateTime = DateTime(now.year, now.month, now.day, otherTime.hour, otherTime.minute);

        final isSame = pickedDateTime.isAtSameMomentAs(otherDateTime);
        // final isFrom = type == TimeType.from;

        if (isSame) {
          _showError(context, l10n.fromAndToTimeCannotBeTheSame);
          return;
        }
        // if (!isFrom && pickedDateTime.isBefore(otherDateTime)) {
        //   _showError(context, l10n.toTimeMustBeLaterThanFromTime);
        //   return;
        // }
        if (type == TimeType.from) {
          _toTimeController.clear();
        }
      } catch (e) {
        _showError(context, e.toString());
      }
    }

    timeController.text = DateFormat('h:mm a', 'en_US').format(pickedDateTime);

    if (context.mounted) {
      context.read<CreateShiftingBloc>().add(ChangeTime(value: timeController.text, type: type));
    }
  }

  void _showError(BuildContext context, String message) {
    showErrorMessage(context: context, content: message);
  }
}
