import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/common_drop_down.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

import 'logic/create_shifting_bloc.dart';
import 'logic/create_shifting_event.dart';
import 'logic/create_shifting_state.dart';

enum TimeType { from, to }

class CreateShiftingArgs {
  final String? selectShiftingType;
  final String? fromTime;
  final String? toTime;

  const CreateShiftingArgs({this.selectShiftingType, this.fromTime, this.toTime});

  Map<String, dynamic> toMap() {
    return {'selectShiftingType': selectShiftingType, 'fromTime': fromTime, 'toTime': toTime};
  }

  factory CreateShiftingArgs.fromMap(Map<String, dynamic> map) {
    return CreateShiftingArgs(
      selectShiftingType: map['selectShiftingType'] as String?,
      fromTime: map['fromTime'] as String?,
      toTime: map['toTime'] as String?,
    );
  }
}

class CreateShiftingScreen extends StatelessWidget {
  final CreateShiftingArgs? args;

  const CreateShiftingScreen({super.key, this.args});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => CreateShiftingBloc(args: args)..add(SetCreateShiftingList()),
      child: const _CreateShiftingScreen(),
    );
  }
}

class _CreateShiftingScreen extends StatefulWidget {
  const _CreateShiftingScreen();

  @override
  State<_CreateShiftingScreen> createState() => _CreateShiftingScreenState();
}

class _CreateShiftingScreenState extends State<_CreateShiftingScreen> {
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
    final state = context.read<CreateShiftingBloc>().state;
    _fromTimeController = TextEditingController(text: state.fromTime);
    _toTimeController = TextEditingController(text: state.toTime);
    super.initState();
  }

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final theme = context.textTheme;
    final l10n = context.localizations;
    return Scaffold(
      appBar: CustomAppBar(title: l10n.createShifting),
      body: SafeArea(
        child: ListView(
          padding: PaddingValue.large,
          children: [
            InputFieldDecoration(
              labelText: l10n.dutyType,
              child: BlocSelector<
                CreateShiftingBloc,
                CreateShiftingState,
                ({String? selectShiftingType, List<String> shiftingTypeList})
              >(
                selector:
                    (state) => (selectShiftingType: state.selectShiftingType, shiftingTypeList: state.shiftingTypeList),
                builder: (context, state) {
                  return CustomDropDown(
                    items: state.shiftingTypeList,
                    value: state.selectShiftingType,
                    onChanged: (value) => context.read<CreateShiftingBloc>().add(ChangeShiftingType(type: value)),
                    hintText: l10n.selectDutyType,
                  );
                },
              ),
            ),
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
                            controller: _fromTimeController,
                            readOnly: true,
                            onTap:
                                () => _onPickTime(
                                  context: context,
                                  timeController: _fromTimeController,
                                  type: TimeType.from,
                                ),
                          ),
                        ),
                      ),
                      const Gap(Spacing.small),
                      Expanded(
                        child: IgnorePointer(
                          ignoring: state.fromTime.isNullOrEmpty,
                          child: InputFieldDecoration(
                            labelText: l10n.toTime,
                            child: CommonTextField(
                              controller: _toTimeController,
                              readOnly: true,
                              onTap:
                                  () => _onPickTime(
                                    context: context,
                                    timeController: _toTimeController,
                                    type: TimeType.to,
                                  ),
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
        ),
      ),
    );
  }
}

Future<void> _onPickTime({
  required BuildContext context,
  required TextEditingController timeController,
  required TimeType type,
}) async {
  await onTimePickerOpen(context).then((value) {
    if (value == null) return;
    DateTime now = DateTime.now();
    DateTime timePickedDateTime = DateTime(now.year, now.month, now.day, value.hour, value.minute);
    timeController.text = DateFormat('h:mm a').format(timePickedDateTime);
    if (context.mounted) {
      context.read<CreateShiftingBloc>().add(ChangeTime(value: timeController.text, type: type));
    }
  });
}
