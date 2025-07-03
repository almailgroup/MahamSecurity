import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/attendance_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/logic/company_attendance_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/view_info/view_attendance_info_screen.dart';
import 'package:security_saas/src/presentation/ui/profile/options/attendance/company/widget/widget.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import '../../../../../presentation.dart';
import 'logic/company_attendance_bloc.dart';

class CompanyAttendanceView extends StatelessWidget {
  const CompanyAttendanceView({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create:
          (context) => CompanyAttendanceBloc(
            const CompanyAttendanceState(),
            attendanceRepository: RepositoryProvider.of(context),
            companyRepository: RepositoryProvider.of(context),
            loadingHandler: LoadingDialogHandler(context: context),
          ),
      child: const _CompanyAttendanceView(),
    );
  }
}

class _CompanyAttendanceView extends StatefulWidget {
  const _CompanyAttendanceView();

  @override
  State<_CompanyAttendanceView> createState() => _CompanyAttendanceViewState();
}

class _CompanyAttendanceViewState extends State<_CompanyAttendanceView> {
  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final list = context.select<CompanyAttendanceBloc, List<AttendanceResponse>>((value) => value.state.data);
    final mediaQueryPadding = context.mediaQueryPadding;
    final state = context.read<CompanyAttendanceBloc>().state;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);

    return Scaffold(
      appBar: CustomAppBar(title: l10n.attendance),
      body:
          {UserType.supervisor}.contains(userType) &&
                  !(rolePermissionList.contains(RolePermissionEnum.attendanceList.key))
              ? const SizedBox.shrink()
              : (list.isEmpty || state.loading)
              ? SafeArea(
                child: EmptyStateView<CompanyAttendanceBloc>(
                  loadingWidget: ListView.separated(
                    padding: PaddingValue.large,
                    itemCount: 20,
                    physics: const NeverScrollableScrollPhysics(),
                    shrinkWrap: true,
                    itemBuilder: (_, __) => const AttendanceItemShimmer(),
                    separatorBuilder: (context, index) {
                      return const Gap(Spacing.large);
                    },
                  ),
                  onRetry: () => context.read<CompanyAttendanceBloc>().add(const FetchPaginationList()),
                  placeholder: SafeArea(
                    minimum: const EdgeInsets.all(Spacing.xLarge),
                    child: EmptyDataView(
                      icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
                      title: l10n.noAttendanceListFound,
                      description: l10n.addManualAttendanceUsingTheBottomRightButton,
                    ),
                  ),
                ),
              )
              : SafeArea(
                top: false,
                child: Scrollbar(
                  child: RefreshIndicator(
                    displacement: mediaQueryPadding.top + Spacing.small,
                    onRefresh: () {
                      context.read<CompanyAttendanceBloc>().add(const RefreshPaginationList());
                      return Future.value();
                    },
                    child: LoadMoreListener(
                      onScrollToEnd: () => context.read<CompanyAttendanceBloc>().add(const LoadMorePaginationList()),
                      child: Builder(
                        builder: (context) {
                          return CustomScrollView(
                            slivers: [
                              const SliverGap(Spacing.large),
                              SliverAttendanceList(
                                itemCount: list.length,
                                itemBuilder:
                                    (context, index) => AttendanceItemView(
                                      data: list[index],
                                      viewInfoOnTap:
                                          () => context
                                              .push(
                                                '${context.currentPath}/view-attendance-info',
                                                extra: ViewAttendanceInfoArgs(attendanceResponse: list[index]),
                                              )
                                              .then((value) {
                                                if (value == true && context.mounted) {
                                                  context.read<CompanyAttendanceBloc>().add(
                                                    const RefreshPaginationList(),
                                                  );
                                                }
                                              }),
                                    ),
                              ),
                              SliverGap(mediaQueryPadding.bottom + Spacing.normal),
                            ],
                          );
                        },
                      ),
                    ),
                  ),
                ),
              ),
      floatingActionButton:
          {UserType.supervisor}.contains(userType) &&
                  !(rolePermissionList.contains(RolePermissionEnum.attendanceUpsertManual.key) )
              ? null
              : CommonFloatingButton(
                onPressed:
                    () => context.push('${context.currentPath}/create-manual-attendance').then((value) {
                      if (value == true && context.mounted) {
                        context.read<CompanyAttendanceBloc>().add(const RefreshPaginationList());
                      }
                    }),
              ),
    );
  }
}
