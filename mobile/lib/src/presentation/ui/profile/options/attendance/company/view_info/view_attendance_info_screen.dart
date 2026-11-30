import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/view_info/logic/view_attendance_info_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/view_info/logic/view_attendance_info_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/view_info/logic/view_attendance_info_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/view_info/widget/widget.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/widget/attendance_approval_pending_helper.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

enum AttendanceActionType {
  add('Add'),
  addFromDay('Add from day'),
  fromViewInfo('From view info');

  final String? value;

  const AttendanceActionType(this.value);
}

class ViewAttendanceInfoArgs {
  final AttendanceResponse? attendanceResponse;
  final String? moduleType;

  const ViewAttendanceInfoArgs({this.attendanceResponse, this.moduleType});
}

class ViewAttendanceInfoScreen extends StatelessWidget {
  final ViewAttendanceInfoArgs? args;

  const ViewAttendanceInfoScreen({super.key, this.args});

  void _onStatusChanged(BuildContext context, ViewAttendanceInfoState state) {
    if (state.status case ProgressStatusSuccess<bool>()) {
      showSuccessMessage(context: context, content: AppLocalizations.of(context).attendanceUpdatedSuccessfully);
    }
    if (state.deleteRecordStatus case ProgressStatusSuccess<bool>()) {
      showSuccessMessage(context: context, content: AppLocalizations.of(context).attendanceDeletedSuccessfully);
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => ViewAttendanceInfoBloc(
        args: args,
        attendanceRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
      )..add(BackgroundRefreshAttendanceInfo()),
      child: BlocListener<ViewAttendanceInfoBloc, ViewAttendanceInfoState>(
        listenWhen: (prev, curr) => prev.status != curr.status || prev.deleteRecordStatus != curr.deleteRecordStatus,
        listener: _onStatusChanged,
        child: const _ViewAttendanceInfoScreen(),
      ),
    );
  }
}

class _ViewAttendanceInfoScreen extends StatefulWidget {
  const _ViewAttendanceInfoScreen();

  @override
  State<_ViewAttendanceInfoScreen> createState() => _ViewAttendanceInfoScreenState();
}

class _ViewAttendanceInfoScreenState extends State<_ViewAttendanceInfoScreen> {
  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final state = context.read<ViewAttendanceInfoBloc>().state;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);

    final isCompanyOrSites = userType == UserType.company || userType == UserType.siteSupervisor;
    final canUpsert =
        isCompanyOrSites ||
        (userType == UserType.companyRole && rolePermissionList.contains(RolePermissionEnum.attendanceUpsertManual.key));

    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
    final today = getTimezoneCurrentDate(timezone);
    final attendanceDate = state.attendanceResponse?.date?.toCompanyTimeZone(timezone);

    final isToday = attendanceDate != null && DateUtils.isSameDay(attendanceDate, today);

    final attendances = state.attendanceResponse?.attendances ?? [];
    final hasPendingAttendanceApproval = attendances.any(AttendanceApprovalPendingHelper.isRecordPending);
    final hasPendingManualEntry = (state.attendanceResponse?.pendingManualEntryRequests ?? []).isNotEmpty;

    bool canAddManualEntry = true;
    if (!canUpsert) canAddManualEntry = false;
    if (isToday) canAddManualEntry = false;
    if (hasPendingAttendanceApproval) canAddManualEntry = false;
    if (hasPendingManualEntry && (userType == UserType.company || userType == UserType.companyRole)) {
      canAddManualEntry = false;
    }

    final hasSchedule =
        state.attendanceResponse?.schedule != null && !state.attendanceResponse!.schedule!.id.isNullOrEmpty;
    final showAddManualEntry = canAddManualEntry && hasSchedule;

    final hasChanges = state.status is ProgressStatusSuccess || state.deleteRecordStatus is ProgressStatusSuccess;

    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, result) {
        if (didPop) return;
        context.pop(hasChanges);
      },
      child: Scaffold(
        appBar: CustomAppBar(title: l10n.viewAttendanceInfo, onPressed: () => context.pop(hasChanges)),
        body: ViewAttendanceInfoBody(
          showAddManualEntry: showAddManualEntry,
          onAddTap: () => context
              .push(
                '${context.currentPath}/create-manual-attendance',
                extra: ViewAttendanceInfoArgs(
                  attendanceResponse: state.attendanceResponse,
                  moduleType: AttendanceActionType.addFromDay.value,
                ),
              )
              .then((value) {
                if (value != null && context.mounted) {
                  context.read<ViewAttendanceInfoBloc>().add(RefreshAttendanceInfo());
                }
              }),
        ),
      ),
    );
  }
}
