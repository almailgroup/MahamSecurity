import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/data/services/network/response/leave_setting.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/common_input_field.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/leave_setting/logic/leave_setting_bloc.dart';
import 'package:security_saas/src/presentation/ui/settings/option/leave_setting/logic/leave_setting_event.dart';
import 'package:security_saas/src/presentation/ui/settings/option/leave_setting/logic/leave_setting_state.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

class LeaveSettingForm extends StatefulWidget {
  final LeaveData? data;

  const LeaveSettingForm({super.key, this.data});

  @override
  State<LeaveSettingForm> createState() => _LeaveSettingFormState();
}

class _LeaveSettingFormState extends State<LeaveSettingForm> {
  late final TextEditingController _annualPaidLeaveDayController;
  late final TextEditingController _annualUnpaidLeaveDayController;
  late final TextEditingController _annualCompOffLeaveDayController;
  late final TextEditingController _annualFloaterLeaveDayController;

  late final FocusNode _annualPaidLeaveDayFocusNode;
  late final FocusNode _annualUnpaidLeaveDayFocusNode;
  late final FocusNode _annualCompOffLeaveDayFocusNode;
  late final FocusNode _annualFloaterLeaveDayFocusNode;

  @override
  void initState() {
    _annualPaidLeaveDayController = TextEditingController();
    _annualUnpaidLeaveDayController = TextEditingController();
    _annualCompOffLeaveDayController = TextEditingController();
    _annualFloaterLeaveDayController = TextEditingController();
    setData();

    _annualPaidLeaveDayFocusNode = FocusNode();
    _annualUnpaidLeaveDayFocusNode = FocusNode();
    _annualCompOffLeaveDayFocusNode = FocusNode();
    _annualFloaterLeaveDayFocusNode = FocusNode();
    super.initState();
  }

  Future<void> setData() async {
    final bloc = context.read<LeaveSettingBloc>();
    LeaveData? data = await bloc.onGetData();

    if (!mounted) return; // If not mounted, do nothing further

    if (data != null) {
      _annualPaidLeaveDayController.text = data.allowed?.annualPaidLeave != null ? (data.allowed?.annualPaidLeave).toRound.toString() : '';
      _annualUnpaidLeaveDayController.text = '';
      _annualCompOffLeaveDayController.text =
          data.allowed?.annualCompOffsLeave != null ? (data.allowed?.annualCompOffsLeave).toRound.toString() : '';
      _annualFloaterLeaveDayController.text =
          data.allowed?.annualFloaterLeave != null ? (data.allowed?.annualFloaterLeave).toRound.toString() : '';

      if (data.allowed?.annualPaidLeave != null) bloc.add(OnAnnualPaidLeaveChanged(_annualPaidLeaveDayController.text));
      if (data.allowed?.annualCompOffsLeave != null) {
        bloc.add(OnAnnualCompOffLeaveChanged(_annualCompOffLeaveDayController.text));
      }
      if (data.allowed?.annualFloaterLeave != null) bloc.add(OnAnnualFloaterLeaveChanged(_annualFloaterLeaveDayController.text));
    }
  }

  @override
  void dispose() {
    _annualPaidLeaveDayController.dispose();
    _annualUnpaidLeaveDayController.dispose();
    _annualCompOffLeaveDayController.dispose();
    _annualFloaterLeaveDayController.dispose();

    _annualPaidLeaveDayFocusNode.dispose();
    _annualUnpaidLeaveDayFocusNode.dispose();
    _annualCompOffLeaveDayFocusNode.dispose();
    _annualFloaterLeaveDayFocusNode.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    return AutofillGroup(
      child: Column(
        children: [
          BlocSelector<LeaveSettingBloc, LeaveSettingState, LeaveInput>(
            selector: (state) => state.annualPaidLeaveDay,
            builder: (context, description) {
              return CommonTextField(
                controller: _annualPaidLeaveDayController,
                hintText: l10n.pleaseEnterLeaveDay,
                inputFieldLabel: l10n.annualPaidLeaveDay,
                onChanged: (value) => context.read<LeaveSettingBloc>().add(OnAnnualPaidLeaveChanged(value)),
                errorText: description.displayError?.getErrorMessage(context),
                keyboardType: TextInputType.number,
                focusNode: _annualPaidLeaveDayFocusNode,
                onEditingComplete: () => _annualCompOffLeaveDayFocusNode.requestFocus(),
              );
            },
          ),
          const Gap(Spacing.medium),
          BlocSelector<LeaveSettingBloc, LeaveSettingState, LeaveInput>(
            selector: (state) => state.annualCompOffLeaveDay,
            builder: (context, description) {
              return CommonTextField(
                controller: _annualCompOffLeaveDayController,
                hintText: l10n.pleaseEnterLeaveDay,
                inputFieldLabel: l10n.annualCompensationOffLeaveDay,
                onChanged: (value) => context.read<LeaveSettingBloc>().add(OnAnnualCompOffLeaveChanged(value)),
                errorText: description.displayError?.getErrorMessage(context),
                keyboardType: TextInputType.number,
                focusNode: _annualCompOffLeaveDayFocusNode,
                onEditingComplete: () => _annualFloaterLeaveDayFocusNode.requestFocus(),
              );
            },
          ),
          const Gap(Spacing.medium),
          BlocSelector<LeaveSettingBloc, LeaveSettingState, LeaveInput>(
            selector: (state) => state.annualFloaterLeaveDay,
            builder: (context, description) {
              return CommonTextField(
                controller: _annualFloaterLeaveDayController,
                hintText: l10n.pleaseEnterLeaveDay,
                inputFieldLabel: l10n.annualFloaterLeaveDay,
                onChanged: (value) => context.read<LeaveSettingBloc>().add(OnAnnualFloaterLeaveChanged(value)),
                errorText: description.displayError?.getErrorMessage(context),
                keyboardType: TextInputType.number,
                textInputAction: TextInputAction.done,
                focusNode: _annualFloaterLeaveDayFocusNode,
              );
            },
          ),
          const Gap(Spacing.medium),
        ],
      ),
    );
  }
}
