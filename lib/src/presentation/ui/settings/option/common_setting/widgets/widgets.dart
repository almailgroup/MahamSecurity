import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/common_input_field.dart';
import 'package:security_saas/src/presentation/ui/settings/option/common_setting/logic/common_setting_bloc.dart';
import 'package:security_saas/src/presentation/ui/settings/option/common_setting/logic/common_setting_event.dart';
import 'package:security_saas/src/presentation/ui/settings/option/common_setting/logic/common_setting_state.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

class AttendanceForm extends StatefulWidget {
  const AttendanceForm({super.key});

  @override
  State<AttendanceForm> createState() => _AttendanceFormState();
}

class _AttendanceFormState extends State<AttendanceForm> {
  late final TextEditingController _attendanceController;

  @override
  void initState() {
    // final state = context.read<CommonSettingBloc>().state;
    _attendanceController = TextEditingController();
    super.initState();
  }

  @override
  void dispose() {
    _attendanceController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;

    return BlocListener<CommonSettingBloc, CommonSettingState>(
      listenWhen: (prev, curr) => prev.attendanceDays != curr.attendanceDays,
      listener: (context, state) => _attendanceController.text = state.attendanceDays.value,
      child: AutofillGroup(
        child: Column(
          children: [
            InputFieldDecoration(
              labelText: localizations.attendanceDays,
              child: BlocSelector<CommonSettingBloc, CommonSettingState, ExtraInput>(
                selector: (state) => state.attendanceDays,
                builder: (context, attendanceDays) {
                  return CommonTextField(
                    controller: _attendanceController,
                    hintText: localizations.pleaseEnterAttendanceDays,
                    inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                    onChanged: (p0) => context.read<CommonSettingBloc>().add(AttendanceOnChangeEvent(p0)),
                    errorText: attendanceDays.getErrorMessage(context),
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

class UpdateAttendanceSettingArgs {
  final int? address;
  final String? type;

  const UpdateAttendanceSettingArgs({this.address, this.type});

  Map<String, dynamic> toMap() {
    return {'address': address, 'type': type};
  }

  factory UpdateAttendanceSettingArgs.fromMap(Map<String, dynamic> map) {
    return UpdateAttendanceSettingArgs(address: map['address'] as int?, type: map['type'] as String?);
  }
}
