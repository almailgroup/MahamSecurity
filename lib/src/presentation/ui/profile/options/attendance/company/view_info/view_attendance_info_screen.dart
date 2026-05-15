import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/services/network/response/attendance_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/view_info/logic/view_attendance_info_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/view_info/logic/view_attendance_info_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/view_info/logic/view_attendance_info_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/view_info/widget/widget.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

enum AttendanceActionType {
  add('Add'),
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
        commonRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
      ),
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
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, result) => context.pop(true),
      child: Scaffold(
        appBar: CustomAppBar(
          title: l10n.viewAttendanceInfo,
          onPressed: () => context.pop(true),
          action: (state.attendanceResponse?.schedule != null && !state.attendanceResponse!.schedule!.id.isNullOrEmpty)
              ? [
                  const Gap(Spacing.large),
                  InkWell(
                    onTap: () => context
                        .push(
                          '${context.currentPath}/create-manual-attendance',
                          extra: ViewAttendanceInfoArgs(
                            attendanceResponse: state.attendanceResponse,
                            moduleType: AttendanceActionType.fromViewInfo.value,
                          ),
                        )
                        .then((value) {
                          if (value != null && context.mounted) {
                            value as Map;

                            context.read<ViewAttendanceInfoBloc>().add(
                              AddManualAttendance(
                                attendance: Attendance(
                                  id: value['attendanceId'].toString(),
                                  autoCheckedOut: false,
                                  manualCheckIn: true,
                                  manualCheckOut: true,
                                  checkIn: DateTime.parse(value['checkIn'].toString()),
                                  checkOut: DateTime.parse(value['checkOut'].toString()),
                                ),
                              ),
                            );
                          }
                        }),
                    child: SvgImageFromAsset(SvgIcons.icnAdd, color: context.colorScheme.onSurface),
                  ),
                  const Gap(Spacing.large),
                ]
              : [],
        ),
        body: const AttendanceItemView(),
      ),
    );
  }
}
