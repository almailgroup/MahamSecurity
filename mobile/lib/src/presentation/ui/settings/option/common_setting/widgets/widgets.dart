// ignore_for_file: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/common_setting/logic/common_setting_bloc.dart';
import 'package:security_saas/src/presentation/ui/settings/option/common_setting/logic/common_setting_event.dart';
import 'package:security_saas/src/presentation/ui/settings/option/common_setting/logic/common_setting_state.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

class AttendanceForm extends StatefulWidget {
  const AttendanceForm({super.key, this.readOnly = false});

  final bool readOnly;

  @override
  State<AttendanceForm> createState() => _AttendanceFormState();
}

class _AttendanceFormState extends State<AttendanceForm> {
  late final TextEditingController _lateCheckInController;
  late final TextEditingController _earlyCheckInAllowanceController;
  late final TextEditingController _earlyCheckOutController;
  late final TextEditingController _profileUpdateThresholdController;
  late final TextEditingController _accountDeleteThresholdController;
  late final TextEditingController _leaveEscalationThresholdController;
  late final TextEditingController _attendanceApprovalEscalationThresholdController;
  late final TextEditingController _supportTicketReminderController;
  late final TextEditingController _supportTicketEscalationController;
  late final TextEditingController _complaintReminderController;
  late final TextEditingController _complaintEscalationController;
  late final TextEditingController _pendingLeaveReminderController;
  late final TextEditingController _incidentReminderController;
  late final TextEditingController _incidentEscalationController;
  late final TextEditingController _guardOneTimeTaskReminderController;
  late final TextEditingController _guardDailyTaskReminderController;
  late final TextEditingController _guardWeeklyTaskReminderController;
  late final TextEditingController _siteOneTimeTaskReminderController;
  late final TextEditingController _siteDailyTaskReminderController;
  late final TextEditingController _siteWeeklyTaskReminderController;

  late final FocusNode _lateCheckInFocusNode;
  late final FocusNode _earlyCheckInAllowanceFocusNode;
  late final FocusNode _earlyCheckOutFocusNode;
  late final FocusNode _profileUpdateThresholdFocusNode;
  late final FocusNode _accountDeleteThresholdFocusNode;
  late final FocusNode _leaveEscalationThresholdFocusNode;
  late final FocusNode _attendanceApprovalEscalationThresholdFocusNode;
  late final FocusNode _supportTicketReminderFocusNode;
  late final FocusNode _supportTicketEscalationFocusNode;
  late final FocusNode _complaintReminderFocusNode;
  late final FocusNode _complaintEscalationFocusNode;
  late final FocusNode _pendingLeaveReminderFocusNode;
  late final FocusNode _incidentReminderFocusNode;
  late final FocusNode _incidentEscalationFocusNode;
  late final FocusNode _guardOneTimeTaskReminderFocusNode;
  late final FocusNode _guardDailyTaskReminderFocusNode;
  late final FocusNode _guardWeeklyTaskReminderFocusNode;
  late final FocusNode _siteOneTimeTaskReminderFocusNode;
  late final FocusNode _siteDailyTaskReminderFocusNode;
  late final FocusNode _siteWeeklyTaskReminderFocusNode;

  void _focusNext(FocusNode focusNode) => focusNode.requestFocus();

  @override
  void initState() {
    _lateCheckInController = TextEditingController();
    _earlyCheckInAllowanceController = TextEditingController();
    _earlyCheckOutController = TextEditingController();
    _profileUpdateThresholdController = TextEditingController();
    _accountDeleteThresholdController = TextEditingController();
    _leaveEscalationThresholdController = TextEditingController();
    _attendanceApprovalEscalationThresholdController = TextEditingController();
    _supportTicketReminderController = TextEditingController();
    _supportTicketEscalationController = TextEditingController();
    _complaintReminderController = TextEditingController();
    _complaintEscalationController = TextEditingController();
    _pendingLeaveReminderController = TextEditingController();
    _incidentReminderController = TextEditingController();
    _incidentEscalationController = TextEditingController();
    _guardOneTimeTaskReminderController = TextEditingController();
    _guardDailyTaskReminderController = TextEditingController();
    _guardWeeklyTaskReminderController = TextEditingController();
    _siteOneTimeTaskReminderController = TextEditingController();
    _siteDailyTaskReminderController = TextEditingController();
    _siteWeeklyTaskReminderController = TextEditingController();
    _lateCheckInFocusNode = FocusNode();
    _earlyCheckInAllowanceFocusNode = FocusNode();
    _earlyCheckOutFocusNode = FocusNode();
    _profileUpdateThresholdFocusNode = FocusNode();
    _accountDeleteThresholdFocusNode = FocusNode();
    _leaveEscalationThresholdFocusNode = FocusNode();
    _attendanceApprovalEscalationThresholdFocusNode = FocusNode();
    _supportTicketReminderFocusNode = FocusNode();
    _supportTicketEscalationFocusNode = FocusNode();
    _complaintReminderFocusNode = FocusNode();
    _complaintEscalationFocusNode = FocusNode();
    _pendingLeaveReminderFocusNode = FocusNode();
    _incidentReminderFocusNode = FocusNode();
    _incidentEscalationFocusNode = FocusNode();
    _guardOneTimeTaskReminderFocusNode = FocusNode();
    _guardDailyTaskReminderFocusNode = FocusNode();
    _guardWeeklyTaskReminderFocusNode = FocusNode();
    _siteOneTimeTaskReminderFocusNode = FocusNode();
    _siteDailyTaskReminderFocusNode = FocusNode();
    _siteWeeklyTaskReminderFocusNode = FocusNode();
    super.initState();
  }

