import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/leave_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/apply_leave/logic/apply_leave_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/apply_leave/logic/apply_leave_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/apply_leave/widgets/apply_leave_form.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/apply_leave/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class ApplyLeaveScreen extends StatelessWidget {
  final LeaveResponseData? args;

  const ApplyLeaveScreen({super.key, this.args});

  void _onStatusChanged(BuildContext context, LeaveState state) {
    if (state.status case ProgressStatusSuccess<bool>()) {
      if ((args?.moduleType ?? FormActionType.add.value) == FormActionType.add.value) {
        showSuccessMessage(context: context, content: context.localizations.leaveAppliedSuccessfully);
      } else {
        showSuccessMessage(context: context, content: context.localizations.leaveUpdatedSuccessfully);
      }
      context.pop(true);
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => LeaveCubit(
        args: args,
        amazonRepository: RepositoryProvider.of(context),
        leaveRepository: RepositoryProvider.of(context),
        guardRepository: RepositoryProvider.of(context),
        siteSupervisorRepository: RepositoryProvider.of(context),
        companyRepository: RepositoryProvider.of(context),
        commonRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
      ),
      child: BlocListener<LeaveCubit, LeaveState>(
        listenWhen: (prev, curr) => prev.status != curr.status,
        listener: _onStatusChanged,
        child: _LeaveView(args: args),
      ),
    );
  }
}

class _LeaveView extends StatelessWidget {
  final LeaveResponseData? args;

  const _LeaveView({this.args});

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);

    Future<void> onApplyLeave() async {
      FocusScope.of(context).unfocus();
      final personalLeave = isPersonalSiteSupervisorLeave(
        userType: userType?.value,
        currentUserId: userData?.id,
        leave: args,
      );
      if ((userType?.appliesLeaveOnBehalfOfEmployee ?? false) && !personalLeave) {
        if ((args?.moduleType ?? FormActionType.add.value) == FormActionType.add.value) {
          await context.read<LeaveCubit>().applyCompanyLeave();
        } else {
          await context.read<LeaveCubit>().updateCompanyLeave();
        }
      } else {
        await context.read<LeaveCubit>().submitEntry();
      }
    }

    return PermissionGuard(
      permissionKey: RolePermissionEnum.leaveAdd.key,
      title: (args?.moduleType ?? FormActionType.add.value) == FormActionType.add.value
          ? localizations.applyLeave
          : localizations.editLeave,
      child: Scaffold(
      resizeToAvoidBottomInset: true,
      bottomNavigationBar:
          BlocSelector<
            LeaveCubit,
            LeaveState,
            ({
              bool isValid,
              bool hasNoPolicy,
              double leaveDayCount,
              bool documentMissing,
              bool advanceNoticeNotMet,
              bool scheduleBlocksApply,
              bool zeroLeaveBalance,
            })
          >(
            selector: (state) {
              final isGuardSelected = state.guard.value.isNotEmpty;
              final hasNoPolicy = isGuardSelected && state.leaveTypesList.isEmpty;
              final enforceAdvanceNotice = userType == UserType.guard || userType == UserType.siteSupervisor;
              final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
              final now = getTimezoneCurrentDate(timezone);
              final advanceNoticeNotMet =
                  enforceAdvanceNotice &&
                  state.advanceNoticeViolation(DateTime(now.year, now.month, now.day)) != null;
              final isEdit = (args?.moduleType ?? FormActionType.add.value) == FormActionType.edit.value;
              final cubit = context.read<LeaveCubit>();
              final personalLeave = isPersonalSiteSupervisorLeave(
                userType: userType?.value,
                currentUserId: userData?.id,
                leave: args,
              );
              final hasSelectedPerson =
                  userType == UserType.guard || personalLeave || state.guard.value.trim().isNotEmpty;
              return (
                isValid: state.isValid,
                hasNoPolicy: hasNoPolicy,
                leaveDayCount: state.leaveDaysCount,
                documentMissing: state.isDocumentMissing,
                advanceNoticeNotMet: advanceNoticeNotMet,
                scheduleBlocksApply: leaveScheduleBlocksApply(
                  showWarnings: cubit.showsGuardSiteScheduleWarning,
                  isEdit: isEdit,
                  schedulesLoaded: state.subjectSchedulesLoaded,
                  schedules: state.subjectSchedules,
                  startValue: state.startDate.value,
                  endValue: state.endDate.value,
                  weekOffDays: state.selectedWeekOffDays,
                  timezone: timezone,
                ),
                zeroLeaveBalance: hasZeroLeaveBalance(
                  isEdit: isEdit,
                  isLoading: state.isLoading,
                  hasSelectedPerson: hasSelectedPerson,
                  leaveTypeData: state.leaveTypeData,
                ),
              );
            },
            builder: (context, data) {
              final isEnabled =
                  data.isValid &&
                  !data.hasNoPolicy &&
                  data.leaveDayCount > 0 &&
                  !data.documentMissing &&
                  !data.advanceNoticeNotMet &&
                  !data.scheduleBlocksApply &&
                  !data.zeroLeaveBalance;
              return BottomButtonView(
                child: ElevatedButton(
                  style: ElevatedButtonPrimaryStyle(context),
                  onPressed: isEnabled ? onApplyLeave : null,
                  child: Text(
                    args?.moduleType == FormActionType.edit.value ? localizations.update : localizations.apply,
                    style: TextStyle(color: context.colorScheme.onPrimary),
                  ),
                ),
              );
            },
          ),
      appBar: CustomAppBar(
        title: args?.moduleType == FormActionType.edit.value ? localizations.editLeave : localizations.applyLeave,
      ),
      body: SingleChildScrollView(
        child: Padding(
          padding: PaddingValue.large,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Center(
                child: ConstrainedBox(
                  constraints: LayoutConstraints.forms,
                  child: Form(
                    child: LeaveForm(userType: userType, args: args ?? LeaveResponseData()),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    ),
  );
}
}
