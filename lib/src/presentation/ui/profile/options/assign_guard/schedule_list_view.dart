import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/schedule_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assign_guard/logic/schedule_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assign_guard/logic/schedule_list_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assign_guard/logic/schedule_list_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assign_guard/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import '../../../../logic/user_profile/user_profile_bloc.dart';

class ScheduleListScreen extends StatelessWidget {
  const ScheduleListScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create:
          (context) => ScheduleListBloc(
            const ScheduleListState(),
            companyRepository: RepositoryProvider.of(context),
            loadingHandler: LoadingDialogHandler(context: context),
          ),
      child: const _ScheduleListScreen(),
    );
  }
}

class _ScheduleListScreen extends StatefulWidget {
  const _ScheduleListScreen();

  @override
  State<_ScheduleListScreen> createState() => _ScheduleListScreenState();
}

class _ScheduleListScreenState extends State<_ScheduleListScreen> {
  @override
  Widget build(BuildContext context) {
    final list = context.select<ScheduleListBloc, List<ScheduleResponseData>>((value) => value.state.data);
    final mediaQueryPadding = context.mediaQueryPadding;
    final localizations = context.localizations;
    final state = context.read<ScheduleListBloc>().state;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);

    return Scaffold(
      appBar: CustomAppBar(title: localizations.scheduleList),
      body:
          {UserType.supervisor}.contains(userType) &&
                  !(rolePermissionList.contains(RolePermissionEnum.schedulingList.key))
              ? const SizedBox.shrink()
              : (list.isEmpty || state.loading)
              ? SafeArea(
                child: EmptyStateView<ScheduleListBloc>(
                  loadingWidget: ListView.separated(
                    separatorBuilder: (context, index) => const Gap(Spacing.large),
                    padding: PaddingValue.large,
                    itemCount: 20,
                    physics: const NeverScrollableScrollPhysics(),
                    shrinkWrap: true,
                    itemBuilder: (_, __) => const ScheduleItemShimmer(),
                  ),
                  onRetry: () => context.read<ScheduleListBloc>().add(const FetchPaginationList()),
                  placeholder: EmptyDataView(
                    icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
                    title: localizations.noScheduleListFound,
                    description: localizations.noScheduleDesc,
                  ),
                ),
              )
              : SafeArea(
                top: false,
                child: Scrollbar(
                  child: RefreshIndicator(
                    displacement: mediaQueryPadding.top + Spacing.small,
                    onRefresh: () {
                      context.read<ScheduleListBloc>().add(const RefreshPaginationList());
                      return Future.value();
                    },
                    child: LoadMoreListener(
                      onScrollToEnd: () => context.read<ScheduleListBloc>().add(const LoadMorePaginationList()),
                      child: Builder(
                        builder: (context) {
                          return CustomScrollView(
                            slivers: [
                              const SliverGap(Spacing.large),
                              SliverGuardList(
                                itemCount: list.length,

                                itemBuilder:
                                    (context, index) => ScheduleItemView(
                                      showDeleteButton:
                                          {UserType.supervisor}.contains(userType)
                                              ? (rolePermissionList.contains(RolePermissionEnum.schedulingDelete.key))
                                              : true,
                                      showEditButton:
                                          {UserType.supervisor}.contains(userType)
                                              ? (rolePermissionList.contains(RolePermissionEnum.schedulingUpdate.key))
                                              : true,
                                      data: list[index],
                                      onTapCancel: () {
                                        CancelStatus status = CancelStatus.values.firstWhere(
                                          (e) => e.value == list[index].isCancel,
                                        );
                                        final today = DateTime.now();
                                        final toDate = list[index].fromDate;

                                        if (toDate != null) {
                                          final selected = DateTime(toDate.year, toDate.month, toDate.day);

                                          if (!selected.isAfter(today)) {
                                            return showErrorMessage(
                                              context: context,
                                              content:
                                                  list[index].isCancel == CancelStatus.active.value
                                                      ? localizations.youCannotCancelRunningOrPastSchedules
                                                      : localizations.youCannotActiveRunningOrPastSchedules,
                                            );
                                          }
                                          onCancelSchedule(
                                            context,
                                            status: status,
                                            onTap: () {
                                              context.pop();
                                              context.read<ScheduleListBloc>().add(
                                                CancelScheduleList(list[index].id.toString()),
                                              );
                                            },
                                          );
                                        }
                                      },
                                      onTapDelete: () {
                                        onDeleteSchedule(
                                          context,
                                          onTap: () {
                                            context.pop();
                                            context.read<ScheduleListBloc>().add(
                                              DeleteScheduleList(list[index].id.toString(), () {
                                                showSuccessMessage(
                                                  context: context,
                                                  content: localizations.deleteScheduleSuccessfully,
                                                );
                                              }),
                                            );
                                          },
                                        );
                                      },
                                      onTapEdit: () {
                                        final today = DateTime.now();
                                        final toDate = list[index].fromDate;

                                        if (toDate != null) {
                                          final selected = DateTime(toDate.year, toDate.month, toDate.day);

                                          if (!selected.isAfter(today)) {
                                            return showErrorMessage(
                                              context: context,
                                              content: localizations.youCannotEditRunningOrPastSchedules,
                                            );
                                          }
                                          context
                                              .push(
                                                '${context.currentPath}/assign-guard',
                                                extra: ScheduleResponseData(
                                                  id: list[index].id,
                                                  moduleType: FormActionType.edit.value,
                                                  site: list[index].site,
                                                  shift: list[index].shift,
                                                  guard: list[index].guard,
                                                  fromDate: list[index].fromDate,
                                                  toDate: list[index].toDate,
                                                  instructions: list[index].instructions,
                                                ),
                                              )
                                              .then((value) {
                                                if (value == true && context.mounted) {
                                                  context.read<ScheduleListBloc>().add(const RefreshPaginationList());
                                                }
                                              });
                                        }
                                      },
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
                  !(rolePermissionList.contains(RolePermissionEnum.schedulingAdd.key))
              ? null
              : CommonFloatingButton(
                onPressed:
                    () => context
                        .push(
                          '${context.currentPath}/assign-guard',
                          extra: ScheduleResponseData(moduleType: FormActionType.add.value),
                        )
                        .then((value) {
                          if (value == true && context.mounted) {
                            context.read<ScheduleListBloc>().add(const RefreshPaginationList());
                          }
                        }),
              ),
    );
  }
}
