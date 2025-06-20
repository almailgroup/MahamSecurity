import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/model/guard_attendance_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/attendance/logic/attendance_info_bloc.dart';
import 'package:security_saas/src/presentation/ui/attendance/logic/attendance_info_state.dart';
import 'package:security_saas/src/presentation/ui/attendance/widgets/widgets.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';
import 'logic/attendance_info_event.dart';

class AttendanceInfoView extends StatelessWidget {
  const AttendanceInfoView({super.key, this.args});

  final AttendanceArgs? args;

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create:
          (context) => AttendanceInfoBloc(
            guardRepository: RepositoryProvider.of(context),
            loadingHandler: LoadingDialogHandler(context: context),
            id: args?.attendanceId ?? '',
          )..add(GuardAttendanceInfoEvent()),
      child: const _AttendanceInfoView(),
    );
  }
}

class _AttendanceInfoView extends StatefulWidget {
  const _AttendanceInfoView();

  @override
  State<_AttendanceInfoView> createState() => _AttendanceInfoViewState();
}

class _AttendanceInfoViewState extends State<_AttendanceInfoView> {
  @override
  Widget build(BuildContext context) {
    return BlocBuilder<AttendanceInfoBloc, AttendanceInfoState>(
      builder: (context, state) {
        final l10n = context.localizations;
        return Scaffold(
          appBar: CustomAppBar(
            title: l10n.attendanceInfo,
            action: [
              IconButton(
                onPressed: () => context.push('${context.currentPath}/attendance'),
                icon: const SvgImageFromAsset(SvgIcons.icnInfo),
              ),
              const Gap(Spacing.small),
            ],
          ),
          body: SafeArea(
            child: Builder(
              builder: (context) {
                final hasNoData =
                    state.guardAttendanceInfoData == null ||
                    (state.guardAttendanceInfoData?.attendances?.isEmpty ?? true);

                if (state.isLoading) {
                  return const Center(child: LoadingIndicator());
                }

                if (hasNoData) {
                  return EmptyStateView<AttendanceInfoBloc>(
                    loadingWidget: const LoadingIndicator(),
                    onRetry: () => context.read<AttendanceInfoBloc>().add(GuardAttendanceInfoEvent()),
                    placeholder: Padding(
                      padding: const EdgeInsets.all(Spacing.xLarge),
                      child: EmptyDataView(
                        icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
                        title: l10n.noAttendanceDataFoundForThisMonth,
                      ),
                    ),
                  );
                }

                return SingleChildScrollView(
                  physics: const NeverScrollableScrollPhysics(),
                  child: AttendanceInfoContain(
                    guardAttendanceInfoData: state.guardAttendanceInfoData ?? GuardAttendanceData(),
                  ),
                );
              },
            ),
          ),
        );
      },
    );
  }
}