  @override
  void dispose() {
    _lateCheckInController.dispose();
    _earlyCheckInAllowanceController.dispose();
    _earlyCheckOutController.dispose();
    _profileUpdateThresholdController.dispose();
    _accountDeleteThresholdController.dispose();
    _leaveEscalationThresholdController.dispose();
    _attendanceApprovalEscalationThresholdController.dispose();
    _supportTicketReminderController.dispose();
    _supportTicketEscalationController.dispose();
    _complaintReminderController.dispose();
    _complaintEscalationController.dispose();
    _pendingLeaveReminderController.dispose();
    _incidentReminderController.dispose();
    _incidentEscalationController.dispose();
    _guardOneTimeTaskReminderController.dispose();
    _guardDailyTaskReminderController.dispose();
    _guardWeeklyTaskReminderController.dispose();
    _siteOneTimeTaskReminderController.dispose();
    _siteDailyTaskReminderController.dispose();
    _siteWeeklyTaskReminderController.dispose();
    _lateCheckInFocusNode.dispose();
    _earlyCheckInAllowanceFocusNode.dispose();
    _earlyCheckOutFocusNode.dispose();
    _profileUpdateThresholdFocusNode.dispose();
    _accountDeleteThresholdFocusNode.dispose();
    _leaveEscalationThresholdFocusNode.dispose();
    _attendanceApprovalEscalationThresholdFocusNode.dispose();
    _supportTicketReminderFocusNode.dispose();
    _supportTicketEscalationFocusNode.dispose();
    _complaintReminderFocusNode.dispose();
    _complaintEscalationFocusNode.dispose();
    _pendingLeaveReminderFocusNode.dispose();
    _incidentReminderFocusNode.dispose();
    _incidentEscalationFocusNode.dispose();
    _guardOneTimeTaskReminderFocusNode.dispose();
    _guardDailyTaskReminderFocusNode.dispose();
    _guardWeeklyTaskReminderFocusNode.dispose();
    _siteOneTimeTaskReminderFocusNode.dispose();
    _siteDailyTaskReminderFocusNode.dispose();
    _siteWeeklyTaskReminderFocusNode.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final theme = Theme.of(context);
    final readOnly = widget.readOnly;

    return BlocListener<CommonSettingBloc, CommonSettingState>(
      listenWhen: (prev, curr) =>
          prev.lateCheckInTime != curr.lateCheckInTime ||
          prev.earlyCheckInAllowance != curr.earlyCheckInAllowance ||
          prev.earlyCheckOutTime != curr.earlyCheckOutTime ||
          prev.profileUpdateThreshold != curr.profileUpdateThreshold ||
          prev.accountDeleteThreshold != curr.accountDeleteThreshold ||
          prev.leaveEscalationThreshold != curr.leaveEscalationThreshold ||
          prev.attendanceApprovalEscalationThreshold != curr.attendanceApprovalEscalationThreshold ||
          prev.supportTicketReminder != curr.supportTicketReminder ||
          prev.supportTicketEscalation != curr.supportTicketEscalation ||
          prev.complaintReminderMinutes != curr.complaintReminderMinutes ||
          prev.complaintEscalationMinutes != curr.complaintEscalationMinutes ||
          prev.pendingLeaveReminderMinutes != curr.pendingLeaveReminderMinutes ||
          prev.incidentReminderMinutes != curr.incidentReminderMinutes ||
          prev.incidentAutoUnassignMinutes != curr.incidentAutoUnassignMinutes ||
          prev.guardOneTimeTaskReminderMinutes != curr.guardOneTimeTaskReminderMinutes ||
          prev.guardDailyTaskReminderMinutes != curr.guardDailyTaskReminderMinutes ||
          prev.guardWeeklyTaskReminderMinutes != curr.guardWeeklyTaskReminderMinutes ||
          prev.siteOneTimeTaskReminderMinutes != curr.siteOneTimeTaskReminderMinutes ||
          prev.siteDailyTaskReminderMinutes != curr.siteDailyTaskReminderMinutes ||
          prev.siteWeeklyTaskReminderMinutes != curr.siteWeeklyTaskReminderMinutes,
      listener: (context, state) {
        if (_lateCheckInController.text != state.lateCheckInTime.value) {
          _lateCheckInController.text = state.lateCheckInTime.value;
        }
        if (_earlyCheckInAllowanceController.text != state.earlyCheckInAllowance.value) {
          _earlyCheckInAllowanceController.text = state.earlyCheckInAllowance.value;
        }
        if (_earlyCheckOutController.text != state.earlyCheckOutTime.value) {
          _earlyCheckOutController.text = state.earlyCheckOutTime.value;
        }
        if (_profileUpdateThresholdController.text != state.profileUpdateThreshold.value) {
          _profileUpdateThresholdController.text = state.profileUpdateThreshold.value;
        }
        if (_accountDeleteThresholdController.text != state.accountDeleteThreshold.value) {
          _accountDeleteThresholdController.text = state.accountDeleteThreshold.value;
        }
        if (_leaveEscalationThresholdController.text != state.leaveEscalationThreshold.value) {
          _leaveEscalationThresholdController.text = state.leaveEscalationThreshold.value;
        }
        if (_attendanceApprovalEscalationThresholdController.text != state.attendanceApprovalEscalationThreshold.value) {
          _attendanceApprovalEscalationThresholdController.text = state.attendanceApprovalEscalationThreshold.value;
        }
        if (_supportTicketReminderController.text != state.supportTicketReminder.value) {
          _supportTicketReminderController.text = state.supportTicketReminder.value;
        }
        if (_supportTicketEscalationController.text != state.supportTicketEscalation.value) {
          _supportTicketEscalationController.text = state.supportTicketEscalation.value;
        }
        if (_complaintReminderController.text != state.complaintReminderMinutes.value) {
          _complaintReminderController.text = state.complaintReminderMinutes.value;
        }
        if (_complaintEscalationController.text != state.complaintEscalationMinutes.value) {
          _complaintEscalationController.text = state.complaintEscalationMinutes.value;
        }
        if (_pendingLeaveReminderController.text != state.pendingLeaveReminderMinutes.value) {
          _pendingLeaveReminderController.text = state.pendingLeaveReminderMinutes.value;
        }
        if (_incidentReminderController.text != state.incidentReminderMinutes.value) {
          _incidentReminderController.text = state.incidentReminderMinutes.value;
        }
        if (_incidentEscalationController.text != state.incidentAutoUnassignMinutes.value) {
          _incidentEscalationController.text = state.incidentAutoUnassignMinutes.value;
        }
        if (_guardOneTimeTaskReminderController.text != state.guardOneTimeTaskReminderMinutes.value) {
          _guardOneTimeTaskReminderController.text = state.guardOneTimeTaskReminderMinutes.value;
        }
        if (_guardDailyTaskReminderController.text != state.guardDailyTaskReminderMinutes.value) {
          _guardDailyTaskReminderController.text = state.guardDailyTaskReminderMinutes.value;
        }
        if (_guardWeeklyTaskReminderController.text != state.guardWeeklyTaskReminderMinutes.value) {
          _guardWeeklyTaskReminderController.text = state.guardWeeklyTaskReminderMinutes.value;
        }
        if (_siteOneTimeTaskReminderController.text != state.siteOneTimeTaskReminderMinutes.value) {
          _siteOneTimeTaskReminderController.text = state.siteOneTimeTaskReminderMinutes.value;
        }
        if (_siteDailyTaskReminderController.text != state.siteDailyTaskReminderMinutes.value) {
          _siteDailyTaskReminderController.text = state.siteDailyTaskReminderMinutes.value;
        }
        if (_siteWeeklyTaskReminderController.text != state.siteWeeklyTaskReminderMinutes.value) {
          _siteWeeklyTaskReminderController.text = state.siteWeeklyTaskReminderMinutes.value;
        }
      },
      child: AutofillGroup(
        child: Column(
          children: [
            /*InputFieldDecoration(
              labelText: localizations.lateCheckInTime,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  BlocSelector<CommonSettingBloc, CommonSettingState, ExtraInput>(
                    selector: (state) => state.lateCheckInTime,
                    builder: (context, lateCheckInTime) {
                      return CommonTextField(
                        controller: _lateCheckInController,
                        focusNode: _lateCheckInFocusNode,
                        keyboardType: TextInputType.number,
                        inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                        onChanged: (p0) => context.read<CommonSettingBloc>().add(LateCheckInOnChangeEvent(p0)),
                        onEditingComplete: () => _focusNext(_earlyCheckInAllowanceFocusNode),
                        onFieldSubmitted: (_) => _focusNext(_earlyCheckInAllowanceFocusNode),
                        errorText: lateCheckInTime.getErrorMessage(context),
                      );
                    },
                  ),
                  const Gap(Spacing.small),
                  Text(
                    localizations.lateCheckInDesc,
                    style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                  ),
                ],
              ),
            ),
            const Gap(Spacing.normal),*/
            InputFieldDecoration(
              labelText: localizations.earlyCheckInAllowance,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  BlocSelector<CommonSettingBloc, CommonSettingState, ExtraInput>(
                    selector: (state) => state.earlyCheckInAllowance,
                    builder: (context, earlyCheckInAllowance) {
                      return CommonTextField(
                        controller: _earlyCheckInAllowanceController,
                        focusNode: _earlyCheckInAllowanceFocusNode,
                        keyboardType: TextInputType.number,
                        inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                        onChanged: (p0) =>
                            context.read<CommonSettingBloc>().add(EarlyCheckInAllowanceOnChangeEvent(p0)),
                        onEditingComplete: () => _focusNext(_earlyCheckOutFocusNode),
                        onFieldSubmitted: (_) => _focusNext(_earlyCheckOutFocusNode),
                        readOnly: readOnly,
                        errorText: readOnly ? null : earlyCheckInAllowance.getErrorMessage(context),
                      );
                    },
                  ),
                  const Gap(Spacing.small),
                  Text(
                    localizations.earlyCheckInAllowanceDesc,
                    style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                  ),
                ],
              ),
            ),
            const Gap(Spacing.normal),
            /*InputFieldDecoration(
              labelText: localizations.earlyCheckOutTime,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  BlocSelector<CommonSettingBloc, CommonSettingState, ExtraInput>(
                    selector: (state) => state.earlyCheckOutTime,
                    builder: (context, earlyCheckOutTime) {
                      return CommonTextField(
                        controller: _earlyCheckOutController,
                        focusNode: _earlyCheckOutFocusNode,
                        keyboardType: TextInputType.number,
                        inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                        onChanged: (p0) => context.read<CommonSettingBloc>().add(EarlyCheckOutOnChangeEvent(p0)),
                        onEditingComplete: () => _focusNext(_profileUpdateThresholdFocusNode),
                        onFieldSubmitted: (_) => _focusNext(_profileUpdateThresholdFocusNode),
                        errorText: earlyCheckOutTime.getErrorMessage(context),
                      );
                    },
                  ),
                  const Gap(Spacing.small),
                  Text(
                    localizations.earlyCheckOutDesc,
                    style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                  ),
                ],
              ),
            ),
            const Gap(Spacing.normal),*/
            InputFieldDecoration(
              labelText: localizations.profileUpdateThreshold,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  BlocSelector<CommonSettingBloc, CommonSettingState, ExtraInput>(
                    selector: (state) => state.profileUpdateThreshold,
                    builder: (context, profileUpdateThreshold) {
                      return CommonTextField(
                        controller: _profileUpdateThresholdController,
                        focusNode: _profileUpdateThresholdFocusNode,
                        keyboardType: TextInputType.number,
                        inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                        onChanged: (p0) =>
                            context.read<CommonSettingBloc>().add(ProfileUpdateThresholdOnChangeEvent(p0)),
                        onEditingComplete: () => _focusNext(_accountDeleteThresholdFocusNode),
                        onFieldSubmitted: (_) => _focusNext(_accountDeleteThresholdFocusNode),
                        readOnly: readOnly,
                        errorText: readOnly ? null : profileUpdateThreshold.getErrorMessage(context),
                      );
                    },
                  ),
                  const Gap(Spacing.small),
                  Text(
                    localizations.profileUpdateDesc,
                    style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                  ),
                ],
              ),
            ),
            const Gap(Spacing.normal),
            InputFieldDecoration(
              labelText: localizations.accountDeleteThreshold,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  BlocSelector<CommonSettingBloc, CommonSettingState, ExtraInput>(
                    selector: (state) => state.accountDeleteThreshold,
                    builder: (context, accountDeleteThreshold) {
                      return CommonTextField(
                        controller: _accountDeleteThresholdController,
                        focusNode: _accountDeleteThresholdFocusNode,
                        keyboardType: TextInputType.number,
                        inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                        onChanged: (p0) =>
                            context.read<CommonSettingBloc>().add(AccountDeleteThresholdOnChangeEvent(p0)),
                        onEditingComplete: () => _focusNext(_leaveEscalationThresholdFocusNode),
                        onFieldSubmitted: (_) => _focusNext(_leaveEscalationThresholdFocusNode),
                        readOnly: readOnly,
                        errorText: readOnly ? null : accountDeleteThreshold.getErrorMessage(context),
                      );
                    },
                  ),
                  const Gap(Spacing.small),
                  Text(
                    localizations.accountDeleteThresholdDesc,
                    style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                  ),
                ],
              ),
            ),
            const Gap(Spacing.normal),
            InputFieldDecoration(
              labelText: localizations.leaveEscalationThreshold,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  BlocSelector<CommonSettingBloc, CommonSettingState, ExtraInput>(
                    selector: (state) => state.leaveEscalationThreshold,
                    builder: (context, leaveEscalationThreshold) {
                      return CommonTextField(
                        controller: _leaveEscalationThresholdController,
                        focusNode: _leaveEscalationThresholdFocusNode,
                        keyboardType: TextInputType.number,
                        inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                        onChanged: (p0) =>
                            context.read<CommonSettingBloc>().add(LeaveEscalationThresholdOnChangeEvent(p0)),
                        onEditingComplete: () => _focusNext(_attendanceApprovalEscalationThresholdFocusNode),
                        onFieldSubmitted: (_) => _focusNext(_attendanceApprovalEscalationThresholdFocusNode),
                        readOnly: readOnly,
                        errorText: readOnly ? null : leaveEscalationThreshold.getErrorMessage(context),
                      );
                    },
                  ),
                  const Gap(Spacing.small),
                  Text(
                    localizations.leaveEscalationThresholdDesc,
                    style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                  ),
                ],
              ),
            ),
            const Gap(Spacing.normal),
            InputFieldDecoration(
              labelText: localizations.attendanceApprovalEscalationThreshold,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  BlocSelector<CommonSettingBloc, CommonSettingState, ExtraInput>(
                    selector: (state) => state.attendanceApprovalEscalationThreshold,
                    builder: (context, attendanceApprovalEscalationThreshold) {
                      return CommonTextField(
                        controller: _attendanceApprovalEscalationThresholdController,
                        focusNode: _attendanceApprovalEscalationThresholdFocusNode,
                        keyboardType: TextInputType.number,
                        inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                        onChanged: (p0) => context.read<CommonSettingBloc>().add(
                          AttendanceApprovalEscalationThresholdOnChangeEvent(p0),
                        ),
                        onEditingComplete: () => _focusNext(_supportTicketReminderFocusNode),
                        onFieldSubmitted: (_) => _focusNext(_supportTicketReminderFocusNode),
                        readOnly: readOnly,
                        errorText: readOnly ? null : attendanceApprovalEscalationThreshold.getErrorMessage(context),
                      );
                    },
                  ),
                  const Gap(Spacing.small),
                  Text(
                    localizations.attendanceApprovalEscalationThresholdDesc,
                    style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                  ),
                ],
              ),
            ),
            const Gap(Spacing.normal),
            InputFieldDecoration(
              labelText: localizations.supportTicketReminder,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  BlocSelector<CommonSettingBloc, CommonSettingState, ExtraInput>(
                    selector: (state) => state.supportTicketReminder,
                    builder: (context, supportTicketReminder) {
                      return CommonTextField(
                        controller: _supportTicketReminderController,
                        focusNode: _supportTicketReminderFocusNode,
                        keyboardType: TextInputType.number,
                        inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                        onChanged: (p0) =>
                            context.read<CommonSettingBloc>().add(SupportTicketReminderOnChangeEvent(p0)),
                        onEditingComplete: () => _focusNext(_supportTicketEscalationFocusNode),
                        onFieldSubmitted: (_) => _focusNext(_supportTicketEscalationFocusNode),
                        readOnly: readOnly,
                        errorText: readOnly ? null : supportTicketReminder.getErrorMessage(context),
                      );
                    },
                  ),
                  const Gap(Spacing.small),
                  Text(
                    localizations.supportTicketReminderDesc,
                    style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                  ),
                ],
              ),
            ),
            const Gap(Spacing.normal),
            InputFieldDecoration(
              labelText: localizations.supportTicketEscalation,
              child: Column(
                children: [
                  BlocSelector<CommonSettingBloc, CommonSettingState, ExtraInput>(
                    selector: (state) => state.supportTicketEscalation,
                    builder: (context, supportTicketEscalation) {
                      return CommonTextField(
                        controller: _supportTicketEscalationController,
                        focusNode: _supportTicketEscalationFocusNode,
                        keyboardType: TextInputType.number,
                        inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                        onChanged: (p0) =>
                            context.read<CommonSettingBloc>().add(SupportTicketEscalationOnChangeEvent(p0)),
                        onEditingComplete: () => _focusNext(_complaintReminderFocusNode),
                        onFieldSubmitted: (_) => _focusNext(_complaintReminderFocusNode),
                        readOnly: readOnly,
                        errorText: readOnly ? null : supportTicketEscalation.getErrorMessage(context),
                      );
                    },
                  ),
                  const Gap(Spacing.small),
                  Text(
                    localizations.supportTicketEscalatedDesc,
                    style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                  ),
                ],
              ),
            ),
            const Gap(Spacing.normal),
            InputFieldDecoration(
              labelText: localizations.complaintReminder,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  BlocSelector<CommonSettingBloc, CommonSettingState, ExtraInput>(
                    selector: (state) => state.complaintReminderMinutes,
                    builder: (context, complaintReminderMinutes) {
                      return CommonTextField(
                        controller: _complaintReminderController,
                        focusNode: _complaintReminderFocusNode,
                        keyboardType: TextInputType.number,
                        inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                        hintText: localizations.enterComplaintReminderTime,
                        onChanged: (p0) =>
                            context.read<CommonSettingBloc>().add(ComplaintReminderOnChangeEvent(p0)),
                        onEditingComplete: () => _focusNext(_complaintEscalationFocusNode),
                        onFieldSubmitted: (_) => _focusNext(_complaintEscalationFocusNode),
                        readOnly: readOnly,
                        errorText: readOnly ? null : complaintReminderMinutes.getErrorMessage(context),
                      );
                    },
                  ),
                  const Gap(Spacing.small),
                  Text(
                    localizations.complaintReminderDesc,
                    style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                  ),
                ],
              ),
            ),
            const Gap(Spacing.normal),
            InputFieldDecoration(
              labelText: localizations.complaintEscalation,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  BlocSelector<CommonSettingBloc, CommonSettingState, ExtraInput>(
                    selector: (state) => state.complaintEscalationMinutes,
                    builder: (context, complaintEscalationMinutes) {
                      return CommonTextField(
                        controller: _complaintEscalationController,
                        focusNode: _complaintEscalationFocusNode,
                        keyboardType: TextInputType.number,
                        inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                        hintText: localizations.enterComplaintEscalationTime,
                        onChanged: (p0) =>
                            context.read<CommonSettingBloc>().add(ComplaintEscalationOnChangeEvent(p0)),
                        onEditingComplete: () => _focusNext(_pendingLeaveReminderFocusNode),
                        onFieldSubmitted: (_) => _focusNext(_pendingLeaveReminderFocusNode),
                        readOnly: readOnly,
                        errorText: readOnly ? null : complaintEscalationMinutes.getErrorMessage(context),
                      );
                    },
                  ),
                  const Gap(Spacing.small),
                  Text(
                    localizations.complaintEscalationDesc,
                    style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                  ),
                ],
              ),
            ),
            const Gap(Spacing.normal),
            InputFieldDecoration(
              labelText: localizations.pendingLeaveReminderInterval,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  BlocSelector<CommonSettingBloc, CommonSettingState, ExtraInput>(
                    selector: (state) => state.pendingLeaveReminderMinutes,
                    builder: (context, pendingLeaveReminderMinutes) {
                      return CommonTextField(
                        controller: _pendingLeaveReminderController,
                        focusNode: _pendingLeaveReminderFocusNode,
                        keyboardType: TextInputType.number,
                        inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                        hintText: localizations.enterPendingLeaveReminderTime,
                        onChanged: (p0) =>
                            context.read<CommonSettingBloc>().add(PendingLeaveReminderOnChangeEvent(p0)),
                        onEditingComplete: () => _focusNext(_incidentReminderFocusNode),
                        onFieldSubmitted: (_) => _focusNext(_incidentReminderFocusNode),
                        readOnly: readOnly,
                        errorText: readOnly ? null : pendingLeaveReminderMinutes.getErrorMessage(context),
                      );
                    },
                  ),
                  const Gap(Spacing.small),
                  Text(
                    localizations.pendingLeaveReminderIntervalDesc,
                    style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                  ),
                ],
              ),
            ),
            const Gap(Spacing.normal),
            InputFieldDecoration(
              labelText: localizations.incidentReportReminder,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  BlocSelector<CommonSettingBloc, CommonSettingState, ExtraInput>(
                    selector: (state) => state.incidentReminderMinutes,
                    builder: (context, incidentReminderMinutes) {
                      return CommonTextField(
                        controller: _incidentReminderController,
                        focusNode: _incidentReminderFocusNode,
                        keyboardType: TextInputType.number,
                        inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                        hintText: localizations.enterIncidentReportReminderTime,
                        onChanged: (p0) =>
                            context.read<CommonSettingBloc>().add(IncidentReminderOnChangeEvent(p0)),
                        onEditingComplete: () => _focusNext(_incidentEscalationFocusNode),
                        onFieldSubmitted: (_) => _focusNext(_incidentEscalationFocusNode),
                        readOnly: readOnly,
                        errorText: readOnly ? null : incidentReminderMinutes.getErrorMessage(context),
                      );
                    },
                  ),
                  const Gap(Spacing.small),
                  Text(
                    localizations.incidentReportReminderDesc,
                    style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                  ),
                ],
              ),
            ),
            const Gap(Spacing.normal),
            InputFieldDecoration(
              labelText: localizations.incidentReportEscalation,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  BlocSelector<CommonSettingBloc, CommonSettingState, ExtraInput>(
                    selector: (state) => state.incidentAutoUnassignMinutes,
                    builder: (context, incidentAutoUnassignMinutes) {
                      return CommonTextField(
                        controller: _incidentEscalationController,
                        focusNode: _incidentEscalationFocusNode,
                        keyboardType: TextInputType.number,
                        inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                        hintText: localizations.enterIncidentReportEscalationTime,
                        onChanged: (p0) =>
                            context.read<CommonSettingBloc>().add(IncidentEscalationOnChangeEvent(p0)),
                        onEditingComplete: () => _focusNext(_guardOneTimeTaskReminderFocusNode),
                        onFieldSubmitted: (_) => _focusNext(_guardOneTimeTaskReminderFocusNode),
                        readOnly: readOnly,
                        errorText: readOnly ? null : incidentAutoUnassignMinutes.getErrorMessage(context),
                      );
                    },
                  ),
                  const Gap(Spacing.small),
                  Text(
                    localizations.incidentReportEscalationDesc,
                    style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                  ),
                ],
              ),
            ),
            const Gap(Spacing.normal),
            InputFieldDecoration(
              labelText: localizations.guardOneTimeTaskReminder,
              child: BlocSelector<CommonSettingBloc, CommonSettingState, ExtraInput>(
                selector: (state) => state.guardOneTimeTaskReminderMinutes,
                builder: (context, guardOneTimeTaskReminderMinutes) {
                  return CommonTextField(
                    controller: _guardOneTimeTaskReminderController,
                    focusNode: _guardOneTimeTaskReminderFocusNode,
                    keyboardType: TextInputType.number,
                    inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                    hintText: localizations.enterGuardOneTimeTaskReminder,
                    onChanged: (p0) =>
                        context.read<CommonSettingBloc>().add(GuardOneTimeTaskReminderOnChangeEvent(p0)),
                    onEditingComplete: () => _focusNext(_guardDailyTaskReminderFocusNode),
                    onFieldSubmitted: (_) => _focusNext(_guardDailyTaskReminderFocusNode),
                    readOnly: readOnly,
                    errorText: readOnly ? null : guardOneTimeTaskReminderMinutes.getErrorMessage(context),
                  );
                },
              ),
            ),
            const Gap(Spacing.normal),
            InputFieldDecoration(
              labelText: localizations.guardDailyTaskReminder,
              child: BlocSelector<CommonSettingBloc, CommonSettingState, ExtraInput>(
                selector: (state) => state.guardDailyTaskReminderMinutes,
                builder: (context, guardDailyTaskReminderMinutes) {
                  return CommonTextField(
                    controller: _guardDailyTaskReminderController,
                    focusNode: _guardDailyTaskReminderFocusNode,
                    keyboardType: TextInputType.number,
                    inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                    hintText: localizations.enterGuardDailyTaskReminder,
                    onChanged: (p0) =>
                        context.read<CommonSettingBloc>().add(GuardDailyTaskReminderOnChangeEvent(p0)),
                    onEditingComplete: () => _focusNext(_guardWeeklyTaskReminderFocusNode),
                    onFieldSubmitted: (_) => _focusNext(_guardWeeklyTaskReminderFocusNode),
                    readOnly: readOnly,
                    errorText: readOnly ? null : guardDailyTaskReminderMinutes.getErrorMessage(context),
                  );
                },
              ),
            ),
            const Gap(Spacing.normal),
            InputFieldDecoration(
              labelText: localizations.guardWeeklyTaskReminder,
              child: BlocSelector<CommonSettingBloc, CommonSettingState, ExtraInput>(
                selector: (state) => state.guardWeeklyTaskReminderMinutes,
                builder: (context, guardWeeklyTaskReminderMinutes) {
                  return CommonTextField(
                    controller: _guardWeeklyTaskReminderController,
                    focusNode: _guardWeeklyTaskReminderFocusNode,
                    keyboardType: TextInputType.number,
                    inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                    hintText: localizations.enterGuardWeeklyTaskReminder,
                    onChanged: (p0) =>
                        context.read<CommonSettingBloc>().add(GuardWeeklyTaskReminderOnChangeEvent(p0)),
                    onEditingComplete: () => _focusNext(_siteOneTimeTaskReminderFocusNode),
                    onFieldSubmitted: (_) => _focusNext(_siteOneTimeTaskReminderFocusNode),
                    readOnly: readOnly,
                    errorText: readOnly ? null : guardWeeklyTaskReminderMinutes.getErrorMessage(context),
                  );
                },
              ),
            ),
            const Gap(Spacing.normal),
            InputFieldDecoration(
              labelText: localizations.siteOneTimeTaskReminder,
              child: BlocSelector<CommonSettingBloc, CommonSettingState, ExtraInput>(
                selector: (state) => state.siteOneTimeTaskReminderMinutes,
                builder: (context, siteOneTimeTaskReminderMinutes) {
                  return CommonTextField(
                    controller: _siteOneTimeTaskReminderController,
                    focusNode: _siteOneTimeTaskReminderFocusNode,
                    keyboardType: TextInputType.number,
                    inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                    hintText: localizations.enterSiteOneTimeTaskReminder,
                    onChanged: (p0) =>
                        context.read<CommonSettingBloc>().add(SiteOneTimeTaskReminderOnChangeEvent(p0)),
                    onEditingComplete: () => _focusNext(_siteDailyTaskReminderFocusNode),
                    onFieldSubmitted: (_) => _focusNext(_siteDailyTaskReminderFocusNode),
                    readOnly: readOnly,
                    errorText: readOnly ? null : siteOneTimeTaskReminderMinutes.getErrorMessage(context),
                  );
                },
              ),
            ),
            const Gap(Spacing.normal),
            InputFieldDecoration(
              labelText: localizations.siteDailyTaskReminder,
              child: BlocSelector<CommonSettingBloc, CommonSettingState, ExtraInput>(
                selector: (state) => state.siteDailyTaskReminderMinutes,
                builder: (context, siteDailyTaskReminderMinutes) {
                  return CommonTextField(
                    controller: _siteDailyTaskReminderController,
                    focusNode: _siteDailyTaskReminderFocusNode,
                    keyboardType: TextInputType.number,
                    inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                    hintText: localizations.enterSiteDailyTaskReminder,
                    onChanged: (p0) =>
                        context.read<CommonSettingBloc>().add(SiteDailyTaskReminderOnChangeEvent(p0)),
                    onEditingComplete: () => _focusNext(_siteWeeklyTaskReminderFocusNode),
                    onFieldSubmitted: (_) => _focusNext(_siteWeeklyTaskReminderFocusNode),
                    readOnly: readOnly,
                    errorText: readOnly ? null : siteDailyTaskReminderMinutes.getErrorMessage(context),
                  );
                },
              ),
            ),
            const Gap(Spacing.normal),
            InputFieldDecoration(
              labelText: localizations.siteWeeklyTaskReminder,
              child: BlocSelector<CommonSettingBloc, CommonSettingState, ExtraInput>(
                selector: (state) => state.siteWeeklyTaskReminderMinutes,
                builder: (context, siteWeeklyTaskReminderMinutes) {
                  return CommonTextField(
                    controller: _siteWeeklyTaskReminderController,
                    focusNode: _siteWeeklyTaskReminderFocusNode,
                    keyboardType: TextInputType.number,
                    inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                    hintText: localizations.enterSiteWeeklyTaskReminder,
                    textInputAction: TextInputAction.done,
                    onChanged: (p0) =>
                        context.read<CommonSettingBloc>().add(SiteWeeklyTaskReminderOnChangeEvent(p0)),
                    onEditingComplete: () => _siteWeeklyTaskReminderFocusNode.unfocus(),
                    onFieldSubmitted: (_) => _siteWeeklyTaskReminderFocusNode.unfocus(),
                    readOnly: readOnly,
                    errorText: readOnly ? null : siteWeeklyTaskReminderMinutes.getErrorMessage(context),
                  );
                },
              ),
            ),
            const Gap(Spacing.normal),
            BlocSelector<CommonSettingBloc, CommonSettingState, bool>(
              selector: (state) => state.guardAssetReturnEnabled,
              builder: (context, enabled) {
                return _SettingToggleTile(
                  title: localizations.allowEmployeesToReturnAssets,
                  description: localizations.allowEmployeesToReturnAssetsNote,
                  value: enabled,
                  enabled: !readOnly,
                  onChanged: (value) =>
                      context.read<CommonSettingBloc>().add(GuardAssetReturnEnabledOnChangeEvent(value)),
                );
              },
            ),
            const Gap(Spacing.normal),
            BlocSelector<CommonSettingBloc, CommonSettingState, bool>(
              selector: (state) => state.guardLeavePolicyVisible,
              builder: (context, enabled) {
                return _SettingToggleTile(
                  title: localizations.showLeavePolicyToEmployees,
                  description: localizations.showLeavePolicyToEmployeesNote,
                  value: enabled,
                  enabled: !readOnly,
                  onChanged: (value) =>
                      context.read<CommonSettingBloc>().add(GuardLeavePolicyVisibleOnChangeEvent(value)),
                );
              },
            ),
          ],
        ),
      ),
    );
  }
}

class _SettingToggleTile extends StatelessWidget {
  const _SettingToggleTile({
    required this.title,
    required this.description,
    required this.value,
    required this.onChanged,
    this.enabled = true,
  });

  final String title;
  final String description;
  final bool value;
  final ValueChanged<bool> onChanged;
  final bool enabled;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return CommonCard(
      padding: const EdgeInsets.all(Spacing.medium),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600)),
                const Gap(Spacing.xSmall),
                Text(
                  description,
                  style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                ),
              ],
            ),
          ),
          const Gap(Spacing.normal),
          IgnorePointer(
            ignoring: !enabled,
            child: CustomSwitch(value: value, onChanged: enabled ? onChanged : null),
          ),
        ],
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
